import { AlertTriangle, Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import type { JourneyStep, JourneyStepId } from '../../close-journey-model';
import { StepArt } from './step-art';

interface JourneyStepperProps {
  steps: readonly JourneyStep[];
  selected: JourneyStepId;
  onSelect: (step: JourneyStepId) => void;
}

export function JourneyStepper({ steps, selected, onSelect }: JourneyStepperProps) {
  const { t } = useTranslation();

  return (
    <nav aria-label={t('ownerAccounting.journey.stepper')} data-testid="journey-stepper">
      <ol role="list" className="grid grid-cols-2 gap-1 sm:grid-cols-4">
        {steps.map((step) => {
          const isSelected = step.id === selected;
          const done = step.state === 'done';
          const label = t(`ownerAccounting.journey.steps.${step.id}.label`);
          const status = done
            ? t(`ownerAccounting.journey.steps.${step.id}.done`)
            : t(`ownerAccounting.journey.steps.${step.id}.left`, { count: step.left });

          return (
            <li key={step.id} className="relative flex min-w-0 justify-center">
              <button
                type="button"
                onClick={() => onSelect(step.id)}
                aria-current={isSelected ? 'step' : undefined}
                data-testid={`journey-step-${step.id}`}
                data-state={step.state}
                className={cn(
                  'flex min-h-14 w-full min-w-0 items-start gap-2 border-b-2 px-2 py-2 text-left text-sm focus-visible:outline-2 focus-visible:outline-ring',
                  isSelected ? 'border-primary bg-primary/5' : 'border-border hover:bg-muted',
                )}
              >
                {done ? <Check className="mt-0.5 size-4 shrink-0 text-success-foreground" aria-hidden="true" />
                  : step.attention ? <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning-foreground" aria-hidden="true" />
                  : <StepArt step={step.id} className="mt-0.5" />}
                <span className="min-w-0 break-words">
                  <span className={isSelected ? 'font-semibold' : 'font-medium'}>{label}</span>
                  <span className={cn('block text-xs', done ? 'text-success-foreground' : step.attention ? 'text-warning-foreground' : 'text-foreground/70')}>{status}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
