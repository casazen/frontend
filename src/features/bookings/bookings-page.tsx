import { useMemo, useState } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { CalendarDays, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import { ListView } from '@/components/shared/list-view/list-view';
import { visibleColumns } from '@/components/shared/list-view/list-data';
import { useListState } from '@/components/shared/list-view/use-list-state';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useListViewsScope } from '@/hooks/use-list-views-scope';
import { useWorkspace } from '@/hooks/use-workspace';
import { useApproveBookingRequest, useBookingCounts, useBookingList } from '@/queries/use-bookings';
import { useSendCheckInLink } from '@/queries/use-checkin';
import { useProperties } from '@/queries/use-properties';
import type { BookingListItem, Property } from '@/types';
import { useBookingLabels } from '@/queries/use-booking-labels';
import { useBookingsList, type BookingRowHandlers } from './bookings-list';
import { useBookingFlowSettings } from './use-booking-flow-settings';
import { useBookingsExport } from './use-bookings-export';
import { BookingFlowError } from './components/booking-flow-error';
import { canOpenCheckOut, canRegisterArrival, isNoShow } from './lib/stay-actions';
import { CheckInDialog } from './components/check-in-dialog';
import { CancelBookingDialog } from './components/cancel-booking-dialog';
import { DeclineBookingDialog } from './components/decline-booking-dialog';
import { BOOKINGS_PAGE_SIZE, BOOKINGS_PATH, bookingExportParams, bookingFilterParams, bookingListParams, currentBookingsSearch } from './lib/booking-list-query';

const NO_PROPERTIES: readonly Property[] = [];
const CALENDAR_PATH = `${BOOKINGS_PATH}/calendar`;

/**
 * The bookings of the host (SR-04): the unified list in `server` mode, with the chips, the filters, the views, the order and the
 * actions of a row (accept, register a manual arrival or departure, send the check-in link, decline, cancel). The server does the
 * searching, filtering, ordering and paging, so the state and the search reach every booking and not only the ten of a page. All
 * of it is in the address (`?chip=toConfirm&q=rossi&f_channel=Airbnb&page=2`): Back, a refresh and the way back from a booking
 * give the list as it was left.
 */
function BookingsListPage() {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  const canWrite = hasPermission('short-rent', 'booking.write');
  const viewsScope = useListViewsScope();
  const { flags } = useFeatureFlags();
  const workspace = flags.bookingWorkspace;
  const labels = useBookingLabels(flags.bookingLabels);

  const canReadProperties = hasPermission('short-rent', 'property.read');
  const properties = useProperties({ mode: 'short' }, { enabled: canReadProperties });
  const flow = useBookingFlowSettings(canWrite);
  const [arriving, setArriving] = useState<BookingListItem | null>(null);
  const { mutate: acceptBooking } = useApproveBookingRequest();
  const { mutate: sendCheckInLink } = useSendCheckInLink();
  const [declining, setDeclining] = useState<BookingListItem | null>(null);
  const [cancelling, setCancelling] = useState<BookingListItem | null>(null);

  const handlers = useMemo<BookingRowHandlers>(
    () => ({
      accept: (booking) => acceptBooking(booking.id),
      arrival: setArriving,
      decline: setDeclining,
      cancel: setCancelling,
      sendLink: (booking) => sendCheckInLink(booking.id),
    }),
    [acceptBooking, sendCheckInLink],
  );

  const list = useBookingsList({
    canWrite, handlers,
    properties: canReadProperties && Array.isArray(properties.data) ? properties.data : NO_PROPERTIES,
    flow: flow.isSuccess ? flow.data : undefined,
    workspace,
    labels: flags.bookingLabels ? labels.data : undefined,
  });
  const { state } = useListState(list);
  const ready = !properties.isLoading;
  const rows = useBookingList(bookingListParams(state), { enabled: ready });
  const counts = useBookingCounts(bookingFilterParams(state), { enabled: ready });

  const wholeFile = useBookingsExport(bookingExportParams(state, visibleColumns(list, state.columns).map(({ id }) => id)));

  const narrowed = state.q.trim() !== '' || Object.keys(state.filters).length > 0;
  const nothingAtAll = !narrowed && counts.data?.all === 0 && !counts.isPlaceholderData;
  const { icon: emptyIcon, ...empty } = list.empty;
  const createPath = state.filters.property
    ? `${BOOKINGS_PATH}/create?propertyId=${encodeURIComponent(state.filters.property)}`
    : `${BOOKINGS_PATH}/create`;

  return (
    <AppShell>
      <div className="space-y-6">
        <PageHeader
          title={t('booking.list.title')}
          primary={canWrite ? { label: t('booking.list.newBooking'), icon: Plus, to: createPath, testId: 'new-booking' } : undefined}
          secondary={[{ label: t('booking.list.calendarView'), icon: CalendarDays, to: CALENDAR_PATH, testId: 'bookings-calendar-view' }]}
          mobilePrimary="fab"
        />

        {canWrite && flow.isError && rows.data?.items.some((row) => !isNoShow(row) && (canRegisterArrival(row) || canOpenCheckOut(row))) && (
          <BookingFlowError retry={() => void flow.refetch()} />
        )}

        {nothingAtAll ? (
          <div data-testid="bookings-empty">
            <EmptyState icon={emptyIcon ?? CalendarDays} {...empty} />
          </div>
        ) : (
          <ListView
            list={list}
            mode="server"
            rows={rows.data?.items ?? []}
            totalCount={rows.data?.totalCount}
            pageSize={BOOKINGS_PAGE_SIZE}
            chipCounts={counts.data && !counts.isPlaceholderData ? { ...counts.data } : undefined}
            isLoading={!ready || rows.isLoading}
            isRefreshing={rows.isPlaceholderData}
            isError={rows.isError && !rows.isLoading}
            error={rows.error}
            errorTitle={t('booking.list.loadError')}
            onRetry={() => void rows.refetch()}
            viewsScope={viewsScope}
            exportAll={flags.agentEngine ? wholeFile.run : undefined}
            notice={wholeFile.notice}
            testId="bookings-list"
          />
        )}
      </div>

      {arriving && canWrite && (isNoShow(arriving) || (flow.isSuccess && flow.data?.arrivalMode === 'Manual')) && (
        <CheckInDialog booking={arriving} open onOpenChange={(open) => { if (!open) setArriving(null); }} />
      )}
      <DeclineBookingDialog
        booking={declining}
        open={declining !== null}
        onOpenChange={(open) => {
          if (!open) setDeclining(null);
        }}
      />
      <CancelBookingDialog
        bookingId={cancelling?.id ?? ''}
        open={cancelling !== null}
        onOpenChange={(open) => {
          if (!open) setCancelling(null);
        }}
      />
    </AppShell>
  );
}

export function BookingsPage() {
  const [address] = useSearchParams();
  const current = currentBookingsSearch(address);
  if (current) return <Navigate to={{ search: `?${current}` }} replace />;
  return <BookingsListPage />;
}
