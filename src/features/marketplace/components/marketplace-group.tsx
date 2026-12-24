import { useId, type ReactNode } from 'react';
import { Plug, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import type { MarketplaceGroupId } from '@/types';
import { usePropertyConnectionJourney } from '../lib/use-property-connection-journey';
import { MarketplaceList } from './marketplace-list';
import { MarketplaceNotice, MarketplaceProblem } from './marketplace-notice';

const GROUP_TEST_ID: Record<MarketplaceGroupId, string> = {
  subscriptionAddons: 'marketplace-group-subscriptionAddons',
  salesChannels: 'marketplace-group-salesChannels',
  connectedTools: 'marketplace-group-connectedTools',
  channelManagerFunctions: 'marketplace-group-channelManagerFunctions',
  homeServices: 'marketplace-suppliers-section',
  partners: 'marketplace-partners-section',
};

/** The action stays on the line of the title on a computer; on a phone it comes after the list. */
export function MarketplaceGroup({ id, action, children }: { id: MarketplaceGroupId; action?: ReactNode; children: ReactNode }) {
  const { t } = useTranslation();
  const titleId = useId();
  const isPhone = useMediaQuery(PHONE_QUERY);

  return (
    <section id={`catalog-${id}`} aria-labelledby={titleId} className="min-w-0 scroll-mt-4 space-y-2.5" data-testid={GROUP_TEST_ID[id]}>
      <div className="flex flex-wrap items-center gap-2 max-md:pt-1">
        <h2 id={titleId} className="min-w-0 flex-1 text-[19px] font-semibold leading-snug text-(--ink-800) max-md:text-xs max-md:uppercase max-md:tracking-[0.04em] max-md:text-muted-foreground">
          {t(`marketplace.groups.${id}.title`)}
        </h2>
        {isPhone ? null : action}
      </div>
      <p className="text-sm text-foreground/75 max-md:sr-only">{t(`marketplace.groups.${id}.description`)}</p>
      {children}
      {isPhone ? action : null}
    </section>
  );
}

export function MarketplaceCards({ children, testId }: { children: ReactNode; testId?: string }) {
  const isPhone = useMediaQuery(PHONE_QUERY);
  if (isPhone) return <MarketplaceList testId={testId}>{children}</MarketplaceList>;
  return (
    <ul role="list" data-testid={testId} className="grid list-none gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
      {children}
    </ul>
  );
}

/** Instead of the cards of a group that waits for the channel manager: why there are none, and the page where it is connected. */
export function ChannelManagerOffNote({ groupId }: { groupId: MarketplaceGroupId }) {
  const { t } = useTranslation();
  const journey = usePropertyConnectionJourney();

  return (
    <MarketplaceNotice
      tone="neutral"
      icon={Plug}
      testId={`marketplace-octorate-off-${groupId}`}
      action={
        <Button asChild variant="outline" size="sm">
          <Link to={journey()}>{t('activationJourney.openPreparation')}</Link>
        </Button>
      }
    >
      {t('marketplace.groups.octorateOff')}
    </MarketplaceNotice>
  );
}

export function MarketplaceGroupError({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();

  return (
    <MarketplaceProblem
      title={t('marketplace.groups.loadError')}
      action={
        <Button type="button" size="sm" variant="outline" onClick={onRetry}>
          <RefreshCw aria-hidden="true" className="size-4" />
          {t('shared.errorState.retry')}
        </Button>
      }
    />
  );
}
