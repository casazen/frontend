import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Download } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { bookingsApi } from '@/api/bookings.api';
import { ErrorState } from '@/components/shared/error-state';
import { csvFileName, csvSeparatorFor, downloadCsv, listToCsv } from '@/components/shared/list-view/list-csv';
import { readListState } from '@/components/shared/list-view/list-state';
import { Button } from '@/components/ui/button';
import { useBookingsList, type BookingRowHandlers } from '@/features/bookings/bookings-list';
import { bookingListParams, currentBookingsSearch } from '@/features/bookings/lib/booking-list-query';
import { getProblemMessage } from '@/lib/api-errors';
import { getBookingStatusLabel } from '@/lib/i18n-labels';
import { formatStayDate } from '@/lib/stay-dates';
import { stayDateOf } from '@/features/bookings/lib/booking-price';
import { useProperties } from '@/queries/use-properties';
import type { BookingListItem } from '@/types';
import { Row, RowList } from '../components/agent-parts';
import { NothingHere, ResultCard, ResultLoading } from './result-parts';

const SHOWN = 5;
const PAGE_SIZE = 100;
const MAX_PAGES = 20;
const NO_HOMES: { id: string; name: string }[] = [];
const nothing = () => undefined;
const HANDLERS: BookingRowHandlers = { arrival: nothing, accept: nothing, decline: nothing, cancel: nothing, sendLink: nothing };

/** A list with its filters: the address says which, the rows are the ones of the page of the bookings, and the file has all of them. */
export function BookingsResult({ url, query }: { url: string; query: string }) {
  const { t, i18n } = useTranslation();
  const properties = useProperties();
  const homes = Array.isArray(properties.data) ? properties.data : NO_HOMES;
  const list = useBookingsList({ canWrite: false, properties: homes, handlers: HANDLERS });
  // The filter on a home counts only once the homes are known: before then the list would look at all of them.
  const known = !properties.isPending;
  const params = useMemo(() => {
    const address = new URLSearchParams(query);
    return bookingListParams(readListState(list, currentBookingsSearch(address) ?? address));
  }, [list, query]);
  const first = { ...params, page: 1, pageSize: SHOWN };
  const bookings = useQuery({ queryKey: ['bookings', 'agent-result', first], queryFn: () => bookingsApi.search(first), enabled: known });
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    try {
      const rows: BookingListItem[] = [];
      for (let page = 1; page <= MAX_PAGES; page += 1) {
        const answer = await bookingsApi.search({ ...params, page, pageSize: PAGE_SIZE });
        rows.push(...answer.items);
        if (answer.items.length < PAGE_SIZE || rows.length >= answer.totalCount) break;
      }
      downloadCsv(csvFileName(list), listToCsv(list.columns.filter((column) => column.default), rows, csvSeparatorFor(list, i18n.language)));
      toast.success(t('listView.export.done', { count: rows.length }));
    } catch (error) {
      toast.error(getProblemMessage(error, t) ?? t('agents.results.bookings.exportError'));
    } finally {
      setBusy(false);
    }
  }

  const day = (value: string) => formatStayDate(stayDateOf(value), i18n.language, { day: 'numeric', month: 'short' });
  const total = bookings.data?.totalCount ?? 0;
  return (
    <ResultCard
      title={t('agents.results.bookings.title')}
      testId="agent-result-bookings"
      open={{ to: url, label: t('agents.results.bookings.open') }}
      action={total > 0 ? <Button type="button" className="min-h-11" loading={busy} onClick={() => void save()}><Download aria-hidden="true" className="size-4" />{t('agents.results.bookings.export')}</Button> : null}
    >
      {bookings.isError ? <ErrorState title={t('agents.results.bookings.loadError')} error={bookings.error} onRetry={() => void bookings.refetch()} testId="agent-result-bookings-error" />
        : !bookings.data ? <ResultLoading />
          : total === 0 ? <NothingHere>{t('agents.results.bookings.none')}</NothingHere> : (
            <>
              <p className="mb-3 text-sm font-medium">{t('agents.results.bookings.count', { count: total })}</p>
              <RowList>
                {bookings.data.items.map((booking) => (
                  <Row
                    key={booking.id}
                    title={`${booking.guest?.firstName ?? ''} ${booking.guest?.lastName ?? ''}`.trim() || t('compliance.checkout.guestFallback')}
                    detail={[booking.propertyName, `${day(booking.checkInDate)} → ${day(booking.checkOutDate)}`, getBookingStatusLabel(booking.status, t)].filter(Boolean).join(' · ')}
                  />
                ))}
              </RowList>
              {total > bookings.data.items.length ? <p className="mt-3 text-sm text-(--stone-700)">{t('agents.results.bookings.more', { count: total - bookings.data.items.length })}</p> : null}
            </>
          )}
    </ResultCard>
  );
}

