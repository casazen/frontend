import { createContext } from 'react';
import type { CalendarActivity } from '../use-calendar-activities';

export interface CalendarActivityContextValue {
  byDay: ReadonlyMap<string, CalendarActivity[]>;
  ids: ReadonlySet<string>;
  day: string;
  select: (date: string) => void;
  show: (activity: CalendarActivity) => void;
  /** One button per activity instead of one per day, where each must be chosen on its own (the week of the Cruscotto). */
  separate?: boolean;
  pickedId?: string;
}

export const CalendarActivityContext = createContext<CalendarActivityContextValue | null>(null);
