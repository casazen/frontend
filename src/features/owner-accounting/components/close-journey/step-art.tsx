import { cn } from '@/lib/utils';
import type { JourneyStepId } from '../../close-journey-model';
import { STEP_ART, STEP_ICON } from './journey-icons';

export function StepArt({ step, className }: { step: JourneyStepId; className?: string }) {
  const Main = STEP_ICON[step];
  const [First, Second] = STEP_ART[step];

  return (
    <div aria-hidden="true" className={cn('relative size-20 shrink-0 sm:size-24', className)} data-testid="journey-art">
      <span className="absolute inset-1 rounded-[1.75rem] bg-primary-soft" />
      <span className="cz-float absolute inset-0 grid place-items-center">
        <span className="grid size-12 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-lg sm:size-14">
          <Main className="size-6 sm:size-7" strokeWidth={1.75} />
        </span>
      </span>
      <span className="cz-float-late absolute -right-1 top-0 grid size-8 place-items-center rounded-full border bg-card text-primary-text shadow-sm">
        <First className="size-4" strokeWidth={1.75} />
      </span>
      <span className="cz-float absolute -left-1 bottom-0 grid size-8 place-items-center rounded-full border bg-card text-primary-text shadow-sm">
        <Second className="size-4" strokeWidth={1.75} />
      </span>
    </div>
  );
}
