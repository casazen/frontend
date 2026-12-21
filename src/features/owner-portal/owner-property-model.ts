import { addDays, endOfMonth, nightsBetween, startOfMonth } from '@/lib/stay-dates';
import type { OwnerCalendarRange } from '@/types';
import { stripDays, type StripDay } from './owner-dashboard-model';

export interface CalendarMonth {
  from: string;
  /** The day after the last night of the month: the calendar's ranges end on the morning of departure. */
  end: string;
}

export function calendarMonthOf(day: string): CalendarMonth {
  return { from: startOfMonth(day), end: addDays(endOfMonth(day), 1) };
}

export function shiftCalendarMonth(month: CalendarMonth, delta: number): CalendarMonth {
  return calendarMonthOf(delta < 0 ? addDays(month.from, -1) : month.end);
}

export function monthNights(month: CalendarMonth, ranges: readonly OwnerCalendarRange[]): StripDay[] {
  return stripDays(month.from, ranges, nightsBetween(month.from, month.end));
}

/** The figures of a property's month as the calendar draws them: a stay of the owner that crosses the month counts once. */
export function monthFigures(month: CalendarMonth, ranges: readonly OwnerCalendarRange[]): { occupiedNights: number; ownerStays: number } {
  const occupiedNights = monthNights(month, ranges).filter((night) => night.kind === 'occupied').length;
  const stays = new Set(
    ranges
      .filter((range) => range.kind === 'ownerStay' && range.start < month.end && range.end > month.from)
      .map((range) => range.stayId ?? `${range.start}-${range.end}`),
  );
  return { occupiedNights, ownerStays: stays.size };
}

/** Monday-first blanks before the first night, so the grid's columns are the days of the week. */
export function leadingBlanks(monthStart: string): number {
  const weekday = new Date(`${monthStart}T00:00:00Z`).getUTCDay();
  return (weekday + 6) % 7;
}
