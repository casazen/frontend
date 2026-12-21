import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { bookingsApi } from '@/api/bookings.api';
import { Input } from '@/components/ui/input';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { formatStayDate } from '@/lib/stay-dates';
import type { BookingListItem } from '@/types';
import { stayDateOf } from '../lib/booking-price';

/** Name, CasaZen code or channel code: the result moves the planner to its dates and lights its bar. */
export function PlannerSearch({ onPick }: { onPick: (booking: BookingListItem) => void }) {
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
  return (
    <div className="relative w-full sm:w-72" data-testid="planner-search">
      <Search aria-hidden="true" className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        type="search"
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setOpen(true);
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') setOpen(false);
          if (event.key === 'Enter' && items[0]) pick(items[0]);
        }}
        placeholder={t('planner.search.placeholder')}
        aria-label={t('planner.search.label')}
        aria-controls={listId}
        aria-expanded={open && q.length >= 2}
        role="combobox"
        aria-autocomplete="list"
        className="ps-9"
        data-testid="planner-search-input"
      />
      {open && q.length >= 2 && (
        <ul id={listId} role="listbox" className="absolute z-30 mt-1 max-h-72 w-full overflow-y-auto rounded-lg border bg-popover p-1 shadow-lg">
          {results.isFetching && items.length === 0 ? (
            <li role="option" aria-selected={false} aria-disabled="true" className="px-3 py-2 text-sm text-muted-foreground">{t('planner.search.searching')}</li>
          ) : items.length === 0 ? (
            <li role="option" aria-selected={false} aria-disabled="true" className="px-3 py-2 text-sm text-muted-foreground">{t('planner.search.none')}</li>
          ) : items.map((booking) => (
            <li key={booking.id} role="option" aria-selected={false}>
              <button type="button" className="flex min-h-11 w-full flex-col items-start rounded-md px-3 py-1.5 text-start text-sm hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
                onClick={() => pick(booking)} data-testid="planner-search-result">
                <span className="font-medium">{[booking.guest?.firstName, booking.guest?.lastName].filter(Boolean).join(' ')}</span>
                <span className="text-xs text-muted-foreground">
                  {[booking.bookingCode, booking.externalCode, booking.propertyShortCode ?? booking.propertyName,
                    formatStayDate(stayDateOf(booking.checkInDate), i18n.language, { day: 'numeric', month: 'short' })].filter(Boolean).join(' · ')}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
