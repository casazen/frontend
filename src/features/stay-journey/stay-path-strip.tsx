import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { Calendar, Check, Clock, Gift, Lock, Minus, RefreshCw, UserRound, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatRomeDateTime, romeDateOf, todayInRome } from '@/lib/stay-dates';
import { cn } from '@/lib/utils';
import { useStayJourney } from '@/queries/use-stay-journey';
import type { StayJourney, StayJourneyStep, StayStepKey, StayStepState } from '@/types/stay-journey.types';
import { actorKey } from './stay-journey-model';

interface StayPathStripProps {
  bookingId: string;
  selected?: StayStepKey | null;
  onOpenStep: (step: StayStepKey) => void;
  arrivesToday?: boolean;
  /** Every step in sight as an icon with its short name, for a panel that writes the details underneath. */
  dense?: boolean;
}

/**
 * The stay as one line under the booking header: the steps as points, one sentence on who must act and one button.
 * «n da decidere» opens the same panel as Da fare; nothing is stacked as a banner.
 */
export function StayPathStrip({ bookingId, selected, onOpenStep, arrivesToday, dense }: StayPathStripProps) {
  const journey = useStayJourney(bookingId);
  if (!journey.data || journey.data.steps.length === 0) return null;
  return <StayPathStripView journey={journey.data} selected={selected} onOpenStep={onOpenStep} arrivesToday={arrivesToday} dense={dense} />;
}

export function StayPathStripView({ journey, selected, onOpenStep, arrivesToday = false, dense = false }: { journey: StayJourney } & Omit<StayPathStripProps, 'bookingId'>) {
  const { t, i18n } = useTranslation();
  const next = journey.nextAction;
  const nextStep = next ? journey.steps.find((step) => step.key === next.step) : undefined;
  const decisionStep = journey.steps.find((step) => step.state === 'YourTurn' && step.task) ?? nextStep;
  // What comes after the host's turn, so the host knows the stay does not end with its own step (board CzStayPath).
  const guestThen = next?.actor === 'Host' ? journey.steps.find((step) => step.state === 'GuestTurn' && step.key !== next.step) : undefined;
  const moment = (instant: string) => (romeDateOf(instant) === todayInRome()
    ? t('stayJourney.strip.dueToday', { when: formatRomeDateTime(instant, i18n.language, { hour: '2-digit', minute: '2-digit' }) })
    : t('stayJourney.strip.due', { when: formatRomeDateTime(instant, i18n.language, { weekday: 'short', hour: '2-digit', minute: '2-digit' }).replace(',', '') }));
  const notification = journey.steps.find((step) => step.key === 'alloggiati' && step.key !== next?.step && step.state !== 'Done' && step.dueAt);
  const later = [
    guestThen ? t('stayJourney.strip.guestThen', { text: guestThen.text }) : null,
    notification?.dueAt ? `${shortLabel(notification, t)} ${moment(notification.dueAt)}` : null,
  ].filter(Boolean).join(' · ');
  const actor = next ? t(actorKey(next.actor)) : '';

  const hostActs = next?.actor === 'Host' && nextStep?.task;

  return (
    <section
      aria-label={t('stayJourney.strip.title')}
      className="@container min-w-0"
      data-testid="stay-path-strip"
      data-blocked={journey.arrivalBlocked || undefined}
    >
      <div className="flex min-w-0 flex-col gap-2 @4xl:flex-row @4xl:items-center @4xl:gap-3.5 @4xl:rounded-xl @4xl:border @4xl:bg-card @4xl:px-3 @4xl:py-1.5">
        <p aria-hidden="true" className="flex items-baseline justify-between gap-3 text-sm font-semibold @4xl:hidden">
          {t('stayJourney.strip.title')}
          {dense ? null : <span className="text-xs font-normal text-muted-foreground">{t('stayJourney.strip.scroll', { count: journey.steps.length })}</span>}
        </p>
        {journey.arrivalBlocked && (
          <p aria-hidden="true" className="flex items-center gap-1.5 text-[0.8125rem] font-semibold text-danger-foreground @4xl:hidden">
            <Lock className="size-3.5 shrink-0" />{t(`stayJourney.strip.blockedBy.${journey.blockedReason === 'identity' || journey.blockedReason === 'checkin' ? journey.blockedReason : 'other'}`)}{arrivesToday ? t('stayJourney.strip.arrivesToday') : ''}
          </p>
        )}
        {dense ? <StepRow steps={journey.steps} onOpenStep={onOpenStep} /> : (
        <ol className="-mx-1 flex min-w-0 gap-2 overflow-x-auto px-1 py-0.5 [scrollbar-width:thin] @4xl:mx-0 @4xl:shrink-0 @4xl:gap-0 @4xl:overflow-visible @4xl:px-0" aria-label={t('stayJourney.strip.steps')}>
          {journey.steps.map((step, index) => {
            const point = POINT_LOOK[step.state];
            const Icon = point.icon;
            const current = selected === step.key;
            const blocked = step.state === 'Blocked';
            return (
              <li key={step.key} className="relative shrink-0">
                {index > 0 && <span aria-hidden="true" className="absolute right-[calc(50%+15px)] left-[calc(-50%+15px)] top-[17px] hidden h-0.5 bg-border @4xl:block" />}
                <button
                  type="button"
                  onClick={() => onOpenStep(step.key)}
                  aria-current={current ? 'step' : undefined}
                  aria-label={t('stayJourney.strip.stepLabel', { step: step.label, state: t(`stayJourney.state.${step.state}`), text: step.text })}
                  title={[step.label, step.text].filter(Boolean).join(' · ')}
                  className={cn(
                    'group flex min-h-11 items-center gap-2 whitespace-nowrap rounded-lg border bg-card px-2.5 py-1.5 text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    '@4xl:w-15 @4xl:flex-col @4xl:gap-1 @4xl:border-0 @4xl:bg-transparent @4xl:px-0 @4xl:pb-1 @4xl:pt-1',
                    step.state === 'YourTurn' && journey.arrivalBlocked && '@max-4xl:border-2 @max-4xl:border-danger-foreground',
                    current && 'bg-primary-soft/60 ring-2 ring-inset ring-primary @4xl:bg-primary-soft/60',
                  )}
                  data-testid={`stay-step-${step.key}`}
                  data-state={step.state}
                >
                  <span aria-hidden="true" className={cn('grid size-[26px] shrink-0 place-items-center rounded-full border-[1.5px] group-hover:ring-3 group-hover:ring-muted', point.className,
                    step.state === 'YourTurn' && journey.arrivalBlocked && '@max-4xl:border-danger-foreground @max-4xl:bg-danger-foreground')}>
                    <Icon className="size-3.5" />
                  </span>
                  <span className="flex min-w-0 flex-col leading-tight @4xl:items-center">
                    <span className={cn('text-[0.8125rem] font-semibold @4xl:whitespace-normal @4xl:text-center @4xl:text-[0.6875rem]', blocked && 'text-danger-foreground')}>
                      {shortLabel(step, t)}
                    </span>
                    {step.text && (
                      <span aria-hidden="true" className={cn('max-w-[11rem] truncate text-xs text-foreground/70 @4xl:hidden', step.state === 'YourTurn' && ['font-semibold', journey.arrivalBlocked ? 'text-danger-foreground' : 'text-primary-text'])}>{step.state === 'YourTurn' ? t(actorKey('Host')) : (step.shortText ?? step.text)}</span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
        )}
        <span aria-hidden="true" className="hidden w-px self-stretch bg-[var(--stone-100)] @4xl:block" />
        <div className={cn(
          'flex min-w-0 flex-1 flex-col gap-2.5 rounded-lg border p-3.5 @4xl:flex-row @4xl:items-center @4xl:gap-3.5 @4xl:border-0 @4xl:bg-transparent @4xl:p-0',
          journey.arrivalBlocked ? 'border-danger-border bg-danger-soft/40' : 'bg-card',
        )}>
          {next ? (
            <p aria-hidden="true" className={cn('text-xs font-semibold uppercase tracking-wide @4xl:hidden', journey.arrivalBlocked ? 'text-danger-foreground' : 'text-foreground/70')}>
              {[t('stayJourney.strip.doNow'), actor].join(' · ')}
            </p>
          ) : null}
          <p className="min-w-0 text-sm leading-snug @4xl:flex-1" data-testid="stay-path-next">
            {journey.arrivalBlocked && (
              <span className="font-semibold text-danger-foreground @max-4xl:sr-only">
                <Lock aria-hidden="true" className="me-1 inline size-[15px] align-[-2px]" />
                {t('stayJourney.strip.blocked')}
                <span aria-hidden="true"> · </span>
              </span>
            )}
            {next ? (
              <>
                <span className="@max-4xl:sr-only">
                  <span className="font-semibold">{journey.arrivalBlocked ? actor.charAt(0).toLocaleLowerCase(i18n.language) + actor.slice(1) : actor}</span>
                  {': '}
                </span>
                <span className="@max-4xl:inline-block @max-4xl:font-semibold @max-4xl:first-letter:uppercase">{next.text}</span>
                {next.dueAt ? ` ${moment(next.dueAt)}` : null}
              </>
            ) : (
              <span className="text-muted-foreground">{t('stayJourney.strip.nothingToDo')}</span>
            )}
            {later && !dense && (
              <span className="mt-0.5 block text-xs text-muted-foreground" data-testid="stay-path-then">
                {later}
              </span>
            )}
          </p>
          {(hostActs || (journey.pendingDecisions > 0 && decisionStep)) && (
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {hostActs && nextStep && (
                <Button type="button" size="sm" className="bg-[var(--ink-700)] text-white hover:bg-[var(--ink-800)] @max-4xl:min-h-11 @max-4xl:flex-1" onClick={() => onOpenStep(nextStep.key)} data-testid="stay-path-action">
                  {t(nextStep.task === 'identity' ? 'stayJourney.strip.verifyIdentity' : `stayJourney.taskAction.${nextStep.task}`)}
                </Button>
              )}
              {journey.pendingDecisions > 0 && decisionStep && (
                <Button type="button" size="sm" variant="outline" className="@max-4xl:min-h-11 @max-4xl:border-0 @max-4xl:bg-transparent @max-4xl:px-2 @max-4xl:text-primary-text" onClick={() => onOpenStep(decisionStep.key)} data-testid="stay-path-pending">
                  <Gift aria-hidden="true" className="size-4" />
                  {t('stayJourney.strip.pending', { count: journey.pendingDecisions })}
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function StepRow({ steps, onOpenStep }: { steps: readonly StayJourneyStep[]; onOpenStep: (step: StayStepKey) => void }) {
  const { t } = useTranslation();
  return (
    <ol className="flex min-w-0 flex-wrap @md:flex-nowrap" aria-label={t('stayJourney.strip.steps')}>
      {steps.map((step) => {
        const point = POINT_LOOK[step.state];
        const Icon = point.icon;
        return (
          <li key={step.key} className="min-w-0 basis-1/4 @md:flex-1 @md:basis-0">
            <button
              type="button"
              onClick={() => onOpenStep(step.key)}
              aria-label={t('stayJourney.strip.stepLabel', { step: step.label, state: t(`stayJourney.state.${step.state}`), text: step.text })}
              title={[step.label, step.text].filter(Boolean).join(' · ')}
              className="flex min-h-11 w-full flex-col items-center gap-1 rounded-md py-1 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              data-testid={`stay-step-${step.key}`}
              data-state={step.state}
            >
              <span aria-hidden="true" className={cn('grid size-[26px] shrink-0 place-items-center rounded-full border-[1.5px]', point.className)}><Icon className="size-3.5" /></span>
              <span className={cn('whitespace-nowrap text-[0.6875rem] font-semibold leading-tight tracking-tight @md:text-[0.65rem]', step.state === 'Blocked' && 'text-danger-foreground')}>{shortLabel(step, t)}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

// In Ticino the server names this step after the cantonal notification: that stay never owes Alloggiati Web.
function shortLabel(step: StayJourneyStep, t: TFunction): string {
  return step.key === 'alloggiati' && !/alloggiati/i.test(step.label) ? step.label : t(`stayJourney.stepShort.${step.key}`);
}

const POINT_LOOK: Record<StayStepState, { icon: LucideIcon; className: string }> = {
  Done: { icon: Check, className: 'border-success bg-success text-white' },
  YourTurn: { icon: UserRound, className: 'border-primary bg-primary text-primary-foreground' },
  GuestTurn: { icon: Clock, className: 'border-warning bg-warning-soft text-warning-foreground' },
  InProgress: { icon: RefreshCw, className: 'border-info bg-info-soft text-info-foreground' },
  Waiting: { icon: Lock, className: 'border-[var(--stone-400)] bg-[var(--stone-50)] text-[var(--stone-700)]' },
  Blocked: { icon: Lock, className: 'border-danger-foreground border-dashed bg-danger-soft text-danger-foreground' },
  Scheduled: { icon: Calendar, className: 'border-[var(--stone-400)] border-dashed bg-card text-[var(--stone-700)]' },
  NotRequired: { icon: Minus, className: 'border-border bg-card text-muted-foreground' },
};
