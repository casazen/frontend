import type { TFunction } from 'i18next';
import { formatStayDate } from '@/lib/stay-dates';

interface Bucket {
  from: string;
  to: string;
  daysLeft: number;
}

export function monthName(day: string, locale: string): string {
  return formatStayDate(day, locale, { month: 'long' });
}

/** «a gennaio», «ad aprile». */
export function inMonth(day: string, locale: string, t: TFunction): string {
  const month = monthName(day, locale);
  return t('reportsSuite.inMonth', { month, context: /^a/i.test(month) ? 'vowel' : undefined });
}

export function bucketLabels({ from, to }: { from: string; to: string }, byMonth: boolean, locale: string): { label: string; name: string } {
  if (byMonth) return { label: formatStayDate(from, locale, { month: 'short' }), name: formatStayDate(from, locale, { month: 'long', year: 'numeric' }) };
  const day = (value: string) => formatStayDate(value, locale, { day: 'numeric', month: 'short' });
  return { label: day(from), name: from === to ? day(from) : `${day(from)} – ${day(to)}` };
}

/** What the hatched bars are, or nothing when every day has passed. */
export function openDaysNote(buckets: readonly Bucket[], byMonth: boolean, locale: string, t: TFunction): string | undefined {
  const open = buckets.filter((bucket) => bucket.daysLeft > 0);
  if (open.length === 0) return undefined;
  if (open.length > 1) return t('reportsSuite.openDays.many');
  const { name } = bucketLabels(open[0], byMonth, locale);
  const month = byMonth ? monthName(open[0].from, locale) : name;
  return t('reportsSuite.openDays.one', { period: month.charAt(0).toLocaleUpperCase(locale) + month.slice(1), count: open[0].daysLeft });
}
