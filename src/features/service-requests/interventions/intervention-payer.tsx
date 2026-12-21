import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert } from '@/components/ui/alert';
import { isFeatureEnabled } from '@/config/feature-flags';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { getProblemMessage } from '@/lib/api-errors';
import { cn } from '@/lib/utils';
import { useSetInterventionPayer } from '@/queries/use-service-requests';
import type { ServiceRequest, ServiceRequestPayer } from '@/types/service-request';
import { guestNeedsBooking, payerLocked, payerOf, payerProblemOf, PAYERS, statementMonth } from './intervention-payer-model';

interface PayerChoicesProps {
  value: ServiceRequestPayer;
  onChange: (payer: ServiceRequestPayer) => void;
  month: string;
  disabled?: boolean;
  guestDisabled?: boolean;
  note?: string;
  legendHidden?: boolean;
  testId: string;
}

export function PayerChoices({ value, onChange, month, disabled = false, guestDisabled = false, note, legendHidden = false, testId }: PayerChoicesProps) {
  const { t } = useTranslation();
  const name = useId();
  const noteId = `${name}-note`;
  const guestHintId = `${name}-guest`;

  return (
    <fieldset className="min-w-0 space-y-1" aria-describedby={note ? noteId : undefined} data-testid={testId}>
      <legend className={legendHidden ? 'sr-only' : 'mb-1 text-sm font-semibold'}>{t('interventions.payer.title')}</legend>
      {PAYERS.map((payer) => {
        const off = disabled || (payer === 'Guest' && guestDisabled);
        return (
          <label
            key={payer}
            className={cn(
              'flex min-h-11 items-center gap-3 rounded-md px-1 text-sm',
              off ? 'cursor-not-allowed text-foreground/60' : 'cursor-pointer',
            )}
          >
            <input
              type="radio"
              name={name}
              value={payer}
              checked={value === payer}
              disabled={off}
              onChange={() => onChange(payer)}
              aria-describedby={payer === 'Guest' && guestDisabled ? guestHintId : undefined}
              className="size-5 shrink-0 accent-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              data-testid={`${testId}-${payer}`}
            />
            <span className="min-w-0 break-words">
              {t(`interventions.payer.options.${payer}`, { month })}
              {payer === 'Guest' && guestDisabled ? (
                <span id={guestHintId} className="block text-xs text-foreground/70">
                  {t('interventions.payer.guestNeedsBooking')}
                </span>
              ) : null}
            </span>
          </label>
        );
      })}
      {note ? (
        <p id={noteId} className="text-xs text-foreground/70" data-testid={`${testId}-note`}>
          {note}
        </p>
      ) : null}
    </fieldset>
  );
}

interface InterventionPayerSectionProps {
  request: ServiceRequest;
  canEdit: boolean;
  longRent?: boolean;
  legendHidden?: boolean;
}

export function InterventionPayerSection(props: InterventionPayerSectionProps) {
  const { flags } = useFeatureFlags();
  return isFeatureEnabled(flags, 'interventionPayer') ? <PayerEditor {...props} /> : null;
}

function PayerEditor({ request, canEdit, longRent = false, legendHidden = false }: InterventionPayerSectionProps) {
  const { t, i18n } = useTranslation();
  const setPayer = useSetInterventionPayer(longRent);
  const [error, setError] = useState<string | null>(null);

  const locked = payerLocked(request);
  const shown = setPayer.isPending && setPayer.variables ? setPayer.variables.payer : payerOf(request);

  const choose = (payer: ServiceRequestPayer) => {
    if (payer === payerOf(request) || setPayer.isPending) return;
    setError(null);
    setPayer.mutate(
      { id: request.id, payer },
      {
        onError: (cause) => {
          const problem = payerProblemOf(cause);
          setError(problem ? t(`interventions.payer.errors.${problem}`) : (getProblemMessage(cause, t) ?? t('serviceRequest.actionFailed')));
        },
      },
    );
  };

  return (
    <section className="space-y-2" data-testid="intervention-payer">
      <PayerChoices
        value={shown}
        onChange={choose}
        month={statementMonth(request, i18n.language)}
        disabled={!canEdit || locked || setPayer.isPending}
        guestDisabled={guestNeedsBooking(request)}
        note={locked ? t('interventions.payer.locked') : undefined}
        legendHidden={legendHidden}
        testId="intervention-payer-choices"
      />
      {error ? (
        <Alert variant="danger" data-testid="intervention-payer-error">
          {error}
        </Alert>
      ) : null}
    </section>
  );
}
