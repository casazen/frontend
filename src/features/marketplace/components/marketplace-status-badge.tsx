import { AlertTriangle, Check, Clock, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { DeskPill } from '@/components/shared/desk/desk';
import type { StatusTone } from '@/lib/status-dictionary';
import { cn } from '@/lib/utils';
import type { MarketplaceCardStatus } from '@/types';

type BadgeStatus = MarketplaceCardStatus | 'Requested';

const CARD_LOOK: Record<BadgeStatus, { tone: StatusTone; Icon?: LucideIcon }> = {
  Active: { tone: 'success', Icon: Check },
  Pending: { tone: 'warning', Icon: Clock },
  Requested: { tone: 'info', Icon: Clock },
  ToFix: { tone: 'danger', Icon: AlertTriangle },
  NotActive: { tone: 'neutral' },
};

const ACTIVATION_LOOK: Record<BadgeStatus, { tone: StatusTone; label: string; Icon?: LucideIcon }> = {
  Active: { tone: 'success', label: 'marketplace.integrations.status.active' },
  Pending: { tone: 'info', label: 'marketplace.integrations.status.pending' },
  Requested: { tone: 'info', label: 'marketplace.status.Requested' },
  ToFix: { tone: 'danger', label: 'marketplace.status.ToFix', Icon: AlertTriangle },
  NotActive: { tone: 'neutral', label: 'marketplace.integrations.status.inactive' },
};

interface MarketplaceStatusBadgeProps {
  status: BadgeStatus;
  /** `activation`: the words of what the host has on («Attiva», «In verifica»), next to the name of an integration. */
  of?: 'card' | 'activation';
  className?: string;
  'data-testid'?: string;
}

export function MarketplaceStatusBadge({ status, of = 'card', className, 'data-testid': testId }: MarketplaceStatusBadgeProps) {
  const { t } = useTranslation();
  const look = of === 'activation' ? ACTIVATION_LOOK[status] : CARD_LOOK[status];
  if (!look) return null;
  const { Icon } = look;

  return (
    <DeskPill tone={look.tone} className={cn('shrink-0 gap-1 whitespace-nowrap', className)} data-testid={testId}>
      {Icon ? <Icon aria-hidden="true" className="size-3 shrink-0" /> : null}
      {t(of === 'activation' ? ACTIVATION_LOOK[status].label : `marketplace.status.${status}`)}
    </DeskPill>
  );
}
