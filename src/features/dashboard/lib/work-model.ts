import type { TFunction } from 'i18next';
import { addDays, formatStayDate, romeDateOf } from '@/lib/stay-dates';
import type { DashboardToday, DashboardTodayService, DashboardTodayStay } from '@/types/dashboard.types';
import type { HostCalendarItem, HostCalendarProperty, HostCalendarResponse } from '@/types/host-calendar.types';
import type { HomeRow } from './home-model';

export type WorkGroup = 'now' | 'today' | 'later';
export const WORK_GROUPS: readonly WorkGroup[] = ['now', 'today', 'later'];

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
  'CheckOut', 'RespondToServiceRequest', 'ConfirmFinalAmount', 'PayServiceRequest', 'ResolveCalendarConflict',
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
  };
}

const isBooking = (item: HostCalendarItem): item is CalendarBooking => item.type === 'Booking';

export function stayOf(bookingId: string | null | undefined, today: DashboardToday, calendar?: HostCalendarResponse): WorkStay | undefined {
  if (!bookingId) return undefined;
  const listed = [...today.arrivals.items, ...today.departures.items].find((stay) => stay.bookingId === bookingId);
  const booked = calendar?.items.find((item): item is CalendarBooking => isBooking(item) && item.id === bookingId);
  if (listed && booked) return { ...fromCalendar(booked), ...fromToday(listed), channel: booked.channel, paymentState: booked.paymentState };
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
  return romeDateOf(row.dueAt) || row.checkInArrival || '';
}

/**
 * Adesso: overdue, or a stay that arrives or leaves today and waits for it. Oggi: due today (or with no date: a guest who wrote, a
 * calendar to fix). Prossimi giorni: the rest. Inside a group the nearest deadline first, then the server's priority, then its order.
 */
export function groupOf(row: HomeRow, stay: WorkStay | undefined, today: string, now: Date): WorkGroup {
  const day = dayOf(row);
  const overdue = row.note?.overdue === true || (row.dueAt ? Date.parse(row.dueAt) < now.getTime() : false);
  const touchesToday = stay !== undefined && (stay.checkIn === today || stay.checkOut === today);
  if (overdue || (touchesToday && (!day || day <= today)) || (row.identityPending && (!day || day <= today))) return 'now';
  if (!day || day <= today) return 'today';
  return 'later';
}

function dueTime(row: HomeRow): number {
  if (row.dueAt) return Date.parse(row.dueAt);
  return row.checkInArrival ? Date.parse(`${row.checkInArrival}T00:00:00Z`) : Number.POSITIVE_INFINITY;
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
  if (stay.checkIn >= today) return t('dashboard.work.arrives', { when: date(stay.checkIn) });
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
