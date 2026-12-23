import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/badge';
import type { DomainVerificationStatus } from '@/types/domain.types';
import { getDomainState, type DomainState } from './domain-state';

interface DomainStatusBadgeProps {
  status: DomainVerificationStatus;
  detail?: string | null;
}

const VARIANTS: Record<DomainState, 'success' | 'warning' | 'secondary' | 'destructive'> = {
  verified: 'success',
  waitingDns: 'warning',
  activating: 'secondary',
  failed: 'destructive',
};

export function DomainStatusBadge({ status, detail }: DomainStatusBadgeProps) {
  const { t } = useTranslation();
  const state = getDomainState(status, detail);

  return (
    <Badge variant={VARIANTS[state]} className="rounded-full" data-testid="domain-status-badge" data-state={state}>
      {t(`domain.state.${state}`)}
    </Badge>
  );
}
