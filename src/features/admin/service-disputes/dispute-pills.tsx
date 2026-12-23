import { useTranslation } from 'react-i18next';
import type { AdminServiceDispute } from '@/api/admin-service-disputes.api';
import { DeskPill } from '@/components/shared/desk/desk';
import { STAFF_DISPUTE_TONES, staffDisputeStateOf } from './dispute-state';

export function DisputePills({ dispute, withAi }: { dispute: AdminServiceDispute; withAi: boolean }) {
  const { t } = useTranslation();
  const state = staffDisputeStateOf(dispute);
  const byAi = withAi && dispute.ai?.decidedByAi === true && (state === 'ResolvedForCustomer' || state === 'ResolvedForSupplier');
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <DeskPill tone={STAFF_DISPUTE_TONES[state]} data-state={state} data-testid="service-dispute-state">
        {t(byAi ? `admin.serviceDisputes.statusAi.${state}` : `admin.serviceDisputes.status.${state}`)}
      </DeskPill>
      {dispute.overdue ? <DeskPill tone="danger">{t('admin.serviceDisputes.overdue')}</DeskPill> : null}
    </span>
  );
}
