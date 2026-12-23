import type { TFunction } from 'i18next';
import { formatRomeDateTime } from './stay-dates';

const DAY: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' };
const TIME: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit' };

/** The day in Rome, `yyyy-mm-dd`. */
export const deskIsoDay = (iso: string) => formatRomeDateTime(iso, 'sv', { year: 'numeric', month: '2-digit', day: '2-digit' });

/** The middle of a day that has no hour, so that no time zone moves it to the one before or after. */
export const noonOf = (day: string) => `${day.slice(0, 10)}T12:00:00Z`;

export const deskDay = (iso: string, language: string) => formatRomeDateTime(iso, language, DAY);
export const deskTime = (iso: string, language: string) => formatRomeDateTime(iso, language, TIME);
export const deskMoment = (iso: string, language: string) => `${deskDay(iso, language)}, ${deskTime(iso, language)}`;
export const isDeskToday = (iso: string, now: Date = new Date()) => deskIsoDay(iso) === deskIsoDay(now.toISOString());

/** «oggi alle 13:00» or «dom 20 dic, 12:30»: where a deadline is read inside a sentence. */
export function deskDeadline(iso: string, language: string, t: TFunction): string {
  return isDeskToday(iso) ? t('desk.todayAt', { time: deskTime(iso, language) }) : deskMoment(iso, language);
}

/** The short code people read out to name a request: the first digits of its id, the same for every side. */
export const requestCode = (id: string) => `INT-${id.replace(/-/g, '').slice(0, 8).toUpperCase()}`;
