import { withGuide } from '@/features/guided-path/guides';
import type { TFunction } from 'i18next';
import { clockOf } from '@/features/bookings/lib/clock-of';
import { canRecordPayment } from '@/features/payments/lib/record-payment';
import { requestInterventionPath } from '@/features/service-requests/interventions/paths';
import { channelLabel } from '@/features/bookings/lib/host-timeline';
import { formatMoney } from '@/lib/money-format';
import { addDays, formatStayDate, romeDateOf } from '@/lib/stay-dates';
import type { Booking } from '@/types';
import type { DashboardToday, DashboardTodayService, DashboardTodayStay } from '@/types/dashboard.types';
import type { HostCalendarItem, HostCalendarProperty, HostCalendarResponse } from '@/types/host-calendar.types';
import type { StayTask, StayTaskType } from '@/types/stay-journey.types';
import { urgencyOf, type HomeRow, type RowAction } from './home-model';

export type WorkGroup = 'now' | 'today' | 'later' | 'undated';
const WORK_GROUPS: readonly WorkGroup[] = ['now', 'today', 'later', 'undated'];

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

const sentence = (text: string) => (/[.!?»…]$/.test(text) ? text : `${text}.`);

/** Why the work is there, for its line: what is known of it (what is missing, what the guest wrote) and the fact behind the action. */
export function workWhy(row: Pick<HomeRow, 'taskType' | 'reason' | 'detail'>, t: TFunction): string {
  const reason = row.reason ?? (row.taskType && REASONS.has(row.taskType) ? t(`dashboard.work.reason.${row.taskType}`) : '');
  return [row.detail, reason].filter((part): part is string => Boolean(part)).map(sentence).join(' ');
}

export function workReason(row: Pick<HomeRow, 'taskType' | 'note' | 'reason' | 'detail'>, t: TFunction): string {
  return [workWhy(row, t), row.note?.text].filter(Boolean).join(' ');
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

function fromBooking(booking: Booking): WorkStay {
  return {
    bookingId: booking.id, propertyId: booking.propertyId, bookingCode: booking.bookingCode,
    guestName: [booking.guest?.firstName, booking.guest?.lastName].filter(Boolean).join(' ') || undefined,
    numberOfGuests: booking.numberOfGuests, checkIn: booking.checkInDate.slice(0, 10), checkOut: booking.checkOutDate.slice(0, 10), status: booking.status,
    arrivalTime: clockOf(booking.expectedArrivalTime ?? undefined) || undefined,
  };
}

/** The stays the work is about, from the lists of today, the calendar of the week and, for the others, the bookings read one by one. */
export function stayOf(
  bookingId: string | null | undefined, today: DashboardToday, calendar?: HostCalendarResponse, bookings?: ReadonlyMap<string, Booking>,
): WorkStay | undefined {
  if (!bookingId) return undefined;
  const listed = [...today.arrivals.items, ...today.departures.items].find((stay) => stay.bookingId === bookingId);
  const booked = calendar?.items.find((item): item is CalendarBooking => isBooking(item) && item.id === bookingId);
  if (listed && booked) {
    const calendarStay = fromCalendar(booked);
    return { ...calendarStay, ...fromToday(listed), channel: booked.channel, paymentState: booked.paymentState, arrivalTime: calendarStay.arrivalTime };
  }
  if (listed) return fromToday(listed);
  if (booked) return fromCalendar(booked);
  const read = bookings?.get(bookingId);
  return read ? fromBooking(read) : undefined;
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
  if (row.dueToday) return 'today';
  if (!day) return 'undated';
  if (day <= today) return 'today';
  return 'later';
}

function dueTime(row: HomeRow): number {
  if (row.dueAt) return Date.parse(row.dueAt);
  const day = row.day || row.checkInArrival;
  return day ? Date.parse(`${day}T00:00:00Z`) : Number.POSITIVE_INFINITY;
}

export function buildWorkItems(
  rows: readonly HomeRow[], today: DashboardToday, calendar: HostCalendarResponse | undefined, now = new Date(), bookings?: ReadonlyMap<string, Booking>,
): WorkItem[] {
  return rows
    .map((row, index): WorkItem => {
      const stay = stayOf(row.bookingId, today, calendar, bookings);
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

/** What the Cruscotto shows first: overdue or blocking, due today, or a guest who waits for an answer. */
export function isDueToday(item: Pick<WorkItem, 'group'>): boolean {
  return item.group === 'now' || item.group === 'today';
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

/** «18–21 dic»: the days of the stay, short. */
export function stayDates(stay: Pick<WorkStay, 'checkIn' | 'checkOut'>, locale: string): string {
  const days = [stay.checkIn, stay.checkOut].map((day) => new Date(`${day}T12:00:00Z`));
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' }).formatRange(days[0], days[1]);
}

/** What to do and for whom: the to-do of an identity brings only the generic name of its work. */
export function workTitle(item: Pick<WorkItem, 'row' | 'stay'>, t: TFunction): string {
  const guest = item.stay?.guestName ?? item.row.subject;
  return item.row.taskType === 'IdentityVerification' && guest ? t('dashboard.work.task.identity', { name: guest }) : item.row.title;
}

/** Where the work is, for whom and when, in one line. */
export function workSubject(item: WorkItem, today: string, calendar: HostCalendarResponse | undefined, t: TFunction, locale: string): string {
  const { stay, row } = item;
  const guest = stay?.guestName ?? row.subject;
  return [
    propertyLabel(item.propertyId, calendar?.properties, row.property?.name),
    guest && !workTitle(item, t).includes(guest) ? guest : '',
    ...(stay
      ? [
          stay.numberOfGuests ? t('dashboard.today.guests', { count: stay.numberOfGuests }) : '',
          [stay.bookingCode, channelLabel(stay.channel, t)].filter(Boolean).join(', '),
          stayDates(stay, locale),
          stayMoment(stay, today, t, locale),
        ]
      : [row.detail ? '' : row.sub]),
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

interface CleaningOptions {
  /** `DashboardCleaningAssign`: the supplier is chosen on the line. */
  assignCleaning?: boolean;
  /** `servicerequest.write`: without it the interventions of the stay can only be read. */
  canRequest?: boolean;
}

/**
 * The tasks of the stays, each with the place where it is done: the task panel, the planner for two stays on the same nights, and the assignment
 * of the cleaning, on the spot when `assignCleaning` is on and else in the request of an intervention, filled in with the stay.
 */
export function stayTaskRows(tasks: readonly StayTask[], propertyId: string, t: TFunction, locale: string, options: CleaningOptions = {}, now?: Date): HomeRow[] {
  return tasks.filter(inScope(propertyId)).map((task): HomeRow => ({
    id: `stay-${task.id}`,
    title: t(`dashboard.work.task.${task.type}`, { name: task.guestName }),
    subject: task.guestName,
    property: { id: task.propertyId, name: [task.propertyShortCode, task.propertyName].filter(Boolean).join(' ') },
    to: bookingPath(task.bookingId),
    bookingId: task.bookingId,
    dueAt: task.dueAt,
    day: task.arrival.slice(0, 10),
    stayTask: task.type,
    source: { stayTask: task },
    ...(task.arrivalBlocked ? { arrivalBlocked: true } : {}),
    ...(task.text ? { reason: task.text } : {}),
    ...(task.dueAt ? { note: urgencyOf(task.dueAt, { t, locale }, now) } : {}),
    action: task.type === 'cleaning'
      ? cleaningAction(task, options, t)
      : task.type === 'conflict'
        ? { kind: 'link', label: t('stayJourney.taskAction.conflict'), to: withGuide(plannerHrefOf(task.arrival.slice(0, 10), task.bookingId), 'overlap') }
      : { kind: 'task', label: t(`stayJourney.taskAction.${task.type}`), type: task.type, bookingId: task.bookingId },
  }));
}

export function cleaningAssignPath(bookingId: string): string {
  return `/app/short-rent/interventions?bookingId=${encodeURIComponent(bookingId)}`;
}

function cleaningAction({ bookingId, propertyId }: Pick<StayTask, 'bookingId' | 'propertyId'>, { assignCleaning, canRequest }: CleaningOptions, t: TFunction): RowAction {
  if (!canRequest) return { kind: 'link', label: t('dashboard.todo.open'), to: cleaningAssignPath(bookingId) };
  const label = t('stayJourney.taskAction.cleaning');
  return assignCleaning
    ? { kind: 'cleaning', label, to: withGuide(cleaningAssignPath(bookingId), 'cleaningAssign'), bookingId }
    : { kind: 'link', label, to: withGuide(requestInterventionPath(propertyId, { bookingId, type: 'cleaning' }), 'cleaningAssign') };
}

/** The balance still to collect on a stay that arrives or leaves today. */
export function balanceRows(
  today: DashboardToday,
  options: { propertyId: string; canRecord: boolean; calendar?: HostCalendarResponse },
  t: TFunction,
  locale: string,
): HomeRow[] {
  const departing = new Set(today.departures.items.map((stay) => stay.bookingId));
  const seen = new Set<string>();
  return [...today.departures.items, ...today.arrivals.items].filter(inScope(options.propertyId)).flatMap((stay): HomeRow[] => {
    const payment = stay.payment;
    if (!payment || payment.toCollect <= 0 || stay.status === 'CheckedOut' || seen.has(stay.bookingId)) return [];
    seen.add(stay.bookingId);
    // A portal collects by itself: its stay has no payment to record, only the balance to look at.
    const booked = options.calendar?.items.find((item): item is CalendarBooking => item.type === 'Booking' && item.id === stay.bookingId);
    const source = booked?.channel as Booking['source'] | undefined;
    const records = options.canRecord && canRecordPayment({ status: stay.status as Booking['status'], source: source ?? 'Manual' });
    const to = withGuide(`${bookingPath(stay.bookingId)}?tab=payment${records ? '&record=1' : ''}`, records ? 'balance' : undefined);
    const leaves = departing.has(stay.bookingId);
    return [{
      id: `balance-${stay.bookingId}`,
      title: t('dashboard.work.balance', { amount: formatMoney(payment.toCollect, payment.currency, locale, t), name: stay.guestName }),
      subject: stay.guestName,
      property: { id: stay.propertyId, name: stay.propertyName },
      to,
      bookingId: stay.bookingId,
      taskType: 'CollectBalance',
      day: (leaves ? stay.checkOutDate : stay.checkInDate).slice(0, 10),
      note: {
        text: payment.overdue ? t('dashboard.todo.urgency.overdue') : leaves ? t('dashboard.work.balanceDue.departure') : t('dashboard.work.balanceDue.arrival'),
        tone: payment.overdue ? 'danger' : 'warning',
        ...(payment.overdue ? { overdue: true } : {}),
      },
      ...(options.canRecord ? { action: { kind: 'link' as const, label: t(records ? 'dashboard.today.action.recordPayment' : 'dashboard.todo.open'), to } } : {}),
    }];
  });
}

// The stay tasks say the same thing as these server to-dos, with the panel that does them: the stay task wins.
const SAME_AS_STAY: Readonly<Record<string, StayTaskType>> = {
  IdentityVerification: 'identity',
  CompleteGuestCheckIn: 'checkin',
  SendAlloggiati: 'alloggiati',
  ResolveCalendarConflict: 'conflict',
};

/** Everything the old cards listed, once: the server to-dos, the stay tasks and the balances to collect. */
export function workRows(
  todo: readonly HomeRow[],
  stayTasks: readonly HomeRow[],
  balances: readonly HomeRow[],
): HomeRow[] {
  const tasks = new Set(stayTasks.map((row) => `${row.stayTask}:${row.bookingId}`));
  const paying = new Set(stayTasks.filter((row) => row.stayTask === 'payment').map((row) => row.bookingId));
  const kept = todo.filter((row) => !(row.taskType && SAME_AS_STAY[row.taskType] && tasks.has(`${SAME_AS_STAY[row.taskType]}:${row.bookingId ?? row.conflictBookingId}`)));
  return [...kept, ...stayTasks, ...balances.filter((row) => !paying.has(row.bookingId))];
}
