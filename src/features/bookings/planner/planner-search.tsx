import { useId, useState, type ChangeEvent, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { bookingsApi } from '@/api/bookings.api';
import { FilterSearchInput } from '@/components/shared/filter-row';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { formatStayDate } from '@/lib/stay-dates';
import { cn } from '@/lib/utils';
import type { BookingListItem } from '@/types';
import { stayDateOf } from '../lib/booking-price';

function stayRange(booking: BookingListItem, language: string): string {
  const day = (value: string) => formatStayDate(stayDateOf(value), language, { weekday: 'short', day: 'numeric', month: 'short' });
  return `${day(booking.checkInDate)} → ${day(booking.checkOutDate)}`;
}

/** Name, CasaZen code or channel code: the result moves the planner to its dates and lights its bar. */
export function PlannerSearch({ onPick, phone = false }: { onPick: (booking: BookingListItem) => void; phone?: boolean }) {
  const { t, i18n } = useTranslation();
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const q = useDebouncedValue(text.trim(), 250);
  const listId = useId();
  const results = useQuery({
    queryKey: ['planner-search', q],
    queryFn: () => bookingsApi.search({ q, pageSize: 8 }),
    enabled: q.length >= 2,
    staleTime: 30_000,
  });
  const items = results.data?.items ?? [];
  const pick = (booking: BookingListItem) => {
    setOpen(false);
    setText('');
    onPick(booking);
  };
  const field = {
    type: 'search',
    value: text,
    onChange: (event: ChangeEvent<HTMLInputElement>) => {
      setText(event.target.value);
      setOpen(true);
    },
    onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key === 'Escape') setOpen(false);
      if (event.key === 'Enter' && items[0]) pick(items[0]);
    },
    'aria-controls': listId,
    'aria-expanded': open && q.length >= 2,
    role: 'combobox',
    'aria-autocomplete': 'list',
    'data-testid': 'planner-search-input',
  } as const;
  return (
    <div className={cn('relative', phone && 'w-full')} data-testid="planner-search">
      {phone ? (
        <label className="planner-panel-field">
          <span>{t('planner.search.label')}</span>
          <input {...field} className="min-h-11 w-full rounded-md border border-input bg-card px-3 text-base font-normal" />
        </label>
      ) : (
        <FilterSearchInput label={t('planner.search.label')} placeholder={t('planner.search.placeholder')} {...field} />
      )}
      {phone ? <p className="mt-1.5 text-xs text-muted-foreground">{t('planner.search.hint')}</p> : null}
      {open && q.length >= 2 && (
        <ul id={listId} role="listbox" className={cn('mt-1 max-h-72 overflow-y-auto rounded-lg border bg-popover', phone ? 'mt-2.5 w-full divide-y' : 'absolute z-30 w-80 p-1 shadow-lg')}>
          {results.isFetching && items.length === 0 ? (
            <li role="option" aria-selected={false} aria-disabled="true" className="px-3 py-2 text-sm text-muted-foreground">{t('planner.search.searching')}</li>
          ) : items.length === 0 ? (
            <li role="option" aria-selected={false} aria-disabled="true" className="px-3 py-2 text-sm text-muted-foreground">{t('planner.search.none')}</li>
          ) : items.map((booking) => (
            <li key={booking.id} role="option" aria-selected={false}>
              <button type="button" className="flex min-h-11 w-full flex-col items-start rounded-md px-3 py-1.5 text-start text-sm hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
                onClick={() => pick(booking)} data-testid="planner-search-result">
                <span className="font-medium">
                  {[booking.guest?.firstName, booking.guest?.lastName].filter(Boolean).join(' ')}
                  {phone ? <> · {booking.propertyShortCode ? <span className="planner-code">{booking.propertyShortCode}</span> : null} {booking.propertyName}</> : null}
                </span>
                <span className="text-xs text-muted-foreground">
                  {(phone
                    ? [stayRange(booking, i18n.language), booking.bookingCode, booking.externalCode]
                    : [booking.bookingCode, booking.externalCode, booking.propertyShortCode ?? booking.propertyName,
                      formatStayDate(stayDateOf(booking.checkInDate), i18n.language, { day: 'numeric', month: 'short' })]).filter(Boolean).join(' · ')}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
