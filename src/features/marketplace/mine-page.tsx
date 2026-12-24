import { useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Loader2, Plug, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { useMarketplaceActive, useMarketplaceHealth } from '@/queries/use-marketplace';
import { ActiveIntegrationRow, BuiltInIntegrationRow } from './components/active-integration-row';
import { ActiveIntegrationsTable } from './components/active-integrations-table';
import { IntegrationHealthPanel } from './components/integration-health-panel';
import { MarketplaceEntryDrawer } from './components/marketplace-entry-drawer';
import { MarketplaceFrame } from './components/marketplace-frame';
import { MarketplaceProblem } from './components/marketplace-notice';
import { MineCard } from './components/mine-card';
import { UsedProvidersList } from './components/used-providers-list';
import { buildActiveRows, fixPathOf, listedIntegrations, mayManageKind, rowHasProblem } from './lib/active-model';
import { marketplaceReturnTarget } from './lib/marketplace-entry';
import { MARKETPLACE_PATH } from './lib/marketplace-paths';
import { useIntegrations } from './lib/use-integrations';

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
    () => buildActiveRows(listedIntegrations(activeData?.integrations, connectorOn), healthItems),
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
      <div className="flex flex-col items-center gap-2 rounded-lg border bg-card px-4 py-8 text-center" data-testid="marketplace-mine-empty">
        <span aria-hidden="true" className="grid size-8 place-items-center rounded-md bg-primary-soft text-primary-text">
          <Plug className="size-4" />
        </span>
        <h2 className="font-semibold">{t('marketplace.mine.emptyTitle')}</h2>
        <p className="max-w-md text-[13px]">{t('marketplace.mine.emptyHint')}</p>
        <Button asChild size="sm">
          <Link to={MARKETPLACE_PATH}>{t('marketplace.mine.discover')}</Link>
        </Button>
      </div>
    );
  }

  return (
    <>
      {canReadHealth ? <IntegrationHealthPanel query={health} mayFix={mayFix} /> : null}

      <MineCard title={t('marketplace.mine.integrations.title')} phoneTitle={false} flush testId="marketplace-active-section" guide="resume">
        {builtInActive.length + rows.length > 0 ? (
          <ActiveIntegrationsTable>
            {rows.map((row) => (
              <ActiveIntegrationRow key={row.key} row={row} fixTo={rowHasProblem(row) && mayFix(row.kind) ? fixPathOf(row, returnTo) : null} mayManage={mayFix(row.kind)} />
            ))}
            {builtInActive.map((integration) => (
              <BuiltInIntegrationRow key={integration.id} integration={integration} />
            ))}
          </ActiveIntegrationsTable>
        ) : null}
        {builtInsUnread.length > 0 ? (
          <div className="md:px-5 md:pb-4">
            <MarketplaceProblem
              testId="marketplace-builtins-error"
              title={t('marketplace.mine.integrations.builtInsLoadError')}
              action={<Retry onClick={() => builtInsUnread.forEach((integration) => integration.reload?.())} />}
            />
          </div>
        ) : null}
        {active.isPending ? (
          <p className="flex items-center gap-2 text-[13px] text-muted-foreground md:px-5 md:pb-4" role="status" data-testid="marketplace-active-loading">
            <Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />
            {t('marketplace.loading')}
          </p>
        ) : null}
        {active.isError ? (
          <div className="md:px-5 md:pb-4">
            <MarketplaceProblem testId="marketplace-active-error" title={t('marketplace.mine.integrations.loadError')} action={<Retry onClick={() => void active.refetch()} />} />
          </div>
        ) : null}
      </MineCard>

      {providers.length > 0 ? (
        <MineCard title={t('marketplace.mine.providers.title')} description={t('marketplace.mine.providers.description')} testId="marketplace-providers-section">
          <UsedProvidersList providers={providers} />
        </MineCard>
      ) : null}
    </>
  );
}

function Retry({ onClick }: { onClick: () => void }) {
  const { t } = useTranslation();
  return (
    <Button type="button" variant="outline" size="sm" onClick={onClick}>
      <RefreshCw aria-hidden="true" className="size-4" />
      {t('shared.errorState.retry')}
    </Button>
  );
}
