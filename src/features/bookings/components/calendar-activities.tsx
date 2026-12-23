import { useContext, useRef, useState, type ReactNode } from 'react';
import { Check, ChevronLeft, ChevronRight, Coins, FileText, IdCard, Sparkles, Ticket, Wrench } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { formatStayDate, todayInRome } from '@/lib/stay-dates';
import { CalendarActivityContext } from '../lib/calendar-activity-context';
import type { TimelineBar } from '../lib/host-timeline';
import { useCalendarActivities, type CalendarActivity } from '../use-calendar-activities';
import './calendar-activities.css';

const icons = { cleaning: Sparkles, maintenance: Wrench, guest: Ticket, identity: IdCard, payment: Coins, alloggiati: FileText, approval: Check };
type Kind = CalendarActivity['kind'];

export function ActivityIcon({ kind }: { kind: Kind }) {
  const Icon = icons[kind];
  return <Icon className={`activity-icon activity-icon--${kind}`} aria-hidden="true" />;
}

export function ActivityMarker({ date, propertyId }: { date: string; propertyId: string }) {
  const agenda = useContext(CalendarActivityContext);
  const { t, i18n } = useTranslation();
  const items = agenda?.byDay.get(date)?.filter(item => item.propertyId === propertyId);
  if (!agenda || !items?.length) return null;
  const kinds = [...new Set(items.map(item => item.kind))];
  const label = [formatStayDate(date, i18n.language), items[0].propertyName, ...items.map(item =>
    [item.startTime, t(`calendarAgenda.${item.kind}`), item.title].filter(Boolean).join(' '))].join(', ');
  return (
    <button
      type="button"
      className="activity-marker"
      data-kinds={kinds.length}
      aria-label={label}
      title={label}
      data-active={agenda.day === date || undefined}
      data-testid="calendar-activity-marker"
      onMouseDown={event => event.stopPropagation()}
      onTouchStart={event => event.stopPropagation()}
      onClick={event => {
        event.stopPropagation();
        if (items.length === 1) agenda.show(items[0]);
        else agenda.select(date);
      }}
    >
      {kinds.map(kind => <ActivityIcon key={kind} kind={kind} />)}
      {items.length > kinds.length && <span>+{items.length - kinds.length}</span>}
    </button>
  );
}

export function TimelineActivityRow({ days, propertyId }: { days: readonly string[]; propertyId: string }) {
  const agenda = useContext(CalendarActivityContext);
  if (!agenda || !days.some(day => agenda.byDay.get(day)?.some(a => a.propertyId === propertyId))) return null;
  return <div className="timeline-activity-row">{days.map(day => (
    <div key={day}><ActivityMarker date={day} propertyId={propertyId} /></div>
  ))}</div>;
}

/** On the planner the work of a day sits in the row of its unit, in the gap between a departure and the next arrival. */
export function PlannerActivityMarkers({ days, propertyId, bars }: { days: readonly string[]; propertyId: string; bars: readonly TimelineBar[] }) {
  const agenda = useContext(CalendarActivityContext);
  const { t, i18n } = useTranslation();
  if (!agenda) return null;
  return days.map((day, index) => {
    const items = agenda.byDay.get(day)?.filter(item => item.propertyId === propertyId);
    if (!items?.length) return null;
    const kinds = [...new Set(items.map(item => item.kind))];
    const label = items.map(item => [
      t(`calendarAgenda.${item.kind}`), formatStayDate(day, i18n.language, { day: 'numeric', month: 'short' }), item.startTime,
      item.kind === 'cleaning' ? '' : item.title, item.supplierName ? t('planner.supplier', { name: item.supplierName }) : '',
    ].filter(Boolean).join(' · ')).join(', ');
    const covered = bars.some(({ span, lane }) => lane === 0 && index > span.index - (span.clippedStart ? 1 : 0) && index < span.index + span.length);
    return (
      <button key={day} type="button" className="planner-activity" data-testid="calendar-activity-marker" data-covered={covered || undefined}
        style={{ left: `${((index + 0.5) / days.length) * 100}%` }} aria-label={label} title={label}
        onClick={() => { if (items.length === 1) agenda.show(items[0]); else agenda.showDay(day, propertyId); }}>
        {kinds.map(kind => { const Icon = icons[kind]; return <Icon key={kind} aria-hidden="true" />; })}
      </button>
    );
  });
}

interface Props {
  /** The planner by unit draws the work in its rows and opens it from there, so it has no list below. */
  inRows?: boolean;
  children: ReactNode;
  query: { from: string; to: string; propertyId?: string };
  properties: readonly { id: string; timezone?: string | null }[];
  focusId?: string;
}

export function CalendarActivities({ children, query, properties, focusId, inRows = false }: Props) {
  const { t, i18n } = useTranslation();
  const { activities, isError, refetch, isLoading } = useCalendarActivities({
    from: query.from,
    to: query.to,
    propertyIds: query.propertyId ? [query.propertyId] : undefined,
    properties,
  });
  const [selected, setSelected] = useState('');
  const [detailId, setDetailId] = useState('');
  const [dayOf, setDayOf] = useState<{ day: string; propertyId: string } | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const byDay = new Map<string, CalendarActivity[]>();
  const ids = new Set<string>();
  const visible = new Set(properties.map(property => property.id));
  for (const item of activities) {
    if (item.date < query.from || item.date > query.to || !visible.has(item.propertyId) ||
        (query.propertyId && query.propertyId !== item.propertyId) || ids.has(item.id)) continue;
    ids.add(item.id);
    const list = byDay.get(item.date) ?? [];
    list.push(item);
    byDay.set(item.date, list);
  }
  const dates = [...byDay.keys()].sort();
  const today = todayInRome();
  const day = byDay.has(selected) ? selected : dates.find(date => date >= today) ?? dates[0] ?? '';
  const index = dates.indexOf(day);
  const detail = activities.find(item => item.id === detailId && ids.has(item.id));
  const daily = (byDay.get(day) ?? []).sort((a, b) => (a.startTime ?? '99').localeCompare(b.startTime ?? '99'));
  const label = (date: string) => formatStayDate(date, i18n.language, { weekday: 'long', day: 'numeric', month: 'long' });
  const select = (date: string) => {
    setSelected(date);
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView?.({ block: 'center' });
  };
  const show = (item: CalendarActivity) => {
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setSelected(item.date);
    setDetailId(item.id);
  };
  const showDay = (date: string, propertyId: string) => {
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setDayOf({ day: date, propertyId });
  };
  const ofDay = dayOf ? (byDay.get(dayOf.day) ?? []).filter(item => item.propertyId === dayOf.propertyId) : [];
  // A deep link still uses the native service chip to anchor its drawer.
  const represented = new Set(ids);
  if (focusId) represented.delete(focusId);
  return (
    <CalendarActivityContext.Provider value={{ byDay, ids: represented, day, select, show, showDay }}>
      {children}
      {isError && <div role="status" className="flex flex-wrap items-center gap-3 text-sm">
        {t('calendarAgenda.failed')}
        <button type="button" className="min-h-11 font-semibold underline" onClick={() => refetch()}>{t('calendarAgenda.retry')}</button>
      </div>}
      {day && !inRows && (
        <section aria-busy={isLoading} data-testid="calendar-agenda" className="calendar-agenda">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            {[...new Set(activities.filter(a => ids.has(a.id)).map(a => a.kind))].map(kind => (
              <span key={kind} className="inline-flex items-center gap-1.5"><ActivityIcon kind={kind} />{t(`calendarAgenda.${kind}`)}</span>
            ))}
          </div>
          <div className="flex items-center justify-between gap-2 py-1">
            <h2 ref={heading} tabIndex={-1} aria-live="polite" className="text-lg first-letter:uppercase">
              {label(day)} <span className="font-sans text-xs font-normal text-muted-foreground"> · {t('calendarAgenda.count', {count: daily.length})}</span>
            </h2>
            {dates.length > 1 && <div className="flex shrink-0">
              {([-1, 1] as const).map(delta => {
                const Icon = delta < 0 ? ChevronLeft : ChevronRight;
                const target = dates[index + delta];
                return <button key={delta} type="button" disabled={!target} aria-label={t(delta < 0 ? 'calendarAgenda.previous' : 'calendarAgenda.next')}
                  className="grid size-11 place-items-center disabled:opacity-30" onClick={() => setSelected(target)}><Icon className="size-4" aria-hidden="true" /></button>;
              })}
            </div>}
          </div>
          <ul className="divide-y border-y bg-card">
            {daily.map(item => (
              <li key={item.id}>
                <button type="button" className="calendar-agenda-row" onClick={() => show(item)}>
                  <span className="font-semibold tabular-nums">{item.startTime ?? t('calendarAgenda.untimed')}</span>
                  <ActivityIcon kind={item.kind} />
                  <span className="min-w-0 break-words"><strong className="font-semibold">{item.title}</strong>
                    <span className="block text-xs text-muted-foreground">{[item.propertyName, item.supplierName].filter(Boolean).join(' · ')}</span>
                  </span>
                  <span className="text-xs">{item.status}</span>
                  <ChevronRight className="size-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <Dialog open={ofDay.length > 0} onOpenChange={open => { if (!open) setDayOf(null); }}>
        {dayOf && ofDay.length > 0 && <DialogContent className="sm:max-w-md" onCloseAutoFocus={event => { event.preventDefault(); opener.current?.focus(); }}>
          <DialogHeader>
            <DialogTitle>{ofDay[0].propertyName}</DialogTitle>
            <DialogDescription>{label(dayOf.day)} · {t('calendarAgenda.count', { count: ofDay.length })}</DialogDescription>
          </DialogHeader>
          <ul className="divide-y border-y">
            {ofDay.map(item => (
              <li key={item.id} className="flex items-center gap-3 py-2 text-sm">
                <ActivityIcon kind={item.kind} />
                <span className="min-w-0 flex-1 break-words"><strong className="font-semibold">{item.title}</strong>
                  <span className="block text-xs text-muted-foreground">{[item.startTime ?? t('calendarAgenda.untimed'), item.supplierName, item.status].filter(Boolean).join(' · ')}</span>
                </span>
                {item.href && <Link className="inline-flex min-h-11 items-center font-semibold text-primary-text" to={item.href} onClick={() => setDayOf(null)}>{t('calendarAgenda.open')}</Link>}
              </li>
            ))}
          </ul>
        </DialogContent>}
      </Dialog>
      <Dialog open={Boolean(detail)} onOpenChange={open => { if (!open) setDetailId(''); }}>
        {detail && <DialogContent className="sm:max-w-md" onCloseAutoFocus={event => {
          event.preventDefault();
          (opener.current?.isConnected ? opener.current : heading.current)?.focus();
        }}>
          <DialogHeader>
            <span className="flex items-center gap-2 text-sm"><ActivityIcon kind={detail.kind} />{t(`calendarAgenda.${detail.kind}`)}</span>
            <DialogTitle>{detail.title}</DialogTitle>
            <DialogDescription>{[detail.propertyName, label(detail.date), [detail.startTime, detail.endTime].filter(Boolean).join(' – ')].filter(Boolean).join(' · ')}</DialogDescription>
          </DialogHeader>
          <p className="break-words text-sm">{[detail.supplierName, detail.status].filter(Boolean).join(' · ')}</p>
          {detail.href && <Link className="inline-flex min-h-11 items-center gap-1 font-medium text-primary" to={detail.href} onClick={() => setDetailId('')}>
            {t('calendarAgenda.open')}<ChevronRight className="size-4" aria-hidden="true" />
          </Link>}
        </DialogContent>}
      </Dialog>
    </CalendarActivityContext.Provider>
  );
}

export function CalendarActivityLayer({ enabled, query, children, ...props }: Omit<Props, 'query'> & {
  enabled: boolean;
  query?: Props['query'];
}) {
  if (!enabled || !query) return <>{children}</>;
  return <CalendarActivities {...props} query={query}>{children}</CalendarActivities>;
}
