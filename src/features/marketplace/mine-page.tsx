import { useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Loader2, Plug } from 'lucide-react';
import { PlainSection } from '@/components/shared/calm';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { useMarketplaceActive, useMarketplaceHealth } from '@/queries/use-marketplace';
import { ActiveIntegrationCard, BuiltInIntegrationCard } from './components/active-integration-card';
import { IntegrationHealthPanel } from './components/integration-health-panel';
import { MarketplaceEntryDrawer } from './components/marketplace-entry-drawer';
import { MarketplaceFrame } from './components/marketplace-frame';
import { UsedProvidersList } from './components/used-providers-list';
import { buildActiveRows, fixPathOf, goesThroughConnector, mayManageKind, rowHasProblem } from './lib/active-model';
import { marketplaceReturnTarget } from './lib/marketplace-entry';
import { MARKETPLACE_PATH } from './lib/marketplace-paths';
import { useIntegrations } from './lib/use-integrations';

const GRID = 'grid list-none gap-3 sm:grid-cols-2 xl:grid-cols-3';

/**
 * Attivi (MKT-01, MKT-04, NF-54, NF-57): what the host has on, in one page: the integrations (the channels, the functions of the license and the partners the server lists,
 * and CasaZen's own calendars and card payments) with where each stands, the health of the connections, and the CasaZen suppliers already asked for a job. With nothing on it says so
 * and leads to Scopri. A read that failed is said, never shown as an empty tab or as «all fine».
 */
export function MarketplaceMinePage() {
  const { t } = useTranslation();

  return (
    <MarketplaceFrame
      section="mine"
      title={t('marketplace.mine.title')}
      description={t('marketplace.mine.description')}
      crumbs={[{ label: t('marketplace.title'), to: MARKETPLACE_PATH }, { label: t('marketplace.mine.title') }]}
    >
      <ActiveTab />
      {/* The detail card of an integration (the one of a row): open while the address has `?entry=`, so that it can be shared. */}
      <MarketplaceEntryDrawer />
    </MarketplaceFrame>
  );
}

function ActiveTab() {
  const { t } = useTranslation();
  const location = useLocation();
  const { hasPermission } = useWorkspace();
  const connectorOn = useFeatureFlags().flags.octorateConnector;
  const builtIns = useIntegrations();
  const active = useMarketplaceActive(undefined);
  const canReadHealth = connectorOn && hasPermission('short-rent', 'ota.read');
  const health = useMarketplaceHealth(undefined, canReadHealth);

  const healthItems = canReadHealth && !health.isError && health.data?.outcome === 'items' ? health.data.items : null;
  const activeData = active.isError ? undefined : active.data;
  const rows = useMemo(
    () => {
      if (!activeData) return [];
      const visible = activeData.integrations.filter(({ kind }) => kind !== 'Tool' && (connectorOn || !goesThroughConnector(kind)));
      return buildActiveRows(visible, healthItems);
    },
    [activeData, connectorOn, healthItems],
  );
  const providers = activeData?.providers ?? [];
  const builtInActive = builtIns.filter((integration) => integration.status === 'active');
  const builtInReading = builtIns.some((integration) => integration.status === 'loading');
  const builtInsUnread = builtIns.filter((integration) => integration.status === 'unknown');

  const mayFix = (kind: string) => mayManageKind(kind, hasPermission, connectorOn);
  const returnTo = marketplaceReturnTarget(location);

  if ((active.isPending || builtInReading) && rows.length === 0 && builtInActive.length === 0) {
    return (
      <p className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground" role="status">
        <Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />
        {t('marketplace.loading')}
      </p>
    );
  }

  if (!active.isPending && !active.isError && rows.length === 0 && providers.length === 0 && builtInActive.length === 0 && !builtInReading && builtInsUnread.length === 0) {
    return (
      <EmptyState
        icon={Plug}
        title={t('marketplace.mine.emptyTitle')}
        description={t('marketplace.mine.emptyHint')}
        action={{ label: t('marketplace.mine.discover'), href: MARKETPLACE_PATH }}
        className="py-8"
      />
    );
  }

  return (
    <div className="min-w-0 space-y-8">
      {canReadHealth ? <IntegrationHealthPanel query={health} mayFix={mayFix} /> : null}

      <PlainSection title={t('marketplace.mine.integrations.title')} data-testid="marketplace-active-section" data-guide="resume">
        {builtInActive.length + rows.length > 0 ? (
          <ul role="list" className={GRID} data-testid="marketplace-active-integrations">
            {builtInActive.map((integration) => (
              <BuiltInIntegrationCard key={integration.id} integration={integration} />
            ))}
            {rows.map((row) => (
              <ActiveIntegrationCard key={row.key} row={row} fixTo={rowHasProblem(row) && mayFix(row.kind) ? fixPathOf(row, returnTo) : null} mayManage={mayFix(row.kind)} />
            ))}
          </ul>
        ) : null}
        {builtInsUnread.length > 0 ? (
          <ErrorState
            testId="marketplace-builtins-error"
            title={t('marketplace.mine.integrations.builtInsLoadError')}
            onRetry={() => builtInsUnread.forEach((integration) => integration.reload?.())}
          />
        ) : null}
        {active.isPending ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status" data-testid="marketplace-active-loading">
            <Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />
            {t('marketplace.loading')}
          </p>
        ) : null}
        {active.isError ? (
          <ErrorState testId="marketplace-active-error" title={t('marketplace.mine.integrations.loadError')} error={active.error} onRetry={() => void active.refetch()} />
        ) : null}
      </PlainSection>

      {providers.length > 0 ? (
        <PlainSection title={t('marketplace.mine.providers.title')} data-testid="marketplace-providers-section">
          <p className="text-sm text-foreground/70">{t('marketplace.mine.providers.description')}</p>
          <UsedProvidersList providers={providers} />
        </PlainSection>
      ) : null}
    </div>
  );
}
