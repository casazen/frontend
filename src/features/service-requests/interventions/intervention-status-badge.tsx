import { useTranslation } from 'react-i18next';
import { StatusBadge } from '@/components/shared/status/status-badge';
import type { ServiceRequest } from '@/types/service-request';
import { OUTCOME_TONE, paymentOutcomeOf } from '../payment-outcome';
import { closedWithRefund } from '../refund-closure';

export function InterventionStatusBadge({ request }: { request: ServiceRequest }) {
  const { t } = useTranslation();
  const outcome = paymentOutcomeOf(request);
  if (outcome) {
    return (
      <StatusBadge
        kind="request"
        status={request.status}
        tone={OUTCOME_TONE[outcome]}
        label={t(`interventions.outcome.${outcome}`)}
        data-outcome={outcome}
      />
    );
  }
  return <StatusBadge kind="request" status={request.status} label={closedWithRefund(request) ? t('serviceDispute.closedWithRefund') : undefined} />;
}
