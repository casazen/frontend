import type { TFunction } from 'i18next';
import { dayStateOf as swissDayStateOf, isFutureDay as isFutureSwissDay } from '@/features/compliance/swiss/swiss-day-model';
import { dayStateOf as ticinoDayStateOf, isFutureDay as isFutureTicinoDay } from '@/features/compliance/ticino/ticino-day-model';
import { closedLineOf as ticinoClosedLineOf } from '@/features/compliance/ticino/ticino-day-text';
import { formatRomeDateTime } from '@/lib/stay-dates';
import type { Booking, Property } from '@/types';
import type { GuestNotificationKind } from '@/types/alloggiati.types';
import type { SwissNotificationDay, TicinoNotificationDay } from '@/types/swissCompliance.types';

export type SwissStayNotice = 'notified' | 'toNotify' | 'overdue' | 'fromArrival' | 'nothing';

const OWING_STATUSES: readonly Booking['status'][] = ['Confirmed', 'CheckedIn', 'CheckedOut'];

export function owesSwissNotification(status: Booking['status']): boolean {
  return OWING_STATUSES.includes(status);
}

export function isSwissProperty(property: Pick<Property, 'country'> | undefined): boolean {
  return property?.country?.toUpperCase() === 'CH';
}

export function isSwissNotification(kind: GuestNotificationKind | null | undefined): kind is Exclude<GuestNotificationKind, 'Alloggiati'> {
  return kind === 'Ticino' || kind === 'SwissCanton';
}

export function isTicinoProperty(property: Pick<Property, 'isInTicino' | 'swissCantonCode'>): boolean {
  return property.isInTicino === true || property.swissCantonCode?.toUpperCase() === 'TI';
}

function deadlineNoticeOf(dueAt: string | null, asOf: number): SwissStayNotice {
  const due = dueAt ? new Date(dueAt).getTime() : Number.NaN;
  return !Number.isNaN(due) && due < asOf ? 'overdue' : 'toNotify';
}

export function ticinoNoticeOf(day: TicinoNotificationDay, asOf: number): SwissStayNotice {
  const state = ticinoDayStateOf(day);
  if (state === 'declared' || state === 'receipt') return 'notified';
  if (state === 'none') return 'nothing';
  if (isFutureTicinoDay(day, new Date(asOf))) return 'fromArrival';
  return deadlineNoticeOf(day.dueAt, asOf);
}

export function swissNoticeOf(day: SwissNotificationDay, asOf: number): SwissStayNotice {
  const state = swissDayStateOf(day);
  if (state === 'declared') return 'notified';
  if (state === 'none') return 'nothing';
  if (isFutureSwissDay(day, new Date(asOf))) return 'fromArrival';
  return deadlineNoticeOf(day.dueAt, asOf);
}

export function ticinoLineOf(day: TicinoNotificationDay, t: TFunction, locale: string, asOf: number): string {
  const closed = ticinoClosedLineOf(day, t, locale);
  if (closed) return closed;
  const notice = ticinoNoticeOf(day, asOf);
  if (notice === 'nothing') return t('swiss.day.none');
  if (notice === 'fromArrival') return t('swiss.day.future');
  const when = formatRomeDateTime(day.dueAt, locale, { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  return t(notice === 'overdue' ? 'swiss.day.overdue' : 'swiss.day.due', { when });
}
