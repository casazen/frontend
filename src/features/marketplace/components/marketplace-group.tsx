import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PlainSection } from '@/components/shared/calm';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import type { MarketplaceGroupId } from '@/types';
import { usePropertyConnectionJourney } from '../lib/use-property-connection-journey';

const GROUP_TEST_ID: Record<MarketplaceGroupId, string> = {
  subscriptionAddons: 'marketplace-group-subscriptionAddons',
  salesChannels: 'marketplace-group-salesChannels',
  connectedTools: 'marketplace-group-connectedTools',
  channelManagerFunctions: 'marketplace-group-channelManagerFunctions',
  homeServices: 'marketplace-suppliers-section',
  partners: 'marketplace-partners-section',
};

export function MarketplaceGroup({ id, children }: { id: MarketplaceGroupId; children: ReactNode }) {
  const { t } = useTranslation();

  const compact = id !== 'homeServices' && id !== 'subscriptionAddons';
  return (
    <PlainSection id={`catalog-${id}`} tabIndex={-1} className="scroll-mt-4 rounded-lg focus-visible:outline-2 focus-visible:outline-ring" title={t(`marketplace.groups.${id}.title`)} data-testid={GROUP_TEST_ID[id]}>
      <p className={compact ? 'sr-only' : 'text-sm text-foreground/70'}>{t(`marketplace.groups.${id}.description`)}</p>
      {children}
    </PlainSection>
  );
}

export function MarketplaceCards({ children, rows = false }: { children: ReactNode; rows?: boolean }) {
  return (
    <ul role="list" className={rows ? 'min-w-0 list-none divide-y divide-border rounded-lg border border-border bg-card' : 'grid list-none gap-3 pt-2 sm:grid-cols-2 xl:grid-cols-3'}>
      {children}
    </ul>
  );
}

/** Instead of the cards of a group that waits for the channel manager: why there are none, and the page where it is connected. */
export function ChannelManagerOffNote({ groupId }: { groupId: MarketplaceGroupId }) {
  const { t } = useTranslation();
  const journey = usePropertyConnectionJourney();

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2" data-testid={`marketplace-octorate-off-${groupId}`}>
      <p className="min-w-0 flex-1 text-sm">{t('marketplace.groups.octorateOff')}</p>
      <Button asChild variant="outline" size="sm">
        <Link to={journey()}>{t('activationJourney.openPreparation')}</Link>
      </Button>
    </div>
  );
}

export function MarketplaceGroupError({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();

  return (
    <Alert
      variant="danger"
      className="mt-2"
      action={
        <Button type="button" size="sm" variant="outline" onClick={onRetry}>
          {t('shared.errorState.retry')}
        </Button>
      }
    >
      {t('marketplace.groups.loadError')}
    </Alert>
  );
}
