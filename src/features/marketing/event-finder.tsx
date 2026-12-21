import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation } from '@tanstack/react-query';
import { CalendarDays, CalendarPlus, CalendarSearch, CalendarX2, Check, CheckCircle2, CircleHelp, ExternalLink, Repeat, type LucideIcon } from 'lucide-react';
import { marketingStudioApi, type EventConfidence, type LocalEvent } from '@/api/marketing-studio.api';
import { ComunePicker } from '@/components/shared/comune-picker';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import type { Comune } from '@/types/comune.types';
import { TONE_STYLES, type CalmTone } from '@/components/shared/calm/calm-tone';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { addDays, isStayDate, nightsBetween, todayInRome } from '@/lib/stay-dates';
import { cn } from '@/lib/utils';
import { eventDateText } from './event-date';
import type { ManualEvent } from './manual-event';
import { isHome } from './places/property-scope';
import { marketingErrorText } from './marketing-error';

const EVENT_SEARCH_DEFAULT_DAYS = 60;
const EVENT_SEARCH_MAX_DAYS = 180;

const CONFIDENCE_LOOK: Record<EventConfidence, { tone: CalmTone; icon: LucideIcon }> = {
  confirmed: { tone: 'success', icon: CheckCircle2 },
  provisional: { tone: 'warning', icon: CircleHelp },
  recurring: { tone: 'info', icon: Repeat },
};

const isConfidence = (value: unknown): value is EventConfidence => typeof value === 'string' && value in CONFIDENCE_LOOK;

export function EventConfidenceBadge({ confidence, className }: { confidence: LocalEvent['confidence']; className?: string }) {
  const { t } = useTranslation();
  if (!isConfidence(confidence)) return null;
  const look = CONFIDENCE_LOOK[confidence];
  const tone = TONE_STYLES[look.tone];
  return (
    <span
      className={cn('inline-flex w-fit items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold', tone.badge, tone.accent, className)}
      data-testid="event-confidence"
      data-confidence={confidence}
    >
      <look.icon aria-hidden="true" className="size-3.5 shrink-0" />
      {t(`marketingStudio.eventFinder.confidence.${confidence}`)}
    </span>
  );
}

function sourceHost(source: string): string | null {
  if (!/^https?:\/\//i.test(source)) return null;
  try {
    return new URL(source).hostname.replace(/^www\./, '');
  } catch {
    return null;
  }
}

export function EventSourceLink({ source, className }: { source: string; className?: string }) {
  const { t } = useTranslation();
  const host = sourceHost(source);
  if (!host) return null;
  const label = host === 'wikipedia.org' || host.endsWith('.wikipedia.org') ? t('marketingStudio.eventFinder.sourceWikipedia') : t('marketingStudio.eventFinder.source', { host });
  return (
    <a
      href={source}
      target="_blank"
      rel="noreferrer"
      className={cn(
        'inline-flex min-h-9 items-center gap-1 rounded-md text-sm font-medium text-primary-text underline-offset-4 hover:underline pointer-coarse:min-h-11',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        className,
      )}
    >
      {label}
      <ExternalLink aria-hidden="true" className="size-3.5 shrink-0" />
    </a>
  );
}

function DateTile({ date }: { date: string }) {
  const { i18n } = useTranslation();
  const parsed = isStayDate(date) ? new Date(`${date}T12:00:00`) : null;
  return (
    <span aria-hidden="true" className="flex size-14 shrink-0 flex-col items-center justify-center rounded-xl bg-primary-soft text-primary-text">
      {parsed ? (
        <>
          <span className="text-xl font-bold leading-none tabular-nums">{new Intl.DateTimeFormat(i18n.language, { day: 'numeric' }).format(parsed)}</span>
          <span className="mt-0.5 text-xs font-semibold uppercase">{new Intl.DateTimeFormat(i18n.language, { month: 'short' }).format(parsed).replace('.', '')}</span>
        </>
      ) : (
        <CalendarDays className="size-6" />
      )}
    </span>
  );
}

function ManualEventForm({ onUse, onCancel }: { onUse: (event: ManualEvent) => void; onCancel: () => void }) {
  const { t, i18n } = useTranslation();
  const id = useId();
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [note, setNote] = useState('');
  const ready = name.trim().length > 0 && isStayDate(date);

  return (
    <div className="space-y-3 rounded-2xl bg-muted/50 p-4" data-testid="manual-event-form">
      <p className="flex items-center gap-2 font-semibold">
        <CalendarPlus aria-hidden="true" className="size-4 shrink-0 text-primary-text" />
        {t('marketingStudio.eventFinder.manual.title')}
      </p>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_11rem]">
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-name`}>{t('marketingStudio.eventFinder.manual.name')}</Label>
          <Input
            id={`${id}-name`}
            value={name}
            maxLength={200}
            placeholder={t('marketingStudio.eventFinder.manual.namePlaceholder')}
            onChange={(event) => setName(event.target.value)}
            data-testid="manual-event-name"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-date`}>{t('marketingStudio.eventFinder.manual.date')}</Label>
          <Input id={`${id}-date`} type="date" value={date} onChange={(event) => setDate(event.target.value)} data-testid="manual-event-date" />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-note`}>{t('marketingStudio.eventFinder.manual.note')}</Label>
        <Textarea
          id={`${id}-note`}
          rows={2}
          maxLength={500}
          value={note}
          placeholder={t('marketingStudio.eventFinder.manual.notePlaceholder')}
          onChange={(event) => setNote(event.target.value)}
          data-testid="manual-event-note"
        />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          disabled={!ready}
          onClick={() => {
            const sentence = t('marketingStudio.eventFinder.manual.brief', { name: name.trim(), date: eventDateText(date, i18n.language) });
            onUse({ name: name.trim(), date, note: note.trim(), brief: [sentence, note.trim()].filter(Boolean).join(' ') });
          }}
          data-testid="manual-event-use"
        >
          {t('marketingStudio.eventFinder.manual.use')}
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel}>
          {t('marketingStudio.eventFinder.manual.cancel')}
        </Button>
      </div>
    </div>
  );
}

const PLACE_MODES = ['home', 'comune'] as const;
type PlaceMode = typeof PLACE_MODES[number];

interface EventFinderProps {
  // A home's id, or the choice of all the homes or of no home, which searches by comune.
  propertyId: string;
  selected: LocalEvent | null;
  manual: ManualEvent | null;
  onSelect: (event: LocalEvent) => void;
  onManual: (event: ManualEvent) => void;
  disabled?: boolean;
  className?: string;
}

export function EventFinder({ propertyId, selected, manual, onSelect, onManual, disabled = false, className }: EventFinderProps) {
  const { t, i18n } = useTranslation();
  const id = useId();
  const [from, setFrom] = useState(() => todayInRome());
  const [to, setTo] = useState(() => addDays(todayInRome(), EVENT_SEARCH_DEFAULT_DAYS));
  const [manualOpen, setManualOpen] = useState(false);
  const { flags, aiAccess } = useFeatureFlags();
  const home = isHome(propertyId);
  const byComuneAllowed = flags.marketingAllHomes;
  const [chosenMode, setMode] = useState<PlaceMode>('home');
  const mode: PlaceMode = !byComuneAllowed ? 'home' : home ? chosenMode : 'comune';
  const [comune, setComune] = useState<Comune | null>(null);
  const search = useMutation({
    mutationFn: () => marketingStudioApi.events(mode === 'comune' && comune ? { istatCode: comune.istatCode } : propertyId, from, to),
  });

  const validDates = isStayDate(from) && isStayDate(to);
  const periodError = !validDates
    ? null
    : to < from
      ? t('marketingStudio.eventFinder.periodInvalid')
      : nightsBetween(from, to) > EVENT_SEARCH_MAX_DAYS
        ? t('marketingStudio.eventFinder.periodTooLong', { count: EVENT_SEARCH_MAX_DAYS })
        : null;
  const placeReady = mode === 'comune' ? comune !== null : home;
  const canSearch = placeReady && validDates && periodError === null && !disabled;
  const results = search.data ?? [];
  const searched = search.isSuccess || search.isError;
  const nothingFound = search.isSuccess && results.length === 0;

  const applyManual = (event: ManualEvent) => {
    setManualOpen(false);
    onManual(event);
  };

  if (aiAccess === false) {
    return (
      <fieldset disabled={disabled} className={className}>
        {manual && <p role="status">{t('marketingStudio.eventFinder.manual.added', { name: manual.name, date: eventDateText(manual.date, i18n.language) })}</p>}
        {manualOpen
          ? <ManualEventForm onUse={applyManual} onCancel={() => setManualOpen(false)} />
          : <Button type="button" onClick={() => setManualOpen(true)}>{t('marketingStudio.eventFinder.manual.open')}</Button>}
      </fieldset>
    );
  }

  const manualOffer = manualOpen ? (
    <ManualEventForm onUse={applyManual} onCancel={() => setManualOpen(false)} />
  ) : (
    <Button type="button" variant={nothingFound || search.isError ? 'soft' : 'ghost'} size="sm" onClick={() => setManualOpen(true)} data-testid="manual-event-open">
      <CalendarPlus aria-hidden="true" className="size-4" />
      {t(nothingFound || search.isError ? 'marketingStudio.eventFinder.manual.open' : 'marketingStudio.eventFinder.manual.notListed')}
    </Button>
  );

  return (
    <section aria-labelledby={`${id}-title`} className={cn('space-y-4 rounded-2xl border bg-card p-4 sm:p-5', className)} data-testid="event-finder">
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-xl bg-info-soft text-info-foreground">
          <CalendarSearch className="size-5" />
        </span>
        <div className="min-w-0 space-y-0.5">
          <h3 id={`${id}-title`} className="font-semibold leading-snug">
            {t('marketingStudio.eventFinder.title')}
          </h3>
          <p className="text-sm text-foreground/75">{t('marketingStudio.eventFinder.intro')}</p>
        </div>
      </div>

      <fieldset disabled={disabled} className="m-0 min-w-0 space-y-4 border-0 p-0">
        {byComuneAllowed && home ? (
          <div role="radiogroup" aria-label={t('marketingMedia.events.modeLabel')} className="inline-flex rounded-full bg-muted p-1" data-testid="event-mode">
            {PLACE_MODES.map((item) => (
              <button
                key={item}
                type="button"
                role="radio"
                aria-checked={mode === item}
                onClick={() => {
                  setMode(item);
                  search.reset();
                }}
                className={cn(
                  'min-h-9 rounded-full px-3.5 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11',
                  mode === item ? 'bg-card shadow-sm ring-1 ring-inset ring-border' : 'text-foreground/75 hover:text-foreground',
                )}
                data-testid={`event-mode-${item}`}
              >
                {t(`marketingMedia.events.mode.${item}`)}
              </button>
            ))}
          </div>
        ) : null}
        {mode === 'comune' ? (
          <div className="max-w-md space-y-1.5">
            <Label htmlFor={`${id}-comune`}>{t('marketingMedia.events.comune')}</Label>
            <ComunePicker
              id={`${id}-comune`}
              istatCode={comune?.istatCode ?? null}
              onChange={(next) => {
                setComune(next);
                search.reset();
              }}
              placeholder={t('marketingMedia.events.comunePlaceholder')}
              data-testid="event-comune"
            />
          </div>
        ) : null}
        <div className="grid grid-cols-[repeat(auto-fit,minmax(10rem,1fr))] items-end gap-3 sm:flex sm:flex-wrap">
          <div className="min-w-0 space-y-1.5">
            <Label htmlFor={`${id}-from`}>{t('marketingStudio.from')}</Label>
            <Input
              id={`${id}-from`}
              type="date"
              value={from}
              onChange={(event) => setFrom(event.target.value)}
              className="w-full sm:w-44"
              data-testid="event-from"
            />
          </div>
          <div className="min-w-0 space-y-1.5">
            <Label htmlFor={`${id}-to`}>{t('marketingStudio.to')}</Label>
            <Input
              id={`${id}-to`}
              type="date"
              min={from}
              max={isStayDate(from) ? addDays(from, EVENT_SEARCH_MAX_DAYS) : undefined}
              value={to}
              aria-invalid={periodError ? true : undefined}
              aria-describedby={periodError ? `${id}-period-error` : undefined}
              onChange={(event) => setTo(event.target.value)}
              className="w-full sm:w-44"
              data-testid="event-to"
            />
          </div>
          <Button
            type="button"
            onClick={() => search.mutate()}
            loading={search.isPending}
            disabled={!canSearch}
            aria-describedby={placeReady ? undefined : `${id}-needs-property`}
            className="col-span-full justify-self-start"
            data-testid="event-search"
          >
            <CalendarSearch aria-hidden="true" className="size-4" />
            {t(search.isPending ? 'marketingStudio.eventFinder.searching' : 'marketingStudio.eventFinder.search')}
          </Button>
        </div>
        {periodError ? (
          <p id={`${id}-period-error`} role="alert" className="text-sm text-danger-foreground">
            {periodError}
          </p>
        ) : placeReady ? (
          <p className="text-sm text-foreground/70">{t('marketingStudio.eventFinder.hint')}</p>
        ) : (
          <p id={`${id}-needs-property`} className="text-sm text-foreground/70" data-testid="event-needs-property">
            {t(mode === 'comune' ? 'marketingMedia.events.needsComune' : 'marketingStudio.eventFinder.needsProperty')}
          </p>
        )}

        {search.isPending ? (
          <div role="status" className="space-y-2">
            <span className="sr-only">{t('marketingStudio.eventFinder.searching')}</span>
            <Skeleton className="h-20 w-full rounded-2xl" />
            <Skeleton className="h-20 w-full rounded-2xl" />
          </div>
        ) : null}

        {search.isError ? <Alert variant="danger">{marketingErrorText(search.error, t)}</Alert> : null}

        {nothingFound ? (
          <div role="status" className="flex flex-col items-center gap-2 rounded-2xl border border-dashed p-5 text-center" data-testid="event-empty">
            <span aria-hidden="true" className="grid size-12 place-items-center rounded-2xl bg-muted text-foreground/60">
              <CalendarX2 className="size-6" />
            </span>
            <p className="max-w-sm text-sm text-foreground/80">{t('marketingStudio.eventFinder.empty')}</p>
          </div>
        ) : null}

        {results.length > 0 ? (
          <fieldset className="m-0 min-w-0 border-0 p-0">
            <legend className="mb-2 text-sm font-medium">{t('marketingStudio.eventFinder.results')}</legend>
            <ul className="space-y-2">
              {results.map((event, index) => {
                const checked = selected !== null && selected.name === event.name && selected.date === event.date;
                const itemId = `${id}-event-${index}`;
                return (
                  <li
                    key={`${event.name}-${event.date}-${index}`}
                    className={cn(
                      'rounded-2xl border bg-background p-3 transition-colors hover:bg-muted/40',
                      'has-checked:bg-muted/60 has-checked:ring-2 has-checked:ring-foreground',
                      'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring',
                    )}
                    data-testid="event-result"
                  >
                    <label className="flex cursor-pointer items-start gap-3">
                      <input
                        type="radio"
                        name={`${id}-event`}
                        className="peer sr-only"
                        checked={checked}
                        disabled={disabled}
                        aria-labelledby={`${itemId}-name ${itemId}-date`}
                        aria-describedby={`${itemId}-details`}
                        onChange={() => onSelect(event)}
                      />
                      <DateTile date={event.date} />
                      <span className="min-w-0 flex-1 space-y-1">
                        <span id={`${itemId}-name`} className="block break-words font-semibold leading-snug">
                          {event.name}
                        </span>
                        <span id={`${itemId}-date`} className="block text-sm text-foreground/75">
                          {eventDateText(event.date, i18n.language)}
                        </span>
                        <span id={`${itemId}-details`} className="block space-y-1">
                          <EventConfidenceBadge confidence={event.confidence} />
                          {event.description ? <span className="block break-words text-sm text-foreground/80">{event.description}</span> : null}
                        </span>
                      </span>
                      <span
                        aria-hidden="true"
                        className="grid size-6 shrink-0 place-items-center rounded-full text-transparent ring-2 ring-inset ring-muted-foreground peer-checked:bg-foreground peer-checked:text-background peer-checked:ring-foreground"
                      >
                        <Check className="size-3.5" strokeWidth={3} />
                      </span>
                    </label>
                    <EventSourceLink source={event.source} className="ml-[4.25rem]" />
                  </li>
                );
              })}
            </ul>
          </fieldset>
        ) : null}

        {manual ? (
          <p role="status" className="flex items-center gap-2 rounded-xl bg-success-soft p-3 text-sm text-success-foreground" data-testid="manual-event-added">
            <CheckCircle2 aria-hidden="true" className="size-4 shrink-0" />
            <span className="min-w-0 break-words">{t('marketingStudio.eventFinder.manual.added', { name: manual.name, date: eventDateText(manual.date, i18n.language) })}</span>
          </p>
        ) : null}

        {searched || manualOpen ? manualOffer : null}
      </fieldset>
    </section>
  );
}
