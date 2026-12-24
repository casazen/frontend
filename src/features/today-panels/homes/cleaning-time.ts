import { formatStayDate } from '@/lib/stay-dates';

// The times of a cleaning are on the clock of the property and travel without an offset: they are cut, never read as an instant.
export function startOf(start: string | null | undefined): { day: string; time: string } {
  return { day: start?.slice(0, 10) ?? '', time: start?.slice(11, 16) ?? '' };
}

export const clockTime = (start: string) => start.slice(11, 16);

export function joinStart(day: string, time: string): string | undefined {
  return day && time ? `${day}T${time}` : undefined;
}

export function dayAndTime(start: string, locale: string): string {
  return `${formatStayDate(start.slice(0, 10), locale, { weekday: 'short', day: 'numeric', month: 'short' })}, ${clockTime(start)}`;
}

export function hoursBetween(from: string | undefined, to: string | undefined): number | null {
  if (!from || !to) return null;
  const minutes = (Date.parse(`${to.slice(0, 16)}:00Z`) - Date.parse(`${from.slice(0, 16)}:00Z`)) / 60_000;
  return Number.isFinite(minutes) ? Math.floor(minutes / 60) : null;
}
