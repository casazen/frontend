import { addDays, romeWallClock, romeWallTimeToUtc, todayInRome } from '@/lib/stay-dates';

const pad = (value: number) => String(value).padStart(2, '0');
const MORNING = '10:00';

function weekdayOf(date: string): number {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

export function tomorrowMorningInRome(now: Date = new Date()): string {
  return `${addDays(todayInRome(now), 1)}T${MORNING}`;
}

export function saturdayMorningInRome(now: Date = new Date()): string {
  const today = todayInRome(now);
  const ahead = (6 - weekdayOf(today) + 7) % 7 || 7;
  return `${addDays(today, ahead)}T${MORNING}`;
}

export function romeInputValue(instant: string | null): string {
  const wall = instant ? romeWallClock(instant) : null;
  return wall ? `${wall.date}T${pad(wall.hour)}:${pad(wall.minute)}` : '';
}

// Hosts plan on Italian time wherever the browser is: the field shows and reads the Rome wall clock, the API takes the UTC instant.
export function romeInputToUtc(value: string): string {
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/.exec(value);
  return match ? romeWallTimeToUtc(match[1], match[2]) : '';
}
