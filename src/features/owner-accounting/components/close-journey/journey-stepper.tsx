import { AlertTriangle, Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { PRESS_FEEDBACK } from '@/lib/motion';
import { cn } from '@/lib/utils';
import type { JourneyStep, JourneyStepId } from '../../close-journey-model';
import { STEP_ICON } from './journey-icons';

interface JourneyStepperProps {
  steps: readonly JourneyStep[];
  selected: JourneyStepId;
  onSelect: (step: JourneyStepId) => void;
}

export function JourneyStepper({ steps, selected, onSelect }: JourneyStepperProps) {
  const { t } = useTranslation();

  return (
    <nav aria-label={t('ownerAccounting.journey.stepper')} data-testid="journey-stepper">
      <ol role="list" className="grid grid-cols-4 gap-1">
        {steps.map((step, index) => {
          const Icon = STEP_ICON[step.id];
          const isSelected = step.id === selected;
          const done = step.state === 'done';
          const previousDone = index > 0 && steps[index - 1].state === 'done';
          const label = t(`ownerAccounting.journey.steps.${step.id}.label`);
          const status = done
            ? t(`ownerAccounting.journey.steps.${step.id}.done`)
            : t(`ownerAccounting.journey.steps.${step.id}.left`, { count: step.left });

          return (
            <li key={step.id} className="relative flex min-w-0 justify-center">
              {index > 0 ? (
                <span aria-hidden="true" className="absolute right-1/2 top-6 h-0.5 w-full -translate-y-1/2 overflow-hidden rounded-full bg-border">
                  <span className={cn('cz-fill-x block h-full origin-left bg-primary', previousDone ? 'scale-x-100' : 'scale-x-0')} />
                </span>
              ) : null}
              <button
                type="button"
                onClick={() => onSelect(step.id)}
                aria-current={isSelected ? 'step' : undefined}
                data-testid={`journey-step-${step.id}`}
                data-state={step.state}
                className={cn(
                  'group relative z-10 flex min-h-11 w-full min-w-0 flex-col items-center gap-1.5 rounded-xl px-1 pb-2 text-center focus-visible:outline-2 focus-visible:outline-ring',
                  PRESS_FEEDBACK,
                )}
              >
                <span
                  className={cn(
                    'relative grid size-12 place-items-center rounded-full transition-[background-color,box-shadow,scale] duration-300',
                    done ? 'bg-primary text-primary-foreground' : 'bg-card text-primary-text ring-2 ring-inset',
                    !done && (step.state === 'current' ? 'ring-primary' : 'ring-border text-foreground/60'),
                    step.state === 'current' && 'cz-breathe',
                    isSelected && 'scale-110 shadow-[var(--cz-shadow-hover)]',
                  )}
                >
                  {done ? <Check key="done" className="cz-pop size-6" strokeWidth={2.5} aria-hidden="true" /> : <Icon className="size-5" strokeWidth={1.75} aria-hidden="true" />}
                  {step.attention ? (
                    <span className="absolute -right-1 -top-1 grid size-5 place-items-center rounded-full bg-warning-soft text-warning-foreground ring-2 ring-background">
                      <AlertTriangle className="size-3" aria-hidden="true" />
                    </span>
                  ) : null}
                </span>
                <span className={cn('w-full break-words text-xs leading-tight sm:text-sm', isSelected ? 'font-semibold' : 'font-medium text-foreground/80')}>{label}</span>
                <span className={cn('w-full break-words text-[11px] leading-tight sm:text-xs', done ? 'text-success-foreground' : step.attention ? 'text-warning-foreground' : 'text-foreground/70')}>
                  {status}
                </span>
                <span className={cn('absolute inset-x-3 -bottom-0.5 h-0.5 rounded-full bg-primary transition-opacity', isSelected ? 'opacity-100' : 'opacity-0')} aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
