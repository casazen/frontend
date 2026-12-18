import { useTranslation } from 'react-i18next';
import { AlertTriangle, CircleCheck, Scale } from 'lucide-react';
import { StatusPill } from '@/components/shared/status/status-pill';
import { isOpenServiceDispute, type ServiceDisputeSummary } from '@/types/service-dispute';
import { supplierDisputeLabel } from './supplier-dispute-label';

interface DisputeListBadgeProps {
  dispute: ServiceDisputeSummary | null | undefined;
  perspective: 'payer' | 'supplier';
}

// The payer sees that a report is open or closed; the supplier sees what is asked of it.
export function DisputeListBadge({ dispute, perspective }: DisputeListBadgeProps) {
  const { t, i18n } = useTranslation();
  if (!dispute) return null;
  const open = isOpenServiceDispute(dispute.status);

  if (perspective === 'payer') {
    return (
      <StatusPill tone={open ? 'warning' : 'neutral'} icon={open ? AlertTriangle : CircleCheck} data-testid="dispute-list-badge" data-status={dispute.status}>
        {t(open ? 'serviceDispute.badge.payerOpen' : 'serviceDispute.badge.payerClosed')}
      </StatusPill>
    );
  }
  const label = supplierDisputeLabel(dispute, t, i18n.language);
  if (!label) return null;
  return (
    <StatusPill tone={label.tone} icon={label.tone === 'danger' ? AlertTriangle : Scale} data-testid="dispute-list-badge" data-status={dispute.status}>
      {label.text}
    </StatusPill>
  );
}
