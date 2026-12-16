import { ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import type { CloseJourney, JourneyStepId } from '../../close-journey-model';

interface JourneyHeroProps {
  journey: CloseJourney;
  periodName: string;
  selected: JourneyStepId;
  onGo: (step: JourneyStepId) => void;
}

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
      className="flex min-w-0 items-center justify-between gap-4 border-t pt-4"
      data-testid="close-readiness-hero"
      data-done={journey.allDone}
    >
      <div className="min-w-0 flex-1 space-y-1.5">
        <h2 id="journey-hero-title" className="flex items-start gap-2 break-words text-lg font-semibold leading-snug sm:text-xl" data-testid="journey-title">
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
      <span className="text-sm font-semibold tabular-nums" aria-label={t('ownerAccounting.journey.hero.progress', { percent: journey.percent })} role="img" data-testid="journey-percent">
        {journey.percent}%
      </span>
    </section>
  );
}
