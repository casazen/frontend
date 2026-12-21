import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { AlertTriangle, Ban } from 'lucide-react';
import { formatStayDate } from '@/lib/stay-dates';
import { cn } from '@/lib/utils';
import { agendaHref } from '../lib/agenda-range';
import { dayStateOf, type DayEvent, type WorkingDayView } from '../lib/supplier-agenda';
import { DayStateLabel, PendingDayBadge } from './agenda-event-item';
import { GRID_KINDS, KINDS, eventTitle, gridKindOf, startHourOf, useAgendaEventTarget, type GridKind } from './agenda-event-model';

const FIRST_HOUR = 8;
const LAST_HOUR = 18;

function EventChip({ event }: { event: DayEvent }) {
  const { t } = useTranslation();
  const kind = gridKindOf(event);
  const { href, open } = useAgendaEventTarget(event);
  const text = (
    <>
      <span className="block break-words font-semibold first-letter:uppercase">{eventTitle(event, t)}</span>
      <span className="block break-words opacity-90">
        {[
          event.timeRange,
          event.kind === 'request' ? event.clientLabel?.trim() || null : t(KINDS[event.kind].labelKey),
          kind === 'conflict' ? t(GRID_KINDS.conflict.labelKey) : null,
        ].filter(Boolean).join(' · ')}
      </span>
    </>
  );
  const className = cn('block w-full rounded-md border px-2 py-1 text-left text-xs leading-snug', GRID_KINDS[kind].tone);
  const testId = `agenda-grid-event-${kind}`;
  if (open) {
    return <button type="button" onClick={open} className={cn(className, 'min-h-11 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring')} data-testid={testId}>{text}</button>;
  }
  if (href) {
    return <Link to={href} className={cn(className, 'min-h-11 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring')} data-testid={testId}>{text}</Link>;
  }
  return <div className={className} data-testid={testId}>{text}</div>;
}

interface AgendaHourGridProps {
  days: readonly WorkingDayView[];
  today: string;
  pendingDates: ReadonlySet<string>;
}

/**
 * The week as an hour grid (board 61): a column for each day, a row for each hour from 8 to 18 (wider when an entry falls outside),
 * the entries of the whole day on top, and the legend under it. It scrolls sideways on a narrow screen instead of squeezing the days.
 */
export function AgendaHourGrid({ days, today, pendingDates }: AgendaHourGridProps) {
  const { t, i18n } = useTranslation();
  const hours = days.flatMap((day) => day.events.map(startHourOf)).filter((hour): hour is number => hour !== null);
  const first = Math.min(FIRST_HOUR, ...hours);
  const last = Math.max(LAST_HOUR, ...hours);
  const rows = Array.from({ length: last - first + 1 }, (_, index) => first + index);
  const allDay = days.some((day) => day.events.some((event) => startHourOf(event) === null));
  const columns = { gridTemplateColumns: `3.5rem repeat(${days.length}, minmax(7.5rem, 1fr))` };

  return (
    <div className="space-y-3" data-testid="agenda-week">
      <div className="overflow-x-auto rounded-xl border border-border" data-testid="agenda-hour-grid">
        <div role="table" aria-label={t('supplier.agenda.grid.label')} className="grid min-w-max gap-px bg-border text-sm" style={columns}>
          <div role="row" className="contents">
            <span role="columnheader" className="bg-card" />
            {days.map((day) => {
              const state = dayStateOf(day);
              return (
                <div role="columnheader" key={day.date} className={cn('space-y-1 bg-card p-2', day.date === today && 'bg-primary-soft')} data-testid={`availability-${day.date}`}>
                  <Link to={agendaHref('day', day.date, today)} className="inline-flex min-h-11 items-center font-semibold hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    {formatStayDate(day.date, i18n.language, { weekday: 'short', day: 'numeric' })}
                  </Link>
                  {state !== 'open' ? <p className="text-xs"><DayStateLabel state={state} /></p> : null}
                  {pendingDates.has(day.date) ? <PendingDayBadge date={day.date} /> : null}
                </div>
              );
            })}
          </div>
          {allDay ? (
            <div role="row" className="contents">
              <span role="rowheader" className="bg-card p-2 text-xs font-semibold text-foreground/70">{t('supplier.allDay')}</span>
              {days.map((day) => (
                <div role="cell" key={day.date} className="space-y-1 bg-card p-1">
                  {day.events.filter((event) => startHourOf(event) === null).map((event) => <EventChip key={event.id} event={event} />)}
                </div>
              ))}
            </div>
          ) : null}
          {rows.map((hour) => (
            <div role="row" key={hour} className="contents">
              <span role="rowheader" className="bg-card p-2 text-xs font-semibold tabular-nums text-foreground/70">{`${String(hour).padStart(2, '0')}:00`}</span>
              {days.map((day) => {
                const closed = dayStateOf(day) !== 'open';
                return (
                  <div role="cell" key={day.date} className={cn('min-h-11 space-y-1 p-1', closed ? 'bg-muted/50' : 'bg-card')}>
                    {day.events.filter((event) => startHourOf(event) === hour).map((event) => <EventChip key={event.id} event={event} />)}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <ul role="list" aria-label={t('supplier.agenda.grid.legend')} className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-foreground/80" data-testid="agenda-grid-legend">
        {(Object.keys(GRID_KINDS) as GridKind[]).map((kind) => (
          <li key={kind} className="inline-flex items-center gap-2">
            {kind === 'conflict' ? <AlertTriangle aria-hidden="true" className="size-3.5 text-danger-foreground" />
              : kind === 'closed' ? <Ban aria-hidden="true" className="size-3.5" />
                : <span aria-hidden="true" className={cn('inline-block size-3 rounded-sm border', GRID_KINDS[kind].tone)} />}
            {t(GRID_KINDS[kind].labelKey)}
          </li>
        ))}
      </ul>
    </div>
  );
}
