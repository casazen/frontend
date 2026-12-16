import { cn } from '@/lib/utils';
import type { JourneyStepId } from '../../close-journey-model';
import { STEP_ICON } from './journey-icons';

export function StepArt({ step, className }: { step: JourneyStepId; className?: string }) {
  const Main = STEP_ICON[step];
  return <Main className={cn('size-4 shrink-0', className)} aria-hidden="true" />;
}
