import type { TFunction } from 'i18next';
import { formatRomeDateTime, romeDateOf } from '@/lib/stay-dates';

const DAY = { day: 'numeric', month: 'long', year: 'numeric' } as const;

function asInstant(when: string): string {
  return /(?:Z|[+-]\d{2}:?\d{2})$/i.test(when) ? when : `${when}Z`;
}

export function dayOf(when: string, language: string): string {
  return formatRomeDateTime(asInstant(when), language, DAY);
}

export function daysSince(when: string, now: Date): number {
  return Math.max(0, Math.floor((now.getTime() - new Date(asInstant(when)).getTime()) / 86_400_000));
}

const TIME = { hour: '2-digit', minute: '2-digit' } as const;

/** «oggi 08:51» on the day it happened in Rome, otherwise the day with its time. */
export function lastAccessOf(when: string, language: string, now: Date, t: TFunction): string {
  const instant = asInstant(when);
  const time = formatRomeDateTime(instant, language, TIME);
  if (romeDateOf(instant) === romeDateOf(now.toISOString())) return t('team.drawer.lastAccessToday', { time });
  return t('team.drawer.lastAccessOn', { day: dayOf(when, language), time });
}
