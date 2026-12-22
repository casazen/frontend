import type { TFunction } from 'i18next';
import { clockOf } from '@/features/bookings/lib/clock-of';
import { formatMoney } from '@/lib/money-format';
import { addDays, formatStayDate, romeDateOf } from '@/lib/stay-dates';
import type { DashboardToday, DashboardTodayService, DashboardTodayStay } from '@/types/dashboard.types';
import type { HostCalendarItem, HostCalendarProperty, HostCalendarResponse } from '@/types/host-calendar.types';
import type { StayTask, StayTaskType } from '@/types/stay-journey.types';
import type { HomeRow, RowAction } from './home-model';

export type WorkGroup = 'now' | 'today' | 'later' | 'undated';
export const WORK_GROUPS: readonly WorkGroup[] = ['now', 'today', 'later', 'undated'];

type CalendarBooking = Extract<HostCalendarItem, { type: 'Booking' }>;

export interface WorkStay {
  bookingId: string;
  propertyId: string;
  bookingCode?: string;
  guestName?: string;
  numberOfGuests?: number;
  checkIn: string;
  checkOut: string;
  status?: string;
  channel?: CalendarBooking['channel'];
  paymentState?: CalendarBooking['paymentState'];
  arrivalTime?: string;
  today?: DashboardTodayStay;
}

export interface WorkItem {
  row: HomeRow;
  group: WorkGroup;
  index: number;
  propertyId: string | null;
  bookingId: string | null;
  stay?: WorkStay;
}

// Each line says a fact of the action, never a guess: an action without one shows only its deadline.
const REASONS = new Set([
  'IdentityVerification', 'CompleteGuestCheckIn', 'SendAlloggiati', 'ResolveAlloggiatiFailure', 'RespondToRequest', 'ReviewFailedPayment',
  'CheckOut', 'RespondToServiceRequest', 'ConfirmFinalAmount', 'PayServiceRequest', 'ResolveCalendarConflict', 'CollectBalance',
]);

export function workReason(row: Pick<HomeRow, 'taskType' | 'note'>, t: TFunction): string {
  const reason = row.taskType && REASONS.has(row.taskType) ? t(`dashboard.work.reason.${row.taskType}`) : '';
  return [reason, row.note?.text].filter(Boolean).join(' ');
}

function fromToday(stay: DashboardTodayStay): WorkStay {
  return {
    bookingId: stay.bookingId, propertyId: stay.propertyId, bookingCode: stay.bookingCode, guestName: stay.guestName,
    numberOfGuests: stay.numberOfGuests, checkIn: stay.checkInDate.slice(0, 10), checkOut: stay.checkOutDate.slice(0, 10), status: stay.status, today: stay,
  };
}

function fromCalendar(item: CalendarBooking): WorkStay {
  return {
    bookingId: item.id, propertyId: item.propertyId, bookingCode: item.bookingCode, guestName: item.guestName, numberOfGuests: item.numberOfGuests,
    checkIn: item.from, checkOut: item.to, status: item.status, channel: item.channel, paymentState: item.paymentState,
    arrivalTime: clockOf(item.expectedArrivalTime) || undefined,
  };
}

const isBooking = (item: HostCalendarItem): item is CalendarBooking => item.type === 'Booking';

export function stayOf(bookingId: string | null | undefined, today: DashboardToday, calendar?: HostCalendarResponse): WorkStay | undefined {
  if (!bookingId) return undefined;
  const listed = [...today.arrivals.items, ...today.departures.items].find((stay) => stay.bookingId === bookingId);
  const booked = calendar?.items.find((item): item is CalendarBooking => isBooking(item) && item.id === bookingId);
  if (listed && booked) {
    const calendarStay = fromCalendar(booked);
    return { ...calendarStay, ...fromToday(listed), channel: booked.channel, paymentState: booked.paymentState, arrivalTime: calendarStay.arrivalTime };
  }
  if (listed) return fromToday(listed);
  return booked ? fromCalendar(booked) : undefined;
}

export function nextArrivalOf(propertyId: string, after: string, excludeId: string | null, calendar?: HostCalendarResponse): WorkStay | undefined {
  const next = calendar?.items
    .filter((item): item is CalendarBooking => isBooking(item) && item.propertyId === propertyId && item.id !== excludeId && item.from >= after)
    .sort((a, b) => a.from.localeCompare(b.from))[0];
  return next ? fromCalendar(next) : undefined;
}

export function cleaningOf(stay: WorkStay | undefined, today: DashboardToday): DashboardTodayService | undefined {
  const id = stay?.today?.cleaning?.serviceRequestId;
  return id ? today.services.items.find((service) => service.id === id) : undefined;
}

function dayOf(row: HomeRow): string {
  return romeDateOf(row.dueAt) || row.day || row.checkInArrival || '';
}

export function groupOf(row: HomeRow, stay: WorkStay | undefined, today: string, now: Date): WorkGroup {
  const day = dayOf(row);
  const overdue = row.note?.overdue === true || (row.dueAt ? Date.parse(row.dueAt) < now.getTime() : false);
  const arrival = stay?.checkIn ?? row.checkInArrival ?? row.day;
  const blocking = row.identityPending === true || row.arrivalBlocked === true;
  if (overdue || (blocking && (!arrival || arrival <= today))) return 'now';
  if (!day) return 'undated';
  if (day <= today) return 'today';
  return 'later';
}

function dueTime(row: HomeRow): number {
  if (row.dueAt) return Date.parse(row.dueAt);
  const day = row.day || row.checkInArrival;
  return day ? Date.parse(`${day}T00:00:00Z`) : Number.POSITIVE_INFINITY;
}

export function buildWorkItems(rows: readonly HomeRow[], today: DashboardToday, calendar: HostCalendarResponse | undefined, now = new Date()): WorkItem[] {
  return rows
    .map((row, index): WorkItem => {
      const stay = stayOf(row.bookingId, today, calendar);
      return {
        row, index, stay, group: groupOf(row, stay, today.today, now),
        bookingId: row.bookingId ?? null,
        propertyId: stay?.propertyId ?? row.property?.id ?? null,
      };
    })
    .filter(({ row, stay }) => {
      if (row.done) return false;
      const checkIn = stay?.today?.checkIn;
      const complete = checkIn?.state === 'Completed' && checkIn.dataComplete;
      const collectData = row.taskType === 'CompleteGuestCheckIn' || row.stayTask === 'checkin';
      return !complete || !collectData || row.identityPending === true || row.arrivalBlocked === true;
    })
    .sort((a, b) => WORK_GROUPS.indexOf(a.group) - WORK_GROUPS.indexOf(b.group)
      || dueTime(a.row) - dueTime(b.row)
      || (a.row.priority ?? Number.MAX_SAFE_INTEGER) - (b.row.priority ?? Number.MAX_SAFE_INTEGER)
      || a.index - b.index);
}

export function groupWork(items: readonly WorkItem[]): { group: WorkGroup; items: WorkItem[] }[] {
  return WORK_GROUPS.map((group) => ({ group, items: items.filter((item) => item.group === group) })).filter((entry) => entry.items.length > 0);
}

export function stayMoment(stay: WorkStay, today: string, t: TFunction, locale: string): string {
  const date = (day: string) => day === today ? t('dashboard.work.day.today')
    : day === addDays(today, 1) ? t('dashboard.work.day.tomorrow')
      : formatStayDate(day, locale, { weekday: 'short', day: 'numeric' });
  if (stay.checkIn >= today) {
    return stay.arrivalTime
      ? t('dashboard.work.arrivesAt', { when: date(stay.checkIn), time: stay.arrivalTime })
      : t('dashboard.work.arrives', { when: date(stay.checkIn) });
  }
  return t('dashboard.work.leaves', { when: date(stay.checkOut) });
}

export function propertyLabel(propertyId: string | null, properties: readonly HostCalendarProperty[] | undefined, fallback?: string): string {
  const property = properties?.find((candidate) => candidate.id === propertyId);
  if (!property) return fallback ?? '';
  return [property.shortCode, property.name].filter(Boolean).join(' ');
}

export function workSubject(item: WorkItem, today: string, calendar: HostCalendarResponse | undefined, t: TFunction, locale: string): string {
  const { stay, row } = item;
  return [
    propertyLabel(item.propertyId, calendar?.properties, row.property?.name),
    stay?.guestName ?? row.subject,
    stay?.bookingCode,
    stay ? stayMoment(stay, today, t, locale) : row.sub,
  ].filter((part, index, parts) => part && parts.indexOf(part) === index).join(' · ');
}

export function plannerHrefOf(day: string, bookingId?: string | null, propertyId?: string | null): string {
  const params = new URLSearchParams({ view: 'timeline', from: day });
  if (bookingId) params.set('focus', bookingId);
  else if (propertyId) params.set('propertyId', propertyId);
  return `/app/short-rent/bookings/calendar?${params}`;
}

const bookingPath = (bookingId: string) => `/app/short-rent/bookings/${bookingId}`;
const inScope = (propertyId: string) => (item: { propertyId: string | null }) => !propertyId || item.propertyId === propertyId;

/**
 * The tasks of the stays, with the action the old «Da fare oggi» card gave them: the task panel, or the assignment of the cleaning, on the
 * spot when `assignCleaning` is on and else on the interventions page.
 */
export function stayTaskRows(tasks: readonly StayTask[], propertyId: string, t: TFunction, assignCleaning = false): HomeRow[] {
  return tasks.filter(inScope(propertyId)).map((task): HomeRow => ({
    id: `stay-${task.id}`,
    title: t(`stayJourney.taskType.${task.type}`),
    subject: task.guestName,
    property: { id: task.propertyId, name: [task.propertyShortCode, task.propertyName].filter(Boolean).join(' ') },
    to: bookingPath(task.bookingId),
    bookingId: task.bookingId,
    dueAt: task.dueAt,
    day: task.arrival.slice(0, 10),
    stayTask: task.type,
    ...(task.arrivalBlocked ? { arrivalBlocked: true } : {}),
    ...(task.text ? { note: { text: task.text, tone: task.arrivalBlocked ? 'danger' as const : 'warning' as const } } : {}),
    action: task.type === 'cleaning'
      ? cleaningAction(task.bookingId, assignCleaning, t)
      : { kind: 'task', label: t(`stayJourney.taskAction.${task.type}`), type: task.type, bookingId: task.bookingId },
  }));
}

export function cleaningAssignPath(bookingId: string): string {
  return `/app/short-rent/interventions?bookingId=${encodeURIComponent(bookingId)}`;
}

function cleaningAction(bookingId: string, onTheSpot: boolean, t: TFunction): RowAction {
  const label = t('stayJourney.taskAction.cleaning');
  const to = cleaningAssignPath(bookingId);
  return onTheSpot ? { kind: 'cleaning', label, to, bookingId } : { kind: 'link', label, to };
}

/** The balance still to collect on a stay that arrives or leaves today. */
export function balanceRows(
  today: DashboardToday,
  options: { propertyId: string; canRecord: boolean },
  t: TFunction,
  locale: string,
): HomeRow[] {
  const departing = new Set(today.departures.items.map((stay) => stay.bookingId));
  const seen = new Set<string>();
  return [...today.departures.items, ...today.arrivals.items].filter(inScope(options.propertyId)).flatMap((stay): HomeRow[] => {
    const payment = stay.payment;
    if (!payment || payment.toCollect <= 0 || stay.status === 'CheckedOut' || seen.has(stay.bookingId)) return [];
    seen.add(stay.bookingId);
    const to = `${bookingPath(stay.bookingId)}?tab=payment`;
    return [{
      id: `balance-${stay.bookingId}`,
      title: t('dashboard.work.balance'),
      subject: stay.guestName,
      property: { id: stay.propertyId, name: stay.propertyName },
      to,
      bookingId: stay.bookingId,
      taskType: 'CollectBalance',
      day: (departing.has(stay.bookingId) ? stay.checkOutDate : stay.checkInDate).slice(0, 10),
      note: {
        text: t('dashboard.work.toCollect', { amount: formatMoney(payment.toCollect, payment.currency, locale, t) }),
        tone: payment.overdue ? 'danger' : 'warning',
        ...(payment.overdue ? { overdue: true } : {}),
      },
      ...(options.canRecord ? { action: { kind: 'link' as const, label: t('dashboard.today.action.recordPayment'), to } } : {}),
    }];
  });
}

// The stay tasks say the same thing as these server to-dos, with the panel that does them: the stay task wins.
const SAME_AS_STAY: Readonly<Record<string, StayTaskType>> = {
  IdentityVerification: 'identity',
  CompleteGuestCheckIn: 'checkin',
  SendAlloggiati: 'alloggiati',
};

/** Everything the old cards listed, once: the server to-dos, the stay tasks and the balances to collect. */
export function workRows(
  todo: readonly HomeRow[],
  stayTasks: readonly HomeRow[],
  balances: readonly HomeRow[],
): HomeRow[] {
  const tasks = new Set(stayTasks.map((row) => `${row.stayTask}:${row.bookingId}`));
  const paying = new Set(stayTasks.filter((row) => row.stayTask === 'payment').map((row) => row.bookingId));
  const kept = todo.filter((row) => !(row.taskType && SAME_AS_STAY[row.taskType] && tasks.has(`${SAME_AS_STAY[row.taskType]}:${row.bookingId}`)));
  return [...kept, ...stayTasks, ...balances.filter((row) => !paying.has(row.bookingId))];
}

const CHECK_IN_TODO = new Set(['CompleteGuestCheckIn', 'IdentityVerification']);

export function isCheckInWork(item: Pick<WorkItem, 'row'>): boolean {
  return CHECK_IN_TODO.has(item.row.taskType ?? '') || item.row.stayTask === 'checkin' || item.row.stayTask === 'identity';
}
