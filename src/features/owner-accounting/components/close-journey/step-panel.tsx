import { useEffect, useRef, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, Lightbulb, ShieldAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { HelpTip } from '@/components/ui/help-tip';
import { Button } from '@/components/ui/button';
import { JOURNEY_STEPS, type JourneyStepId } from '../../close-journey-model';
import { StepArt } from './step-art';

interface StepPanelProps {
  step: JourneyStepId;
  onSelect: (step: JourneyStepId) => void;
  focusOnChange: boolean;
  children: ReactNode;
}

const GUIDE_ANCHOR: Record<JourneyStepId, string> = {
  check: 'controllare-il-mese-e-risolvere-le-anomalie',
  statements: 'approvare-e-pubblicare-un-rendiconto',
  settle: 'registrare-il-pagamento-a-un-proprietario',
  tax: 'versare-la-ritenuta-con-il-modello-f24',
};

export function StepPanel({ step, onSelect, focusOnChange, children }: StepPanelProps) {
  const { t } = useTranslation();
  const index = JOURNEY_STEPS.indexOf(step);
  const previous = index > 0 ? JOURNEY_STEPS[index - 1] : null;
  const next = index < JOURNEY_STEPS.length - 1 ? JOURNEY_STEPS[index + 1] : null;
  const heading = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (focusOnChange) heading.current?.focus({ preventScroll: false });
  }, [step, focusOnChange]);

  return (
    <section key={step} aria-labelledby={`journey-panel-${step}-title`} className="cz-step-in min-w-0 space-y-6 rounded-2xl border bg-card p-4 sm:p-6" data-testid={`journey-panel-${step}`}>
      <header className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-start">
        <StepArt step={step} />
        <div className="min-w-0 flex-1 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-primary-text">{t('ownerAccounting.journey.position', { index: index + 1, total: JOURNEY_STEPS.length })}</p>
          <div className="flex items-start gap-2">
            <h2 ref={heading} tabIndex={-1} id={`journey-panel-${step}-title`} className="min-w-0 break-words text-xl font-semibold leading-snug outline-none">
              {t(`ownerAccounting.journey.steps.${step}.title`)}
            </h2>
            <HelpTip
              title={t(`ownerAccounting.journey.steps.${step}.title`)}
              learnMoreHref={`/guida/chiusura-mensile.html#${GUIDE_ANCHOR[step]}`}
              learnMoreLabel={t('manual.open')}
              className="mt-0.5"
            >
              {t(`ownerAccounting.journey.steps.${step}.more`)}
            </HelpTip>
          </div>
          <ul role="list" className="grid gap-1.5 text-sm">
            <li className="flex items-start gap-2" data-testid="journey-why">
              <Lightbulb className="mt-0.5 size-4 shrink-0 text-warning-foreground" aria-hidden="true" />
              <span className="min-w-0 break-words">
                <span className="font-semibold">{t('ownerAccounting.journey.why')}</span> {t(`ownerAccounting.journey.steps.${step}.why`)}
              </span>
            </li>
            <li className="flex items-start gap-2 text-foreground/80" data-testid="journey-careful">
              <ShieldAlert className="mt-0.5 size-4 shrink-0 text-primary-text" aria-hidden="true" />
              <span className="min-w-0 break-words">{t(`ownerAccounting.journey.steps.${step}.careful`)}</span>
            </li>
          </ul>
        </div>
      </header>

      <div className="min-w-0">{children}</div>

      <footer className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
        {previous ? (
          <Button type="button" variant="ghost" size="sm" onClick={() => onSelect(previous)} data-testid="journey-back">
            <ArrowLeft className="size-4" aria-hidden="true" />
            {t('ownerAccounting.journey.back', { step: t(`ownerAccounting.journey.steps.${previous}.label`) })}
          </Button>
        ) : (
          <span />
        )}
        {next ? (
          <Button type="button" variant="outline" size="sm" onClick={() => onSelect(next)} data-testid="journey-next">
            {t('ownerAccounting.journey.next', { step: t(`ownerAccounting.journey.steps.${next}.label`) })}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Button>
        ) : null}
      </footer>
    </section>
  );
}
