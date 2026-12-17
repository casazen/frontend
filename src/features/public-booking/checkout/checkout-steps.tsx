import { useTranslation } from 'react-i18next';
import { CalendarDays, Check, ContactRound, CreditCard } from 'lucide-react';
import type { CheckoutStep } from '@/features/public-booking/checkout/checkout-model';
import '@/features/public-booking/checkout/checkout.css';

const STEP_ICONS = { 1: CalendarDays, 2: ContactRound, 3: CreditCard } as const;
const STEPS: readonly CheckoutStep[] = [1, 2, 3];

type StepState = 'done' | 'now' | 'todo';

function stateOf(number: CheckoutStep, step: CheckoutStep): StepState {
  if (number < step) return 'done';
  if (number === step) return 'now';
  return 'todo';
}

interface CheckoutStepsProps {
  step: CheckoutStep;
  canGoBack: boolean;
  request: boolean;
  onGo: (step: CheckoutStep) => void;
}

export function CheckoutSteps({ step, canGoBack, onGo, request }: CheckoutStepsProps) {
  const { t } = useTranslation();
  const labelFor = (number: CheckoutStep) =>
    request && number === 3 ? t('publicCheckout.titles.step3Request') : t(`publicCheckout.steps.step${number}`);

  return (
    <nav className="co-steps" aria-label={t('publicCheckout.steps.label')} data-testid="checkout-steps">
      <ol className="co-steps__list">
        {STEPS.map((number) => {
          const state = stateOf(number, step);
          const Icon = state === 'done' ? Check : STEP_ICONS[number];
          const label = labelFor(number);
          const inner = (
            <>
              <span className="co-steps__n" aria-hidden="true">
                <Icon />
              </span>
              <span className="co-steps__label">{label}</span>
              {state === 'done' ? <span className="sr-only"> ({t('publicCheckout.steps.done')})</span> : null}
            </>
          );
          return (
            <li key={number} className={`co-steps__item is-${state}`}>
              {state === 'done' && canGoBack ? (
                <button type="button" className="co-steps__a" onClick={() => onGo(number)} data-testid={`checkout-step-${number}`}>
                  {inner}
                </button>
              ) : (
                <span className="co-steps__a" aria-current={state === 'now' ? 'step' : undefined} data-testid={`checkout-step-${number}`}>
                  {inner}
                </span>
              )}
            </li>
          );
        })}
      </ol>
      <div className="co-steps__phone">
        <p>
          <strong>{t('publicCheckout.steps.phone', { step })}</strong> · {labelFor(step)}
        </p>
        <span className="co-steps__bar" aria-hidden="true">
          <i style={{ ['--co-progress' as string]: `${Math.round((step / 3) * 100)}%` }} />
        </span>
      </div>
    </nav>
  );
}
