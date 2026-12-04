import { Banknote, CalendarClock, FileCheck2, FileText, HandCoins, Landmark, Lock, Receipt, ScanSearch, Send, Stamp, Wrench, type LucideIcon } from 'lucide-react';
import type { JourneyStepId } from '../../close-journey-model';

export const STEP_ICON: Record<JourneyStepId, LucideIcon> = {
  check: ScanSearch,
  statements: FileText,
  settle: HandCoins,
  tax: Landmark,
};

export const STEP_ART: Record<JourneyStepId, readonly [LucideIcon, LucideIcon]> = {
  check: [Receipt, Wrench],
  statements: [FileCheck2, Send],
  settle: [Banknote, Lock],
  tax: [CalendarClock, Stamp],
};
