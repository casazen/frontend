import { useId, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { formatStayDate } from '@/lib/stay-dates';
import { useBookingList } from '@/queries/use-bookings';
import type { BookingListItem } from '@/types';

const PAGE_SIZE = 25;

interface BookingChoiceProps {
  value: string;
  onChange: (id: string) => void;
  disabled?: boolean;
  /** What happens with no booking chosen, for a flow that can do without one. */
  withoutLabel?: string;
}

function bookingLabel(booking: BookingListItem, locale: string): string {
  return [booking.bookingCode, booking.propertyName, formatStayDate(booking.checkInDate, locale)].filter(Boolean).join(' · ');
}

/** The booking a flow is tried or started on. With more bookings than the list holds, a search finds the others. */
export function BookingChoice({ value, onChange, disabled = false, withoutLabel }: BookingChoiceProps) {
  const { t, i18n } = useTranslation();
  const id = useId();
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const bookings = useBookingList({ q: query || undefined, page: 1, pageSize: PAGE_SIZE });
  const items = bookings.data?.items ?? [];
  const more = (bookings.data?.totalCount ?? 0) > items.length;

  function search(event: FormEvent) {
    event.preventDefault();
    onChange('');
    setQuery(text.trim());
  }

  if (bookings.isError) {
    return (
      <div role="alert" className="space-y-2 text-sm">
        <p>{t('routines.flow.bookingsError')}</p>
        <Button type="button" variant="outline" className="min-h-11" onClick={() => void bookings.refetch()}>{t('routines.flow.retry')}</Button>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      <div>
        <label htmlFor={id} className="text-sm font-semibold">{t('agents.booking.label')}</label>
        <Select id={id} className="h-11" wrapperClassName="mt-1.5" value={value} disabled={disabled || bookings.isPending} onChange={(event) => onChange(event.target.value)} data-testid="agent-booking">
          <option value="">{bookings.isPending ? t('agents.loading') : withoutLabel ?? t(items.length ? 'agents.booking.choose' : 'agents.booking.none')}</option>
          {items.map((booking) => <option key={booking.id} value={booking.id}>{bookingLabel(booking, i18n.language)}</option>)}
        </Select>
      </div>
      {more || query ? (
        <form onSubmit={search} className="flex gap-2">
          <Input type="search" className="h-11 min-w-0 flex-1" aria-label={t('agents.booking.search')} placeholder={t('agents.booking.search')} value={text} onChange={(event) => setText(event.target.value)} disabled={disabled} />
          <Button type="submit" variant="outline" className="min-h-11" disabled={disabled}>{t('routines.flow.searchButton')}</Button>
        </form>
      ) : null}
    </div>
  );
}
