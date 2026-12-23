import { ChevronRight, CircleCheckBig, CircleEuro, Home, Lock, Sparkles, Undo2, type LucideIcon } from 'lucide-react';
import { HalfCollected } from './half-collected-icon';
import { calendarKindInfo, type CalendarKind, type CalendarKindInfo } from '../lib/calendar-kinds';

export const PAYMENT_ICONS = { Paid: CircleCheckBig, Partial: HalfCollected, None: CircleEuro, Refunded: Undo2 } as const;

const PLANNER_LABELS: [CalendarKind, string][] = [
  ['Confirmed', 'planner.legend.confirmed'],
  ['Pending', 'planner.legend.pending'],
  ['PendingPayment', 'planner.legend.pendingPayment'],
  ['CheckedIn', 'planner.legend.checkedIn'],
  ['CheckedOut', 'planner.legend.checkedOut'],
  ['toReview', 'planner.legend.toReview'],
  ['block', 'planner.legend.block'],
  ['manualBlock', 'planner.legend.manualBlock'],
];

export const PLANNER_KINDS: readonly CalendarKindInfo[] = PLANNER_LABELS.map(([kind, labelKey]) => ({ ...calendarKindInfo(kind), labelKey }));

export interface LegendMark {
  id: string;
  labelKey: string;
  icon: LucideIcon;
}

export const PLANNER_MARKS: readonly LegendMark[] = [
  { id: 'Paid', icon: PAYMENT_ICONS.Paid, labelKey: 'planner.payment.Paid' },
  { id: 'Partial', icon: PAYMENT_ICONS.Partial, labelKey: 'planner.payment.Partial' },
  { id: 'None', icon: PAYMENT_ICONS.None, labelKey: 'planner.payment.None' },
  { id: 'cleaning', icon: Sparkles, labelKey: 'planner.legend.cleaning' },
  { id: 'clipped', icon: ChevronRight, labelKey: 'planner.legend.clipped' },
];

export const PLANNER_PHONE_MARKS: readonly LegendMark[] = [
  { id: 'cleaning', icon: Sparkles, labelKey: 'planner.legend.cleaningGap' },
  { id: 'blocked', icon: Lock, labelKey: 'stayJourney.strip.blocked' },
  { id: 'clipped', icon: ChevronRight, labelKey: 'planner.legend.clipped' },
  { id: 'owner', icon: Home, labelKey: 'planner.legend.owner' },
  ...PLANNER_MARKS.slice(0, 3),
];
