import { FileText, HandCoins, Landmark, ScanSearch, type LucideIcon } from 'lucide-react';
import type { JourneyStepId } from '../../close-journey-model';

export const STEP_ICON: Record<JourneyStepId, LucideIcon> = {
  check: ScanSearch,
  statements: FileText,
  settle: HandCoins,
  tax: Landmark,
};
