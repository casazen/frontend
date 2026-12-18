import { useCallback, useEffect, useId, useState } from 'react';
import { Search, Star, SlidersHorizontal, Wrench, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Segmented, type SegmentedOption } from '@/components/ui/segmented';
import { Select } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { MESSAGE_HUB_CHANNELS, type MessageHubChannel, type MessageHubViewCounts } from '@/types';
import { DEFAULT_INBOX_VIEW, INBOX_SEARCH_MAX_LENGTH, viewCount, type InboxState, type InboxView } from '../lib/inbox-state';
import { channelLabel } from '../lib/channels';

const SEARCH_DEBOUNCE_MS = 300;

export interface InboxPropertyOption {
  id: string;
  name: string;
}

interface InboxSearchProps {
  value: string;
  onCommit: (q: string) => void;
}

/**
 * The box of the search: it matches the name of the guest, the code of the booking and the name of the property, never the words of a
 * message (those are not searched). What is typed is applied 300 ms after the last key. The box follows the address when that changes by
 * itself (a link, the Back button, «Azzera i filtri»), and leaves what the person is typing alone when the change is its own.
 */
function InboxSearch({ value, onCommit }: InboxSearchProps) {
  const { t } = useTranslation();
  const id = useId();
  const [input, setInput] = useState(value);
  const [seen, setSeen] = useState(value);
  if (value !== seen) {
    setSeen(value);
    if (value !== input.trim()) setInput(value);
  }

  const typed = input.trim();
  useEffect(() => {
    if (typed === value) return;
    const timer = window.setTimeout(() => onCommit(typed), SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [typed, value, onCommit]);

  return (
    <div className="relative min-w-0">
      <label htmlFor={id} className="sr-only">
        {t('messages.search.label')}
      </label>
      <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        id={id}
        type="search"
        value={input}
        onChange={(event) => setInput(event.target.value)}
        maxLength={INBOX_SEARCH_MAX_LENGTH}
        autoComplete="off"
        enterKeyHint="search"
        placeholder={t('messages.search.placeholder')}
        className="h-11 pl-9"
        data-testid="messages-search"
      />
    </div>
  );
}

interface InboxFiltersProps {
  compact?: boolean;
  state: InboxState;
  onChange: (changes: Partial<InboxState>) => void;
  properties: readonly InboxPropertyOption[];
  counts?: MessageHubViewCounts | null;
}

interface ViewPillsProps {
  state: InboxState;
  onChange: (changes: Partial<InboxState>) => void;
  counts: MessageHubViewCounts | null;
}

function ViewPills({ state, onChange, counts }: ViewPillsProps) {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const pills: { view: InboxView; label: string }[] = [
    { view: 'all', label: t('messages.filter.all') },
    { view: 'unread', label: t('messages.filter.unread') },
    { view: 'toRespond', label: t('messages.filter.toRespond') },
    { view: 'guests', label: t('messages.filter.guests') },
    { view: 'reviews', label: t('reviews.hub.filter') },
    ...(flags.whatsAppHub ? [{ view: 'suppliers' as const, label: t('messages.suppliers.filter') }] : []),
  ];
  return (
    <div role="group" aria-label={t('messages.filter.label')} className="flex flex-wrap gap-2" data-testid="messages-view-pills">
      {pills.map(({ view, label }) => {
        const count = viewCount(counts, view);
        return (
          <button
            key={view}
            type="button"
            aria-pressed={state.view === view}
            onClick={() => onChange({ view })}
            className={cn(
              'inline-flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 pointer-coarse:min-h-11',
              state.view === view ? 'border-[var(--ink-700)] bg-[var(--ink-700)] text-white' : 'border-border-strong bg-card text-foreground hover:bg-muted',
            )}
            data-testid={`messages-view-${view}`}
          >
            {label}
            {count ? <span className="tabular-nums" data-testid={`messages-view-${view}-count`}>{count}</span> : null}
          </button>
        );
      })}
    </div>
  );
}

export function InboxFilters({ state, onChange, properties, compact = false, counts = null }: InboxFiltersProps) {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const filterId = useId();
  const twoColumns = flags.inboxTwoColumns;
  const filterCount = Number(Boolean(state.channel)) + Number(Boolean(state.propertyId)) + Number(Boolean(twoColumns && state.bookingId));
  const [showFilters, setShowFilters] = useState(filterCount > 0);
  const commitSearch = useCallback((q: string) => onChange({ q }), [onChange]);
  const narrowed = state.channel !== null || state.propertyId !== null || state.q !== '';
  const reviewsOn = state.view === 'reviews';
  const suppliersOn = state.view === 'suppliers';
  const views: SegmentedOption<InboxView>[] = [
    { value: 'all', label: t('messages.filter.all'), testId: 'messages-view-all' },
    { value: 'unread', label: t('messages.filter.unread'), testId: 'messages-view-unread' },
    { value: 'toRespond', label: t('messages.filter.toRespond'), testId: 'messages-view-toRespond' },
  ];

  const bookingAndClear = (
    <>
      {state.bookingId ? (
        <p className="flex flex-wrap items-center gap-2 text-sm" data-testid="messages-booking-filter">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1 font-medium">{t('messages.filter.booking')}</span>
          <Button type="button" variant="ghost" size="sm" onClick={() => onChange({ bookingId: null })}>
            <X className="size-4" aria-hidden="true" />
            {t('messages.filter.bookingClear')}
          </Button>
        </p>
      ) : null}

      {narrowed ? (
        <Button type="button" variant="link" size="sm" className="h-auto p-0" onClick={() => onChange({ channel: null, propertyId: null, q: '' })} data-testid="messages-clear-filters">
          {t('messages.filter.clear')}
        </Button>
      ) : null}
    </>
  );

  return (
    <div className="space-y-3" role="search" aria-label={t('messages.search.label')} data-testid="messages-filters">
      <div className={cn('flex flex-col gap-2', !compact && 'md:flex-row md:flex-wrap md:items-center md:justify-between')}>
        <div className="flex min-w-0 items-center gap-2">
          <div className="min-w-0 flex-1"><InboxSearch value={state.q} onCommit={commitSearch} /></div>
          <Button type="button" variant={filterCount ? 'soft' : 'outline'} size="icon" className="size-11 shrink-0"
            aria-label={t('messages.filter.options', { count: filterCount })} title={t('messages.filter.options', { count: filterCount })}
            aria-expanded={showFilters} aria-controls={filterId} onClick={() => setShowFilters(open => !open)}>
            <SlidersHorizontal aria-hidden="true" className="size-4" />
          </Button>
        </div>
        {twoColumns ? null : <Segmented label={t('messages.filter.label')} options={views} value={state.view} onValueChange={(view) => onChange({ view })} className="w-fit max-w-full" />}
      </div>

      {twoColumns ? <ViewPills state={state} onChange={onChange} counts={counts} /> : <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant={reviewsOn ? 'soft' : 'outline'}
          size="sm"
          aria-pressed={reviewsOn}
          onClick={() => onChange({ view: reviewsOn ? DEFAULT_INBOX_VIEW : 'reviews' })}
          data-testid="messages-view-reviews"
        >
          <Star className={cn('size-4', reviewsOn && 'fill-current')} aria-hidden="true" />
          {t('reviews.hub.filter')}
        </Button>
        {flags.whatsAppHub ? (
          <Button
            type="button"
            variant={suppliersOn ? 'soft' : 'outline'}
            size="sm"
            aria-pressed={suppliersOn}
            onClick={() => onChange({ view: suppliersOn ? DEFAULT_INBOX_VIEW : 'suppliers' })}
            data-testid="messages-view-suppliers"
          >
            <Wrench className="size-4" aria-hidden="true" />
            {t('messages.suppliers.filter')}
          </Button>
        ) : null}
      </div>}

      <div id={filterId} hidden={!showFilters}>
        <div className={cn('grid max-w-xl gap-2', properties.length >= 2 && !compact && 'sm:grid-cols-2')}>
          <Select
            size="sm" className="min-h-11"
            aria-label={t('messages.filter.channel')}
            value={state.channel ?? ''}
            onChange={(event) => onChange({ channel: (event.target.value || null) as MessageHubChannel | null })}
            data-testid="messages-channel-filter"
          >
            <option value="">{t('messages.filter.channelAll')}</option>
            {MESSAGE_HUB_CHANNELS.filter(channel => channel !== 'WhatsApp' || flags.whatsAppHub).map((channel) => (
              <option key={channel} value={channel}>
                {channelLabel(channel, t)}
              </option>
            ))}
          </Select>
          {properties.length >= 2 ? (
            <Select
              size="sm" className="min-h-11"
              aria-label={t('messages.filter.property')}
              value={state.propertyId ?? ''}
              onChange={(event) => onChange({ propertyId: event.target.value || null })}
              data-testid="messages-property-filter"
            >
              <option value="">{t('messages.filter.propertyAll')}</option>
              {properties.map((property) => (
                <option key={property.id} value={property.id}>
                  {property.name}
                </option>
              ))}
            </Select>
          ) : null}
        </div>
        {twoColumns ? <div className="mt-3 space-y-2">{bookingAndClear}</div> : null}
      </div>

      {twoColumns ? null : bookingAndClear}
    </div>
  );
}
