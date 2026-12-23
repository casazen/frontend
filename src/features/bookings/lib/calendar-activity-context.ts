import { createContext } from 'react';
import type { CalendarActivity } from '../use-calendar-activities';

export interface CalendarActivityContextValue {
  byDay: ReadonlyMap<string, CalendarActivity[]>;
  ids: ReadonlySet<string>;
  day: string;
  select: (date: string) => void;
  show: (activity: CalendarActivity) => void;
}

export const CalendarActivityContext = createContext<CalendarActivityContextValue | null>(null);
