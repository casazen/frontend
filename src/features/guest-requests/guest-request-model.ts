import type { TFunction } from 'i18next';
import { Car, Coffee, Gift, LogIn, Sun, type LucideIcon } from 'lucide-react';
import { formatMoney } from '@/lib/money-format';
import type { StatusTone } from '@/lib/status-dictionary';
import { addDays, formatRomeDateTime, formatStayDate, parseStayDate, romeDateOf, romeWallClock, todayInRome } from '@/lib/stay-dates';
import {
  GUEST_EXTRA_REQUEST_TABS,
  type GuestExtraClosedReason,
  type GuestExtraRequest,
  type GuestExtraRequestStatus,
  type GuestExtraRequestTab,
} from '@/types/guest-extra-request.types';

export const GUEST_REQUESTS_PATH = '/app/short-rent/guest-requests';

export type GuestRequestAction = 'approve' | 'decline';

export function guestRequestPath(id: string, action?: GuestRequestAction): string {
  const params = new URLSearchParams({ request: id });
  if (action) params.set('action', action);
  return `${GUEST_REQUESTS_PATH}?${params.toString()}`;
}

export function guestRequestCardId(id: string): string {
  return `guest-request-${id}`;
}

export function tabParam(value: string | null | undefined): GuestExtraRequestTab | null {
  return (GUEST_EXTRA_REQUEST_TABS as readonly string[]).includes(value ?? '') ? (value as GuestExtraRequestTab) : null;
}

export function requestActionParam(value: string | null | undefined): GuestRequestAction | null {
  return value === 'approve' || value === 'decline' ? value : null;
}

const TAB_OF_STATUS: Record<GuestExtraRequestStatus, GuestExtraRequestTab> = {
  Requested: 'todo',
  ReadyToPay: 'pay',
  CapturePending: 'pay',
  Paid: 'done',
  Fulfilled: 'done',
  Declined: 'closed',
  Cancelled: 'closed',
};

export function tabOfRequest(request: Pick<GuestExtraRequest, 'tab' | 'status'>): GuestExtraRequestTab {
  return tabParam(request.tab) ?? TAB_OF_STATUS[request.status] ?? 'todo';
}

export const TAB_TEXTS: Record<GuestExtraRequestTab, { labelKey: string }> = {
  todo: { labelKey: 'guestRequests.tabs.todo' },
  pay: { labelKey: 'guestRequests.tabs.pay' },
  done: { labelKey: 'guestRequests.tabs.done' },
  closed: { labelKey: 'guestRequests.tabs.closed' },
};

const HOUR_MS = 3_600_000;

// Mirrors the rule the server applies at the approval, so the host reads the deadline the guest will get before deciding.
export function approvalDeadline(serviceStartsAt: string | null, now: number): string {
  const window = now + 48 * HOUR_MS;
  const service = serviceStartsAt ? Date.parse(serviceStartsAt) : Number.NaN;
  const beforeService = Number.isNaN(service) ? window : service - 12 * HOUR_MS;
  return new Date(Math.max(now + 2 * HOUR_MS, Math.min(window, beforeService))).toISOString();
}

const DAY: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' };
const DAY_TIME: Intl.DateTimeFormatOptions = { ...DAY, hour: '2-digit', minute: '2-digit' };
const DAY_MONTH: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' };

export function formatRequestDay(instant: string, locale: string): string {
  return formatRomeDateTime(instant, locale, DAY);
}

// A deadline at 00:00 in Rome is the end of the day before for a reader: «ven 18 dic a mezzanotte», not «sab 19 dic, 00:00».
export function formatDeadline(instant: string, locale: string, t: TFunction): string {
  const clock = romeWallClock(instant);
  if (!clock) return '';
  if (clock.hour === 0 && clock.minute === 0) {
    return t('guestRequests.time.midnight', { day: formatStayDate(addDays(clock.date, -1), locale, DAY) });
  }
  return formatRomeDateTime(instant, locale, DAY_TIME);
}

function twoDigits(value: number): string {
  return String(value).padStart(2, '0');
}

export function requestedTime(request: Pick<GuestExtraRequest, 'calendar' | 'serviceStartsAt'>): string | null {
  if (!request.calendar || !request.serviceStartsAt) return null;
  const clock = romeWallClock(request.serviceStartsAt);
  return clock ? `${twoDigits(clock.hour)}:${twoDigits(clock.minute)}` : null;
}

const shortTime = (value: string | null | undefined) => (value && /^\d{2}:\d{2}/.test(value) ? value.slice(0, 5) : null);

export function initialAgreedTime(request: Pick<GuestExtraRequest, 'agreedTime' | 'calendar' | 'serviceStartsAt'>): string {
  return shortTime(request.agreedTime) ?? requestedTime(request) ?? '';
}

export function isAgreedTime(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function formatRequestMoney(amount: number, currency: string, locale: string, t: TFunction): string {
  const whole = Number.isInteger(amount);
  return formatMoney(amount, currency, locale, t, { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2 });
}

export function priceOf(request: Pick<GuestExtraRequest, 'amount' | 'currency'>, locale: string, t: TFunction): string {
  return formatRequestMoney(request.amount, request.currency, locale, t);
}

export function titleOf(request: Pick<GuestExtraRequest, 'name' | 'calendar' | 'serviceStartsAt' | 'agreedTime'>, t: TFunction): string {
  const time = request.calendar ? (shortTime(request.agreedTime) ?? requestedTime(request)) : null;
  return time ? t('guestRequests.card.titleAt', { name: request.name, time }) : request.name;
}

function serviceDayOf(request: Pick<GuestExtraRequest, 'serviceStartsAt' | 'checkIn'>, locale: string): string {
  if (request.serviceStartsAt) return formatRequestDay(request.serviceStartsAt, locale);
  const day = parseStayDate(request.checkIn);
  return day ? formatStayDate(day, locale, DAY) : '';
}

export function whenOf(request: Pick<GuestExtraRequest, 'calendar' | 'serviceStartsAt' | 'checkIn' | 'standardTime' | 'tab'>, locale: string, t: TFunction): string {
  const day = serviceDayOf(request, locale);
  const standard = request.calendar && request.tab === 'todo' ? shortTime(request.standardTime) : null;
  return standard && day ? t('guestRequests.card.insteadOf', { day, time: standard }) : day;
}

export function quantityOf(request: Pick<GuestExtraRequest, 'quantity' | 'unitAmount' | 'currency'>, locale: string, t: TFunction): string {
  if (request.quantity <= 1) return t('guestRequests.card.once');
  return t('guestRequests.card.units', { quantity: request.quantity, unit: formatRequestMoney(request.unitAmount, request.currency, locale, t) });
}

export function stayOf(request: Pick<GuestExtraRequest, 'checkIn' | 'checkOut' | 'guests'>, locale: string, t: TFunction): string {
  const from = parseStayDate(request.checkIn);
  const to = parseStayDate(request.checkOut);
  const range = from && to
    ? new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' }).formatRange(new Date(`${from}T00:00:00Z`), new Date(`${to}T00:00:00Z`))
    : '';
  return [range, t('guestRequests.card.guests', { count: request.guests })].filter(Boolean).join(' · ');
}

function daysUntil(instant: string, now: number): number {
  const from = todayInRome(new Date(now));
  const to = romeDateOf(instant);
  if (!from || !to) return 0;
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / (24 * HOUR_MS));
}

function soonPrefix(request: Pick<GuestExtraRequest, 'calendar' | 'serviceStartsAt'>, now: number, t: TFunction): string | null {
  if (!request.serviceStartsAt) return null;
  const left = Date.parse(request.serviceStartsAt) - now;
  if (Number.isNaN(left) || left < 0 || left > 72 * HOUR_MS) return null;
  const days = daysUntil(request.serviceStartsAt, now);
  if (request.calendar === 'LateCheckOut') {
    return days <= 0 ? t('guestRequests.hint.soon.leavesToday') : t('guestRequests.hint.soon.leaves', { count: days });
  }
  return days <= 0 ? t('guestRequests.hint.soon.arrivesToday') : t('guestRequests.hint.soon.arrives', { count: days });
}

function approvedWhen(approvedAt: string | null, now: number, locale: string, t: TFunction): string {
  const day = romeDateOf(approvedAt);
  if (!day) return '';
  const today = todayInRome(new Date(now));
  if (day === today) return t('guestRequests.time.today');
  if (day === addDays(today, -1)) return t('guestRequests.time.yesterday');
  return t('guestRequests.time.onDay', { day: formatStayDate(day, locale, DAY) });
}

const CLOSED_HINTS: Record<GuestExtraClosedReason, { textKey: string }> = {
  Declined: { textKey: 'guestRequests.hint.declined' },
  GuestCancelled: { textKey: 'guestRequests.hint.guestCancelled' },
  PaymentLapsed: { textKey: 'guestRequests.hint.lapsed' },
  NotDecided: { textKey: 'guestRequests.hint.notDecided' },
};

function closedReasonOf(request: Pick<GuestExtraRequest, 'closedReason' | 'status' | 'approvedAt'>): GuestExtraClosedReason {
  if (request.closedReason) return request.closedReason;
  if (request.status === 'Declined') return 'Declined';
  return request.approvedAt ? 'PaymentLapsed' : 'GuestCancelled';
}

export function placeOf(request: Pick<GuestExtraRequest, 'propertyName' | 'propertyCity'>): string {
  return [request.propertyName, request.propertyCity].filter(Boolean).join(', ');
}

export function hintOf(request: GuestExtraRequest, now: number, locale: string, t: TFunction): string {
  const name = request.guestFirstName || request.guestName;
  switch (tabOfRequest(request)) {
    case 'todo': {
      const deadline = formatDeadline(approvalDeadline(request.serviceStartsAt, now), locale, t);
      const soon = soonPrefix(request, now, t);
      return soon ? t('guestRequests.hint.todoSoon', { when: soon, name, deadline }) : t('guestRequests.hint.todo', { name, deadline });
    }
    case 'pay': {
      if (request.status === 'CapturePending') return t('guestRequests.hint.processing', { name });
      const when = approvedWhen(request.approvedAt, now, locale, t);
      if (!request.paymentDueAt) return t('guestRequests.hint.payWaiting', { when, name });
      const deadline = formatDeadline(request.paymentDueAt, locale, t);
      return request.paymentRemindersSent > 0
        ? t('guestRequests.hint.payReminded', { when, name, deadline, count: request.paymentRemindersSent })
        : t('guestRequests.hint.pay', { when, name, deadline });
    }
    case 'done':
      return request.paidAt
        ? t('guestRequests.hint.paidOn', { amount: priceOf(request, locale, t), day: formatRomeDateTime(request.paidAt, locale, DAY_MONTH) })
        : t('guestRequests.hint.paid', { amount: priceOf(request, locale, t) });
    case 'closed':
      return t(CLOSED_HINTS[closedReasonOf(request)].textKey, { name });
  }
}

export interface RequestPill {
  labelKey: string;
  tone: StatusTone;
}

const CLOSED_PILLS: Record<GuestExtraClosedReason, RequestPill> = {
  Declined: { labelKey: 'guestRequests.status.declined', tone: 'neutral' },
  GuestCancelled: { labelKey: 'guestRequests.status.guestCancelled', tone: 'neutral' },
  PaymentLapsed: { labelKey: 'guestRequests.status.lapsed', tone: 'neutral' },
  NotDecided: { labelKey: 'guestRequests.status.notDecided', tone: 'neutral' },
};

export function pillOf(request: GuestExtraRequest): RequestPill {
  switch (tabOfRequest(request)) {
    case 'todo':
      return { labelKey: 'guestRequests.status.todo', tone: 'warning' };
    case 'pay':
      return request.status === 'CapturePending'
        ? { labelKey: 'guestRequests.status.processing', tone: 'info' }
        : { labelKey: 'guestRequests.status.approved', tone: 'info' };
    case 'done':
      return request.status === 'Fulfilled'
        ? { labelKey: 'guestRequests.status.fulfilled', tone: 'success' }
        : { labelKey: 'guestRequests.status.paid', tone: 'success' };
    case 'closed':
      return CLOSED_PILLS[closedReasonOf(request)];
  }
}

const BREAKFAST = /colazion|breakfast|frühstück|petit[- ]d[ée]jeuner|desayuno|brunch/i;
const TRANSFER = /transfer|navetta|shuttle|taxi|aeroporto|airport/i;

export function iconOf(request: Pick<GuestExtraRequest, 'calendar' | 'name'>): LucideIcon {
  if (request.calendar === 'EarlyCheckIn') return Sun;
  if (request.calendar === 'LateCheckOut') return LogIn;
  if (BREAKFAST.test(request.name)) return Coffee;
  if (TRANSFER.test(request.name)) return Car;
  return Gift;
}

export function summaryOf(request: GuestExtraRequest, locale: string, t: TFunction): string {
  const title = titleOf(request, t);
  const inSentence = /^\p{Lu}\p{Ll}/u.test(title) ? title.charAt(0).toLocaleLowerCase(locale) + title.slice(1) : title;
  const what = request.calendar && request.serviceStartsAt
    ? t('guestRequests.banner.on', { title: inSentence, day: formatRequestDay(request.serviceStartsAt, locale) })
    : inSentence;
  return `${what} · ${priceOf(request, locale, t)}`;
}

export function agreedTimeLabelKey(request: Pick<GuestExtraRequest, 'calendar'>): string {
  return request.calendar === 'LateCheckOut' ? 'guestRequests.card.timeOut' : 'guestRequests.card.timeIn';
}
