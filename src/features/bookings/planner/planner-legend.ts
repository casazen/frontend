import { CheckCircle2, CircleDashed, Coins, Sparkles, Undo2 } from 'lucide-react';
import { calendarKindInfo, type CalendarKind, type CalendarKindInfo } from '../lib/calendar-kinds';

export const PAYMENT_ICONS = { Paid: CheckCircle2, Partial: CircleDashed, None: Coins, Refunded: Undo2 } as const;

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

export const PLANNER_KINDS: readonly CalendarKindInfo[] = [
  ...PLANNER_LABELS.map(([kind, labelKey]) => ({ ...calendarKindInfo(kind), labelKey })),
  { kind: 'service', icon: Sparkles, labelKey: 'planner.legend.cleaning' },
];

export interface LegendMark {
  id: string;
  labelKey: string;
  icon?: (typeof PAYMENT_ICONS)[keyof typeof PAYMENT_ICONS];
}

export const PLANNER_MARKS: readonly LegendMark[] = [
  { id: 'Paid', icon: PAYMENT_ICONS.Paid, labelKey: 'planner.payment.Paid' },
  { id: 'Partial', icon: PAYMENT_ICONS.Partial, labelKey: 'planner.payment.Partial' },
  { id: 'None', icon: PAYMENT_ICONS.None, labelKey: 'planner.payment.None' },
  { id: 'clipped', labelKey: 'planner.legend.clipped' },
];
