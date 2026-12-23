import { useContext, useMemo, type KeyboardEvent, type MouseEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CalendarDays, Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useDetailDrawer } from '@/components/shared/detail-drawer/use-detail-drawer';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { propertyTabPath } from '@/features/properties/properties-paths';
import { addDays, formatStayDate, startOfWeek, todayInRome } from '@/lib/stay-dates';
import { cn } from '@/lib/utils';
import { useHostCalendar } from '@/queries/use-host-calendar';
import { CalendarLegendList } from '../components/calendar-legend';
import { DayCellContent } from '../components/day-cell-content';
import { BOOKINGS_PATH } from '../lib/booking-list-query';
import { CalendarActivityContext } from '../lib/calendar-activity-context';
import { TIMELINE_KINDS } from '../lib/calendar-kinds';
import { dayLabel, showsPrice, type DayLayerProperty } from '../lib/day-layer';
import { isDaySelected, type DaySelection } from '../lib/day-selection';
import { HOST_CALENDAR_WEEK_STARTS_ON, hostCalendarRange, type HostCalendarView } from '../lib/host-calendar';
import { daysBetween, drawerKindOf, plannerQuery } from '../lib/host-timeline';
import { byClock, plannerEntriesByDay, type PlannerEntry } from './planner-entries';
import './planner.css';

const CHIPS_PER_DAY = 2;
const ROWS_PER_CARD = 3;

type PressDay = (propertyId: string, day: string, shift: boolean, origin?: string) => void;

interface DayPick {
  property: { id: string; name: string };
  layer?: DayLayerProperty;
  selection: DaySelection | null;
  today: string;
  onPressDay: PressDay;
  onClearSelection: () => void;
}

interface PlannerViewsProps {
  view: HostCalendarView;
  date: string;
  phone: boolean;
  property?: { id: string; name: string };
  dayLayer?: DayLayerProperty;
  selection: DaySelection | null;
  onPressDay?: PressDay;
  onClearSelection: () => void;
  onOpenDay: (day: string) => void;
}

/** The month, the week and the day of every unit; the prices and the choice of days belong to one unit, so they come with it. */
export function PlannerViews({ view, date, phone, property, dayLayer, selection, onPressDay, onClearSelection, onOpenDay }: PlannerViewsProps) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const drawer = useDetailDrawer();
  const agenda = useContext(CalendarActivityContext);
  const { startDate, endDate } = hostCalendarRange(view, date);
  const calendar = useHostCalendar(plannerQuery(view, date, 0, property?.id ?? ''));
  const data = calendar.data;
  const today = data?.today ?? todayInRome();
  const entries = useMemo(
    () => (data
      ? plannerEntriesByDay({ calendar: data, from: startDate, to: endDate, today, activities: [...(agenda?.byDay.values() ?? [])].flat(), drawnServices: agenda?.ids ?? new Set(), language: i18n.language }, t)
      : new Map<string, PlannerEntry[]>()),
    [data, startDate, endDate, today, agenda, i18n.language, t],
  );

  if (calendar.isError && !data) {
    return <ErrorState title={t('booking.calendar.loadError')} error={calendar.error} onRetry={() => void calendar.refetch()} />;
  }
  if (!data) {
    return (
      <div role="status" aria-busy="true" className="flex min-h-[28rem] items-center justify-center gap-2 rounded-lg border bg-card text-sm text-foreground/70">
        <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
        {t('booking.calendar.loading')}
      </div>
    );
  }

  const open = (entry: PlannerEntry, opener: HTMLElement) => {
    if (entry.target.type === 'activity') {
      agenda?.show(entry.target.activity);
      return;
    }
    const { item } = entry.target;
    if (!drawer.open(drawerKindOf(item), item.id, { opener }) && item.type === 'Booking') navigate(`${BOOKINGS_PATH}/${item.id}`);
  };
  const pick: DayPick | undefined = property && onPressDay ? { property, layer: dayLayer, selection, today, onPressDay, onClearSelection } : undefined;
  const days = Array.from({ length: daysBetween(startDate, endDate) + 1 }, (_, index) => addDays(startDate, index));
  const empty = entries.size === 0;
  const parts = { days, entries, today, pick, onOpen: open, onOpenDay };

  return (
    <div className="flex flex-col gap-4" data-testid={`planner-${view}`} aria-busy={calendar.isPlaceholderData}>
      {data.propertiesTotal > data.properties.length ? (
        <p className="text-sm text-muted-foreground" data-testid="timeline-cut">{t('booking.calendar.timeline.shown', { shown: data.properties.length, total: data.propertiesTotal })}</p>
      ) : null}
      {view === 'day' ? <DayAgenda {...parts} /> : phone ? <DayCards {...parts} /> : view === 'week' ? <WeekGrid {...parts} /> : <MonthGrid {...parts} />}
      {empty && view !== 'day' ? (
        <div className="rounded-lg border bg-card">
          <EmptyState
            icon={CalendarDays}
            title={t('booking.calendar.timeline.nothing')}
            description={t('booking.calendar.timeline.connect')}
            action={{ label: t('planner.views.connect'), href: property ? propertyTabPath(property.id, 'ical') : '/app/short-rent/properties' }}
          />
        </div>
      ) : null}
      {phone ? null : (
        <section className="planner-card" aria-labelledby="planner-views-legend" data-testid="calendar-legend">
          <h2 id="planner-views-legend">{t('booking.calendar.legend.title')}</h2>
          <div className="flex flex-col gap-3 p-5">
            <CalendarLegendList kinds={TIMELINE_KINDS} plain className="flex" />
            <p className="text-xs text-muted-foreground">
              {t('planner.views.payments', { states: (['Paid', 'Partial', 'None', 'Refunded'] as const).map((state) => t(`planner.payment.${state}`)).join(' · ') })}
            </p>
          </div>
        </section>
      )}
    </div>
  );
}

interface ViewParts {
  days: readonly string[];
  entries: ReadonlyMap<string, PlannerEntry[]>;
  today: string;
  pick?: DayPick;
  onOpen: (entry: PlannerEntry, opener: HTMLElement) => void;
  onOpenDay: (day: string) => void;
}

const nameOf = (entry: PlannerEntry) => [entry.title, entry.code || entry.propertyName].filter(Boolean).join(' · ');

function EntryChip({ entry, onOpen }: { entry: PlannerEntry; onOpen: ViewParts['onOpen'] }) {
  const label = [entry.title, entry.propertyName, entry.time, entry.detail].filter(Boolean).join(', ');
  return (
    <button type="button" className={cn('planner-chip', `host-calendar-event--${entry.kind}`)} aria-label={label} title={label} onClick={(event) => onOpen(entry, event.currentTarget)} data-testid="planner-chip" data-kind={entry.kind}>
      {nameOf(entry)}
    </button>
  );
}

/** The whole cell of the day: a press chooses it, dragging or Shift extends the choice, the arrows move between the days. */
function DayPickButton({ day, days, pick }: { day: string; days: readonly string[]; pick: DayPick }) {
  const { t, i18n } = useTranslation();
  const { property, layer, selection, today, onPressDay, onClearSelection } = pick;
  const info = layer?.days.get(day);
  const tabbable = selection?.propertyId === property.id && days.includes(selection.to) ? selection.to : days.includes(today) ? today : days[0];

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key];
    if (step !== undefined) {
      event.preventDefault();
      const target = addDays(day, step);
      if (!days.includes(target)) return;
      if (event.shiftKey) onPressDay(property.id, target, true, day);
      const cells = event.currentTarget.closest('[data-planner-grid]')?.querySelectorAll<HTMLElement>('[data-day-cell]') ?? [];
      Array.from(cells).find((cell) => cell.dataset.dayCell === target)?.focus();
    } else if (event.key === 'Escape' && selection) {
      event.preventDefault();
      onClearSelection();
    }
  };

  return (
    <button
      type="button"
      className="planner-daypick"
      data-day-cell={day}
      aria-pressed={isDaySelected(selection, property.id, day)}
      aria-label={dayLabel({ date: day, propertyName: property.name, today, language: i18n.language, currency: layer?.currency, info }, t)}
      tabIndex={day === tabbable ? 0 : -1}
      onMouseDown={(event: MouseEvent) => { if (event.button === 0) onPressDay(property.id, day, event.shiftKey); }}
      onMouseEnter={(event: MouseEvent) => { if (event.buttons === 1) onPressDay(property.id, day, true); }}
      onClick={(event) => { if (event.detail === 0) onPressDay(property.id, day, event.shiftKey); }}
      onKeyDown={handleKeyDown}
    />
  );
}

function DayPrice({ day, pick }: { day: string; pick?: DayPick }) {
  const info = pick?.layer?.days.get(day);
  if (!pick?.layer || !showsPrice(info, day, pick.today)) return null;
  return <DayCellContent info={info} currency={pick.layer.currency} zoom={1} />;
}

const selectedIn = (pick: DayPick | undefined, day: string) => (pick && isDaySelected(pick.selection, pick.property.id, day)) || undefined;

function MonthGrid({ days, entries, today, pick, onOpen, onOpenDay }: ViewParts) {
  const { t, i18n } = useTranslation();
  const first = startOfWeek(days[0], HOST_CALENDAR_WEEK_STARTS_ON);
  const last = addDays(startOfWeek(days[days.length - 1], HOST_CALENDAR_WEEK_STARTS_ON), 6);
  const cells = Array.from({ length: daysBetween(first, last) + 1 }, (_, index) => addDays(first, index));
  return (
    <div className="planner-month" data-planner-grid="">
      {cells.slice(0, 7).map((day) => <div key={day} className="planner-month__head" aria-hidden="true">{formatStayDate(day, i18n.language, { weekday: 'short' })}</div>)}
      {cells.map((day) => {
        const outside = !days.includes(day);
        const list = outside ? [] : (entries.get(day) ?? []);
        const hidden = list.length - CHIPS_PER_DAY;
        return (
          <div key={day} className="planner-month__cell" data-outside={outside || undefined} data-today={day === today || undefined} data-selected={selectedIn(pick, day)} data-date={day}>
            {!outside && pick ? <DayPickButton day={day} days={days} pick={pick} /> : null}
            <button type="button" className="planner-month__number" onClick={() => onOpenDay(day)} aria-label={t('planner.views.openDay', { day: formatStayDate(day, i18n.language, { weekday: 'long', day: 'numeric', month: 'long' }) })}>
              {Number(day.slice(8, 10))}
            </button>
            {list.slice(0, CHIPS_PER_DAY).map((entry) => <EntryChip key={entry.key} entry={entry} onOpen={onOpen} />)}
            {hidden > 0 ? <button type="button" className="planner-month__more" onClick={() => onOpenDay(day)}>{t('booking.calendar.toolbar.showMore', { count: hidden })}</button> : null}
            {outside ? null : <DayPrice day={day} pick={pick} />}
          </div>
        );
      })}
    </div>
  );
}

function WeekGrid({ days, entries, today, pick, onOpen, onOpenDay }: ViewParts) {
  const { t, i18n } = useTranslation();
  const times = [...new Set([...entries.values()].flat().flatMap((entry) => (entry.time ? [entry.time] : [])))].sort();
  const rows = [null, ...times];
  return (
    <div className="planner-week" data-planner-grid="">
      <table>
        <thead>
          <tr>
            <td />
            {days.map((day) => (
              <th key={day} scope="col" data-today={day === today || undefined} data-selected={selectedIn(pick, day)}>
                {pick ? <DayPickButton day={day} days={days} pick={pick} /> : null}
                <button type="button" onClick={() => onOpenDay(day)}>{formatStayDate(day, i18n.language, { weekday: 'short', day: '2-digit' })}</button>
                <DayPrice day={day} pick={pick} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((time) => (
            <tr key={time ?? 'all-day'}>
              <th scope="row">{time ?? t('booking.calendar.toolbar.allDay')}</th>
              {days.map((day) => (
                <td key={day}>
                  {(entries.get(day) ?? []).filter((entry) => entry.time === time).map((entry) => (
                    <EntryChip key={entry.key} entry={entry.arrival && time ? { ...entry, title: t('planner.views.arrivalOf', { name: entry.title }) } : entry} onOpen={onOpen} />
                  ))}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function DayAgenda({ days: [day], entries, pick, onOpen }: ViewParts) {
  const { t, i18n } = useTranslation();
  const list = byClock(entries.get(day) ?? []);
  return (
    <section className="planner-card" aria-labelledby="planner-day-title" data-planner-grid="">
      <div className="planner-card__head" data-selected={selectedIn(pick, day)}>
        {pick ? <DayPickButton day={day} days={[day]} pick={pick} /> : null}
        <h2 id="planner-day-title">{t('booking.calendar.toolbar.day')} · {formatStayDate(day, i18n.language, { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' })}</h2>
        <DayPrice day={day} pick={pick} />
      </div>
      {list.length === 0 ? (
        <p className="px-5 py-8 text-center text-sm text-muted-foreground">{t('booking.calendar.timeline.nothing')} <Link className="font-semibold text-(--terra-800) underline" to="/app/short-rent/properties">{t('booking.calendar.timeline.connect')}</Link></p>
      ) : (
        <ul className="px-5 py-2">
          {list.map((entry) => (
            <li key={entry.key}>
              <button type="button" className="planner-agenda-row" onClick={(event) => onOpen(entry, event.currentTarget)} data-testid="planner-agenda-row">
                <span>{entry.time ?? t('booking.calendar.toolbar.allDay')}</span>
                <span className="min-w-0">
                  <strong>{[entry.arrival && entry.time ? t('planner.views.arrivalOf', { name: entry.title }) : entry.title, [entry.code, entry.propertyName].filter(Boolean).join(' ')].filter(Boolean).join(' · ')}</strong>
                  <small>{entry.detail}</small>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** On a phone a grid of names cannot be read: the days follow one another, and with one unit the free ones stay, to be priced or blocked. */
function DayCards({ days, entries, today, pick, onOpen, onOpenDay }: ViewParts) {
  const { t, i18n } = useTranslation();
  const shown = pick ? days : days.filter((day) => entries.has(day));
  return (
    <div className="flex flex-col gap-2.5" data-planner-grid="">
      {shown.map((day) => {
        const list = byClock(entries.get(day) ?? []);
        const arrivals = list.filter((entry) => entry.arrival).length;
        const hidden = list.length - ROWS_PER_CARD;
        const more = hidden > 0 ? t('booking.calendar.toolbar.showMore', { count: hidden }) : '';
        return (
          <section key={day} className="planner-daycard" data-today={day === today || undefined} data-selected={selectedIn(pick, day)} data-date={day}>
            <div className="planner-daycard__head">
              {pick ? <DayPickButton day={day} days={days} pick={pick} /> : null}
              <h2>{formatStayDate(day, i18n.language, { weekday: 'short', day: 'numeric', month: 'short' })}</h2>
              {arrivals > 0 ? <span>{t('planner.views.arrivals', { count: arrivals })}</span> : null}
              {more ? <button type="button" onClick={() => onOpenDay(day)}>{more}</button> : null}
              <DayPrice day={day} pick={pick} />
            </div>
            {list.length > 0 ? (
              <ul>
                {list.slice(0, ROWS_PER_CARD).map((entry) => (
                  <li key={entry.key}>
                    <button type="button" onClick={(event) => onOpen(entry, event.currentTarget)} data-testid="planner-agenda-row">
                      <span aria-hidden="true" className={cn('planner-dot', `host-calendar-event--${entry.kind}`)} />
                      <span className="min-w-0 break-words">
                        {[nameOf(entry), entry.arrival ? (entry.time ? t('planner.views.arrivalAt', { time: entry.time }) : t('planner.views.arrival')) : (entry.time ?? (entry.kind === 'service' ? t('booking.calendar.toolbar.allDay') : entry.detail))].join(' · ')}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}
