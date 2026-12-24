import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { SkeletonLine } from '@/components/ui/skeleton';
import { useMarketplaceCatalog } from '@/queries/use-marketplace';
import { useMarketplaceSuppliers } from '@/queries/use-service-requests';
import { useServiceCategories } from '@/queries/use-service-categories';
import type { MarketplaceGroupId } from '@/types';
import { SubscriptionAddonsGroup } from './addons/subscription-addons-group';
import { BuiltInEntryCard, MarketplaceEntryCard } from './components/marketplace-entry-card';
import { MarketplaceEntryDrawer } from './components/marketplace-entry-drawer';
import { MarketplaceFrame } from './components/marketplace-frame';
import { ChannelManagerOffNote, MarketplaceCards, MarketplaceGroup, MarketplaceGroupError } from './components/marketplace-group';
import { HomeServiceCard } from './components/home-service-card';
import { SuppliersError, SuppliersLoading } from './components/suppliers-state';
import { countByCategory } from './lib/category-groups';
import { splitMainChannels } from './lib/main-channels';
import { channelManagerAvailable, findMarketplaceGroup } from './lib/marketplace-entry';
import { useIntegrations, type IntegrationId } from './lib/use-integrations';
import { useSupplierPlace } from './lib/use-supplier-place';

const BUILT_IN_GROUP: Record<IntegrationId, MarketplaceGroupId> = { calendars: 'salesChannels', payments: 'connectedTools', whatsapp: 'connectedTools' };

export function MarketplacePage() {
  const { t } = useTranslation();
  return (
    <MarketplaceFrame section="discover" title={t('marketplace.title')} description={t('marketplace.description')}>
      <SalesChannelsGroup />
      <ConnectedToolsGroup />
      <PartnersGroup />
      <HomeServicesGroup />
      <SubscriptionAddonsGroup />
      <MarketplaceEntryDrawer />
    </MarketplaceFrame>
  );
}

function useBuiltInCards(group: MarketplaceGroupId) {
  return useIntegrations()
    .filter((integration) => BUILT_IN_GROUP[integration.id] === group)
    .map((integration) => <BuiltInEntryCard key={`built-in-${integration.id}`} integration={integration} />);
}

/**
 * The cards of the catalog, then CasaZen's own calendars. While the channel manager is not available or not connected the cards of the
 * catalog are replaced by a sentence and the way to connect it. The main channels show at once and the others behind «Visualizza altri»:
 * a channel that is active, pending or to fix is never hidden.
 */
function SalesChannelsGroup() {
  const { t } = useTranslation();
  const catalog = useMarketplaceCatalog(undefined);
  const calendars = useBuiltInCards('salesChannels');
  const [showAll, setShowAll] = useState(false);
  const data = catalog.data;
  const waiting = data !== undefined && !channelManagerAvailable(data);
  const entries = data && !waiting ? (findMarketplaceGroup(data, 'salesChannels')?.entries ?? []) : [];
  const { main, others } = splitMainChannels(entries, (entry) => entry.status !== 'NotActive');
  const cards = [
    ...(showAll ? [...main, ...others] : main).map((entry) => <MarketplaceEntryCard key={`${entry.kind}:${entry.code}`} entry={entry} />),
    ...calendars,
  ];

  return (
    <MarketplaceGroup
      id="salesChannels"
      action={
        others.length > 0 ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-primary-text max-md:min-h-11"
            aria-expanded={showAll}
            onClick={() => setShowAll((value) => !value)}
            data-testid="marketplace-group-salesChannels-show-more"
          >
            {showAll ? t('marketplace.groups.showLess') : t('marketplace.groups.showMore', { count: others.length })}
          </Button>
        ) : undefined
      }
    >
      {waiting ? <ChannelManagerOffNote groupId="salesChannels" /> : null}
      {cards.length > 0 ? <MarketplaceCards>{cards}</MarketplaceCards> : null}
      {catalog.isPending ? (
        <SkeletonLine lines={2} label={t('marketplace.loading')} />
      ) : !data ? (
        <MarketplaceGroupError onRetry={() => void catalog.refetch()} />
      ) : !waiting && cards.length === 0 ? (
        <p className="text-sm text-muted-foreground" data-testid="marketplace-group-salesChannels-empty">
          {t('marketplace.groups.empty')}
        </p>
      ) : null}
    </MarketplaceGroup>
  );
}

// The catalog's own connected tools are portals of the channel manager: only what CasaZen manages directly is offered here.
function ConnectedToolsGroup() {
  const catalog = useMarketplaceCatalog(undefined);
  const builtIn = useBuiltInCards('connectedTools');
  const tools = catalog.data && channelManagerAvailable(catalog.data) ? (findMarketplaceGroup(catalog.data, 'connectedTools')?.entries ?? []) : [];
  const cards = [...builtIn, ...tools.map((entry) => <MarketplaceEntryCard key={`${entry.kind}:${entry.code}`} entry={entry} />)];
  return cards.length > 0 ? (
    <MarketplaceGroup id="connectedTools">
      <MarketplaceCards>{cards}</MarketplaceCards>
    </MarketplaceGroup>
  ) : null;
}

function PartnersGroup() {
  const { t } = useTranslation();
  const catalog = useMarketplaceCatalog(undefined);
  const partners = findMarketplaceGroup(catalog.data, 'partners')?.entries ?? [];

  return (
    <MarketplaceGroup id="partners">
      {partners.length > 0 ? (
        <MarketplaceCards>
          {partners.map((partner) => (
            <MarketplaceEntryCard key={`${partner.kind}:${partner.code}`} entry={partner} />
          ))}
        </MarketplaceCards>
      ) : catalog.isPending ? (
        <SkeletonLine lines={2} label={t('marketplace.loading')} />
      ) : !catalog.data ? (
        <MarketplaceGroupError onRetry={() => void catalog.refetch()} />
      ) : (
        <p className="text-sm text-muted-foreground" data-testid="marketplace-partners-empty">
          {t('marketplace.groups.partners.empty')}
        </p>
      )}
    </MarketplaceGroup>
  );
}

function HomeServicesGroup() {
  const { t } = useTranslation();
  const suppliers = useMarketplaceSuppliers({ accountScope: true, includeTrusted: true });
  const categories = useServiceCategories();
  const catalog = useMarketplaceCatalog(undefined);
  const { place } = useSupplierPlace();
  const hasPartners = (findMarketplaceGroup(catalog.data, 'partners')?.entries.length ?? 0) > 0;
  const items = suppliers.data?.items ?? [];
  const counts = countByCategory(items);

  return (
    <MarketplaceGroup id="homeServices">
      {suppliers.isLoading || categories.isLoading ? (
        <SuppliersLoading />
      ) : suppliers.isError && !suppliers.data ? (
        <SuppliersError error={suppliers.error} onRetry={() => void suppliers.refetch()} />
      ) : categories.isError || !categories.data ? (
        <SuppliersError error={categories.error} onRetry={() => void categories.refetch()} />
      ) : (
        <>
          {items.length === 0 ? (
            <p className="text-sm text-muted-foreground" role="status" data-testid="marketplace-no-network">
              {t('marketplace.categories.none')}
              {hasPartners ? ` ${t('marketplace.noNetworkPartners')}` : null}
            </p>
          ) : null}
          <MarketplaceCards testId="marketplace-categories">
            {categories.data.map((category) => (
              <HomeServiceCard key={category} category={category} count={counts.get(category) ?? 0} place={place} />
            ))}
          </MarketplaceCards>
        </>
      )}
    </MarketplaceGroup>
  );
}
