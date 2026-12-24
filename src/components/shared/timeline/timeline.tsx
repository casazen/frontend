import { useCallback, useMemo, useState } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Circle, Info, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { STATUS_TONE_CLASSES } from '@/components/shared/status/status-view';
import { Button } from '@/components/ui/button';
import { safeReturnTo } from '@/lib/auth-return-to';
import type { StatusTone } from '@/lib/status-dictionary';
import { cn } from '@/lib/utils';
import { formatAbsolute, formatRelative } from './timeline-time';
import { useNowDate } from '@/hooks/use-now';

/** How an event weighs: the colors, the icon and the word of the status badges (`StatusBadge`), so that it is never only a color. */
export type TimelineTone = StatusTone;

/** What an event is about: in `rows` and `tiles` it colours the icon of a quiet (`neutral`) event, so the list reads at a glance. */
export type TimelineTopic = 'money' | 'guest' | 'work' | 'compliance' | 'automation' | 'booking' | 'cancellation';

export interface TimelineEvent {
  id: string;
  at?: string | null;
  title: string;
  description?: string;
  actor?: string;
  tone?: TimelineTone;
  topic?: TimelineTopic;
  icon?: LucideIcon;
  href?: string;
  /** With `href`: the title stays plain and this link closes the line of detail. */
  linkLabel?: string;
}

/** `line`: joined by a line; `rows`: a divided list with who and when on the right; `tiles`: a short list of the last events. */
export type TimelineLayout = 'line' | 'rows' | 'tiles';

export interface TimelineProps {
  layout?: TimelineLayout;
  events: readonly TimelineEvent[];
  order?: 'desc' | 'asc' | 'given';
  limit?: number;
  label?: string;
  emptyText?: string;
  className?: string;
  testId?: string;
}

const DEFAULT_LIMIT = 5;
const DEFAULT_TONE: TimelineTone = 'neutral';

const TONE_ICONS: Record<TimelineTone, LucideIcon> = {
  neutral: Circle,
  info: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  danger: AlertCircle,
};

const TOPIC_CLASSES: Record<TimelineTopic, { tile: string; dot: string }> = {
  money: { tile: 'bg-success-soft text-success-foreground', dot: 'max-md:bg-success' },
  guest: { tile: 'bg-info-soft text-info-foreground', dot: 'max-md:bg-info' },
  work: { tile: 'bg-primary-soft text-primary-text', dot: 'max-md:bg-primary' },
  compliance: { tile: 'bg-warning-soft text-warning-foreground', dot: 'max-md:bg-warning' },
  automation: { tile: 'bg-violet-100 text-violet-800', dot: 'max-md:bg-violet-600' },
  booking: { tile: 'bg-teal-100 text-teal-900', dot: 'max-md:bg-teal-700' },
  cancellation: { tile: 'bg-danger-soft text-danger-foreground', dot: 'max-md:bg-danger' },
};

function lookOf(layout: TimelineLayout, tone: TimelineTone, topic: TimelineTopic | undefined): string {
  if (layout !== 'line' && topic && tone !== 'danger') {
    return cn(TOPIC_CLASSES[topic].tile, layout === 'rows' && TOPIC_CLASSES[topic].dot);
  }
  return layout === 'rows' && tone !== 'danger' ? 'bg-muted text-foreground max-md:bg-(--stone-400)' : STATUS_TONE_CLASSES[tone];
}

interface SortedEvent {
  event: TimelineEvent;
  time: Date | null;
}

function sortEvents(events: readonly TimelineEvent[], order: 'desc' | 'asc' | 'given'): SortedEvent[] {
  const dated = events.map((event) => {
    const time = event.at ? new Date(event.at) : null;
    return { event, time: time && !Number.isNaN(time.getTime()) ? time : null };
  });
  if (order === 'given') return dated;
  const direction = order === 'asc' ? 1 : -1;
  return dated.sort((a, b) => {
    if (!a.time || !b.time) return a.time ? -1 : b.time ? 1 : 0;
    return direction * (a.time.getTime() - b.time.getTime());
  });
}

/**
 * What happened, in order (UI-15): a vertical line of events, each with its icon, its title, a line of detail, the time and who
 * did it. The time is told twice, as the date and the hour in Rome ("16 ott, 11:30") and as how long ago ("2 ore fa", up to a
 * week), both inside a `<time>`. The tone of an event (`success`, `warning`, `danger`, `info`) is its color, its icon and a word
 * for a screen reader, never the color alone. Past `limit` events a "Mostra altri" button adds more, and puts the focus on the
 * first of them.
 *
 *     <Timeline events={[{ id: 'paid', at: '2026-10-16T09:30:00Z', title: 'Pagamento ricevuto', tone: 'success' }]} />
 *
 * It tells what the page gives it: the texts come already translated, and no personal data is put in them by the timeline.
 */
export function Timeline({ layout = 'line', events, order = 'desc', limit = DEFAULT_LIMIT, label, emptyText, className, testId }: TimelineProps) {
  const { t, i18n } = useTranslation();
  const now = useNowDate();
  const step = Math.max(1, limit);
  const [shownCount, setShownCount] = useState(step);
  const [focusId, setFocusId] = useState<string | null>(null);
  const focusOnMount = useCallback((element: HTMLLIElement | null) => element?.focus({ preventScroll: true }), []);

  const sorted = useMemo(() => sortEvents(events, order), [events, order]);

  if (sorted.length === 0) {
    return (
      <p data-testid={testId ?? 'timeline-empty'} className={cn('text-sm text-foreground/70', className)}>
        {emptyText ?? t('detailDrawer.timeline.empty')}
      </p>
    );
  }

  const visible = sorted.slice(0, shownCount);
  const hidden = sorted.length - visible.length;

  return (
    <div className={cn('min-w-0', className)} data-testid={testId}>
      <ol role="list" aria-label={label ?? t('detailDrawer.timeline.label')} className="flex list-none flex-col">
        {visible.map(({ event, time }, index) => {
          const tone = event.tone ?? DEFAULT_TONE;
          const Icon = event.icon ?? TONE_ICONS[tone];
          const toneWord = tone === DEFAULT_TONE ? null : t(`detailDrawer.timeline.tone.${tone}`);
          const relative = time ? formatRelative(time, now, i18n.language) : null;
          const href = safeReturnTo(event.href);
          return (
            <li
              key={event.id}
              ref={event.id === focusId ? focusOnMount : undefined}
              tabIndex={event.id === focusId ? -1 : undefined}
              data-tone={tone}
              data-topic={event.topic}
              className={cn('relative flex gap-3 outline-none', layout === 'line' ? 'pb-5 last:pb-0' : layout === 'rows' ? 'border-b border-[var(--stone-100)] py-3 first:pt-0 last:border-b-0 last:pb-0 max-md:border-b-0 max-md:py-1.5' : 'pb-3.5 last:pb-0')}
            >
              {layout === 'line' && index < visible.length - 1 ? <span aria-hidden="true" className="absolute bottom-0 left-3 top-7 w-px -translate-x-1/2 bg-border" /> : null}
              <span aria-hidden="true" className={cn('relative flex shrink-0 items-center justify-center', layout === 'line' ? 'size-6 rounded-full ring-1 ring-inset' : layout === 'rows' ? 'size-7 rounded-full max-md:mt-2 max-md:size-2' : 'size-7 rounded-md', lookOf(layout, tone, event.topic))}>
                <Icon className={cn('size-3.5', layout === 'rows' && 'max-md:hidden')} />
              </span>
              <div className={cn('min-w-0 flex-1', layout === 'rows' && 'sm:grid sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-x-4')}>
                <p className={cn('break-words text-sm leading-6 text-foreground', layout === 'line' ? 'font-medium' : 'font-semibold')}>
                  {toneWord ? <span className="sr-only">{toneWord}: </span> : null}
                  {href && !event.linkLabel ? (
                    <Link
                      to={href}
                      className="rounded-sm underline decoration-foreground/40 underline-offset-4 hover:decoration-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:py-2.5"
                    >
                      {event.title}
                    </Link>
                  ) : (
                    event.title
                  )}
                </p>
                {event.description || (href && event.linkLabel) ? (
                  <p className="mt-0.5 whitespace-pre-line break-words text-sm text-foreground/70">
                    {event.description}
                    {href && event.linkLabel ? (
                      <>
                        {event.description ? ' · ' : null}
                        <Link to={href} className="rounded-sm font-medium text-primary-text underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                          {event.linkLabel}
                        </Link>
                      </>
                    ) : null}
                  </p>
                ) : null}
                {time || event.actor ? (
                  <p className={cn('mt-0.5 break-words text-xs text-foreground/70', layout === 'rows' && 'sm:col-start-2 sm:row-start-1 sm:text-end sm:leading-5')}>
                    {time ? (
                      <time dateTime={time.toISOString()}>
                        {formatAbsolute(time, now, i18n.language)}
                        {relative && layout !== 'rows' ? ` · ${relative}` : ''}
                      </time>
                    ) : null}
                    {event.actor ? `${time ? ' · ' : ''}${layout !== 'line' ? event.actor : t('detailDrawer.timeline.by', { actor: event.actor })}` : null}
                  </p>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
      {hidden > 0 ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="mt-3"
          data-testid="timeline-show-more"
          onClick={() => {
            setFocusId(sorted[shownCount]?.event.id ?? null);
            setShownCount((count) => count + step);
          }}
        >
          {t('detailDrawer.timeline.showMore', { count: Math.min(step, hidden) })}
        </Button>
      ) : null}
    </div>
  );
}
