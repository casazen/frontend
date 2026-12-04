import { ArrowRight, PartyPopper } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { CloseJourney, JourneyStepId } from '../../close-journey-model';

interface JourneyHeroProps {
  journey: CloseJourney;
  periodName: string;
  selected: JourneyStepId;
  onGo: (step: JourneyStepId) => void;
}

const RING_RADIUS = 34;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

export function JourneyHero({ journey, periodName, selected, onGo }: JourneyHeroProps) {
  const { t } = useTranslation();
  const left = journey.steps.filter((step) => step.state !== 'done').length;
  const celebrate = journey.allDone && !journey.empty;
  const title = journey.empty
    ? t('ownerAccounting.journey.hero.empty', { period: periodName })
    : journey.allDone
      ? t('ownerAccounting.journey.hero.done', { period: periodName })
      : journey.monthDone
        ? t('ownerAccounting.journey.hero.taxLeft')
        : t('ownerAccounting.journey.hero.todo', { count: left, period: periodName });
  const body = journey.empty ? t('ownerAccounting.journey.hero.emptyBody') : celebrate ? t('ownerAccounting.journey.hero.doneBody') : null;
  const suggestedLabel = t(`ownerAccounting.journey.steps.${journey.suggested}.label`);

  return (
    <section
      aria-labelledby="journey-hero-title"
      className="cz-enter relative flex min-w-0 items-center gap-4 overflow-hidden rounded-2xl border bg-card p-4 sm:gap-6 sm:p-6"
      data-testid="close-readiness-hero"
      data-done={journey.allDone}
    >
      {celebrate ? <Confetti /> : null}
      <ProgressRing percent={journey.percent} done={journey.allDone} label={t('ownerAccounting.journey.hero.progress', { percent: journey.percent })} />
      <div className="min-w-0 flex-1 space-y-1.5">
        <p className="break-words text-xs font-semibold uppercase tracking-wide text-primary-text">{t('ownerAccounting.focus.kicker', { period: periodName })}</p>
        <h2 id="journey-hero-title" className="flex items-start gap-2 break-words text-lg font-semibold leading-snug sm:text-xl" data-testid="journey-title">
          {celebrate ? <PartyPopper className="cz-pop mt-0.5 size-5 shrink-0 text-success-foreground" aria-hidden="true" /> : null}
          <span className="min-w-0">{title}</span>
        </h2>
        {body ? <p className="break-words text-sm text-foreground/80">{body}</p> : null}
        {!journey.allDone && selected !== journey.suggested ? (
          <Button type="button" size="sm" className="mt-1" onClick={() => onGo(journey.suggested)} data-testid="journey-go">
            {t('ownerAccounting.journey.hero.go', { step: suggestedLabel })}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Button>
        ) : null}
      </div>
    </section>
  );
}

function ProgressRing({ percent, done, label }: { percent: number; done: boolean; label: string }) {
  const offset = RING_LENGTH * (1 - Math.min(100, Math.max(0, percent)) / 100);
  return (
    <div className="relative grid size-20 shrink-0 place-items-center sm:size-24" role="img" aria-label={label} data-testid="journey-percent">
      <svg viewBox="0 0 80 80" className="absolute inset-0 size-full -rotate-90" aria-hidden="true">
        <circle cx="40" cy="40" r={RING_RADIUS} fill="none" strokeWidth="8" className="stroke-muted" />
        <circle
          cx="40"
          cy="40"
          r={RING_RADIUS}
          fill="none"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={RING_LENGTH}
          strokeDashoffset={offset}
          className={cn('cz-ring-fill', done ? 'stroke-success-foreground' : 'stroke-primary')}
        />
      </svg>
      <span aria-hidden="true" className="text-lg font-semibold tabular-nums sm:text-xl">
        {percent}%
      </span>
    </div>
  );
}

const CONFETTI = [
  { left: '12%', x: '-18px', r: '200deg', color: 'var(--color-primary)', delay: '0ms' },
  { left: '24%', x: '14px', r: '-160deg', color: 'var(--color-warning-foreground)', delay: '120ms' },
  { left: '38%', x: '-10px', r: '260deg', color: 'var(--color-success-foreground)', delay: '60ms' },
  { left: '52%', x: '20px', r: '-220deg', color: 'var(--color-info-foreground)', delay: '180ms' },
  { left: '66%', x: '-16px', r: '180deg', color: 'var(--color-primary)', delay: '90ms' },
  { left: '78%', x: '12px', r: '-240deg', color: 'var(--color-success-foreground)', delay: '30ms' },
  { left: '90%', x: '-12px', r: '210deg', color: 'var(--color-warning-foreground)', delay: '150ms' },
] as const;

function Confetti() {
  return (
    <span aria-hidden="true" className="cz-confetti pointer-events-none absolute inset-x-0 top-0 h-24">
      {CONFETTI.map((piece) => (
        <i
          key={piece.left}
          style={{ left: piece.left, background: piece.color, animationDelay: piece.delay, ['--cz-confetti-x' as string]: piece.x, ['--cz-confetti-r' as string]: piece.r }}
        />
      ))}
    </span>
  );
}
