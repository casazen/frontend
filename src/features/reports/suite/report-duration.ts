import type { TFunction } from 'i18next';

/** Minutes in words: «18 min», «1 h 10 min», «2 giorni». */
export function duration(minutes: number, t: TFunction): string {
  if (minutes < 60) return t('reportsSuiteMoney.duration.minutes', { minutes });
  if (minutes >= 48 * 60) return t('reportsSuiteMoney.days', { count: Math.round(minutes / 1440) });
  const rest = minutes % 60;
  const hours = Math.floor(minutes / 60);
  return rest === 0 ? t('reportsSuiteMoney.duration.hours', { hours }) : t('reportsSuiteMoney.duration.hoursMinutes', { hours, minutes: rest });
}
