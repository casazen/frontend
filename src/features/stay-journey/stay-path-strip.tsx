import { useTranslation } from 'react-i18next';
import { AlertTriangle, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { cn } from '@/lib/utils';
import { useStayJourney } from '@/queries/use-stay-journey';
import type { StayJourney, StayStepKey } from '@/types/stay-journey.types';
import { STATE_LOOK, STEP_ICONS, TONE_CLASSES, actorKey } from './stay-journey-model';

interface StayPathStripProps {
  bookingId: string;
  selected?: StayStepKey | null;
  onOpenStep: (step: StayStepKey) => void;
}

/**
 * The stay as one line under the booking header: the steps as points, one sentence on who must act and one button.
 * «n da decidere» opens the same panel as Da fare; nothing is stacked as a banner.
 */
export function StayPathStrip({ bookingId, selected, onOpenStep }: StayPathStripProps) {
  const journey = useStayJourney(bookingId);
  if (!journey.data || journey.data.steps.length === 0) return null;
  return <StayPathStripView journey={journey.data} selected={selected} onOpenStep={onOpenStep} />;
}

export function StayPathStripView({ journey, selected, onOpenStep }: { journey: StayJourney } & Omit<StayPathStripProps, 'bookingId'>) {
  const { t, i18n } = useTranslation();
  const next = journey.nextAction;
  const nextStep = next ? journey.steps.find((step) => step.key === next.step) : undefined;
  const decisionStep = journey.steps.find((step) => step.state === 'YourTurn' && step.task) ?? nextStep;
  const due = next?.dueAt ? formatRomeDateTime(next.dueAt, i18n.language, { weekday: 'short', hour: '2-digit', minute: '2-digit' }) : null;

  return (
    <section
      aria-label={t('stayJourney.strip.title')}
      className={cn('min-w-0 space-y-2 rounded-xl border px-3 py-2.5', journey.arrivalBlocked ? 'border-destructive/40 bg-destructive/5' : 'bg-card')}
      data-testid="stay-path-strip"
      data-blocked={journey.arrivalBlocked || undefined}
    >
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
        <p className="min-w-0 flex-1 text-sm" data-testid="stay-path-next">
          {journey.arrivalBlocked && (
            <span className="me-1 inline-flex items-center gap-1 font-semibold text-destructive">
              <AlertTriangle aria-hidden="true" className="size-4 shrink-0" />
              {t('stayJourney.strip.blocked')}
              <span aria-hidden="true">·</span>
            </span>
          )}
          {next ? (
            <>
              <span className="font-medium">{t(actorKey(next.actor))}</span>
              {': '}
              {next.text}
              {due ? <span className="text-muted-foreground">{` · ${t('stayJourney.strip.due', { when: due })}`}</span> : null}
            </>
          ) : (
            <span className="text-muted-foreground">{t('stayJourney.strip.nothingToDo')}</span>
          )}
        </p>
        {journey.pendingDecisions > 0 && decisionStep && (
          <button
            type="button"
            className="inline-flex min-h-11 items-center gap-1 rounded-full bg-warning-soft px-3 text-xs font-semibold text-warning-foreground ring-1 ring-inset ring-warning-border hover:bg-warning-soft/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-8"
            onClick={() => onOpenStep(decisionStep.key)}
            data-testid="stay-path-pending"
          >
            {t('stayJourney.strip.pending', { count: journey.pendingDecisions })}
          </button>
        )}
        {nextStep?.task && next?.actor === 'Host' && (
          <Button type="button" size="sm" className="min-h-11 sm:min-h-9" onClick={() => onOpenStep(nextStep.key)} data-testid="stay-path-action">
            {t(`stayJourney.taskAction.${nextStep.task}`)}
            <ArrowRight aria-hidden="true" />
          </Button>
        )}
      </div>
      <ol className="flex min-w-0 flex-wrap gap-1.5" aria-label={t('stayJourney.strip.steps')}>
        {journey.steps.map((step) => {
          const look = STATE_LOOK[step.state];
          const Icon = STEP_ICONS[step.key];
          const StateIcon = look.icon;
          const current = selected === step.key;
          return (
            <li key={step.key} className="min-w-0">
              <button
                type="button"
                onClick={() => onOpenStep(step.key)}
                aria-current={current ? 'step' : undefined}
                aria-label={t('stayJourney.strip.stepLabel', { step: step.label, state: t(`stayJourney.state.${step.state}`), text: step.text })}
                title={step.text}
                className={cn(
                  'inline-flex min-h-11 items-center gap-1 rounded-full px-2.5 text-xs font-medium ring-1 ring-inset focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-8',
                  TONE_CLASSES[look.tone],
                  current && 'ring-2 ring-primary',
                )}
                data-testid={`stay-step-${step.key}`}
                data-state={step.state}
              >
                <Icon aria-hidden="true" className="size-3.5 shrink-0" />
                <span className="max-sm:sr-only">{step.label}</span>
                <StateIcon aria-hidden="true" className="size-3 shrink-0 opacity-80" />
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
