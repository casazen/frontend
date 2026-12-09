import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import type { useSubmitGuestCheckIn } from '@/queries/use-checkin';
import { STEP_CONSENTS, STEP_IDENTITY, STEP_SCAN } from '../lib/checkin-steps';
import type { useIdentityVerification } from '../use-identity-verification';

export function CheckInStepActions({ steps, stepIndex, current, identity, taxPaying, taxBlocksNext, goToStep, goNext, submitCheckIn, consentsGiven, detailsPending }: {
  steps: readonly number[];
  stepIndex: number;
  current: number;
  identity: ReturnType<typeof useIdentityVerification>;
  taxPaying: boolean;
  taxBlocksNext: boolean;
  goToStep: (step: number) => void;
  goNext: () => Promise<void>;
  submitCheckIn: ReturnType<typeof useSubmitGuestCheckIn>;
  consentsGiven: boolean;
  detailsPending: boolean;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap items-stretch justify-end gap-3 border-t pt-4">
      {stepIndex > 0 && <Button type="button" variant="outline" className="mr-auto h-auto min-h-11 whitespace-normal py-2" onClick={() => goToStep(steps[stepIndex - 1])} disabled={identity.busy || taxPaying}>
        <ChevronLeft className="mr-1 h-4 w-4" />{t('checkin.back')}
      </Button>}
      {stepIndex < steps.length - 1 ? (
        <Button
          className="h-auto min-h-11 flex-1 whitespace-normal py-2 sm:flex-none sm:min-w-32"
          key="checkin-next"
          type="button"
          onClick={goNext}
          disabled={(current === STEP_IDENTITY && (!identity.concluded || identity.busy)) || (current === STEP_CONSENTS && !consentsGiven) || taxBlocksNext || taxPaying || detailsPending}
          data-testid="checkin-next"
        >
          {t(current === STEP_SCAN ? 'checkin.confirmAndContinue' : 'checkin.next')}<ChevronRight className="ml-1 h-4 w-4" />
        </Button>
      ) : (
        <Button
          className="h-auto min-h-11 flex-1 whitespace-normal py-2 sm:flex-none sm:min-w-32"
          key="checkin-submit"
          type="submit"
          disabled={submitCheckIn.isPending || !consentsGiven || (current === STEP_IDENTITY && (!identity.concluded || identity.busy))}
          aria-describedby={consentsGiven ? undefined : 'checkin-submit-hint'}
          data-testid="checkin-submit"
        >
          {submitCheckIn.isPending ? t('checkin.saving') : t('checkin.submit')}
        </Button>
      )}
    </div>
  );
}
