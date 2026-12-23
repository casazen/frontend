import { formatRomeDateTime, romeDateOf, romeWallTimeToUtc } from '@/lib/stay-dates';

export function serviceEnd(day: string, start: string, minutes: number, language: string) {
  if (!day || !start || !minutes) return '';
  const instant = romeWallTimeToUtc(day, start);
  if (!instant) return '';
  const end = new Date(Date.parse(instant) + minutes * 60_000).toISOString();
  return formatRomeDateTime(end, language, {
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    ...(romeDateOf(end) !== day && { day: 'numeric', month: 'short' }),
  });
}
