import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ChevronRight, Search } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import { BrandLogo } from '@/components/shared/brand-logo';
import { ErrorState } from '@/components/shared/error-state';
import { Monogram } from '@/components/shared/monogram';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SkeletonCard } from '@/components/ui/skeleton';
import {
  MARKETPLACE_MINE_PATH,
  marketplaceActivationPath,
  marketplaceHref,
} from '@/features/marketplace/lib/marketplace-paths';
import { propertyActivationServicesApi, type ActivationServicesState } from '@/api/property-activation.api';
import { AssistRequestButton } from '@/features/onboarding/components/assist-request-button';
import { OCTORATE_CONNECT_PATH } from '@/features/integrations/octorate/octorate-callback';
import { PropertyPreparationFacts } from '@/features/integrations/octorate/property-preparation-facts';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { httpsUrlOrNull } from '@/features/marketplace/lib/marketplace-entry';
import { readMarketplaceReturnTo, withReturnTo } from '@/features/marketplace/lib/return-to';
import { translateErrorCode } from '@/lib/api-errors';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { usePropertyConnections, type PropertyConnectionState } from '@/queries/use-property-connections';
import { useMarketplaceCatalog } from '@/queries/use-marketplace';
import { SHORT_PROPERTIES_OVERVIEW, useProperties } from '@/queries/use-properties';
import type { Property } from '@/types/property.types';
import { PropertyThumb } from './components/property-thumb';
import { OctorateSyncChecklist } from './octorate-sync-checklist';
import { PropertyActivationServices } from './property-activation-services';
import { PropertyImportReview } from './property-import-review';
import { propertyPath, propertyTabPath, propertyWizardPath } from './properties-paths';

interface PropertyJourneyProps {
  property: Property;
  canEditProperty: boolean;
  canReadCatalog: boolean;
  canConnectChannels: boolean;
  linkedProperties: ReadonlySet<string>;
}

function propertyConnectionLabel(state: PropertyConnectionState) {
  if (state.associationStatus === 'Linked' && state.synced) return 'activationJourney.connectionList.ready';
  if (state.associationStatus === 'Linked') return 'activationJourney.connectionList.linked';
  if (state.associationStatus === 'NeedsRoom') return 'activationJourney.connectionList.room';
  if (state.preparationReason === 'LicensePending') return 'activationJourney.connectionList.licensePending';
  if (state.preparationStatus === 'Ready' || state.preparationStatus === 'NeedsReview' || state.preparationReason === 'AccessRefused') {
    return 'activationJourney.connectionList.review';
  }
  return state.preparationStatus ? 'activationJourney.connectionList.pending' : 'activationJourney.connectionList.unlinked';
}

function PropertyConnectionStatus({ state, propertyId, canConnect, returnTo }: {
  state: ActivationServicesState; propertyId: string; canConnect: boolean; returnTo: string;
}) {
  const { t, i18n } = useTranslation();
  const linked = state.associationStatus === 'Linked';
  const needsRoom = state.associationStatus === 'NeedsRoom';
  const staff = state.managedByStaff || !!state.preparationStatus;
  const phase = linked ? 'Linked' : needsRoom ? 'NeedsRoom'
    : state.preparationStatus === 'Ready' ? 'NeedsReview'
    : state.preparationStatus === 'WaitingForLicense' && state.preparationReason ? 'created' : state.preparationStatus ?? 'NotStarted';
  const { flags } = useFeatureFlags();
  const canStart = canConnect && !linked && state.associationStatus != null;
  const wizardPath = marketplaceHref(OCTORATE_CONNECT_PATH, propertyId, { scenario: 'onOctorate' });
  return (
    <section className="space-y-2 border-t pt-4" aria-labelledby="property-connection-heading">
      <h3 id="property-connection-heading" className="font-semibold">{t('activationJourney.preparation.title')}</h3>
      <div role="status" className="space-y-1">
        <p>{t(linked && state.sync ? `activationJourney.sync.${state.sync.ready ? 'ready' : 'inProgress'}` : `activationJourney.preparation.${phase}`)}</p>
        {!linked && state.preparationReason && (
          <p className="text-sm">{t(`octorate.connect.staffPreparation.reasons.${state.preparationReason}`)}</p>
        )}
        {!linked && state.preparationReason === 'LicensePending' && <PropertyPreparationFacts evidence={state} />}
        {!linked && staff && state.preparationStatus && state.preparationReason !== 'LicensePending' && (
          <p className="text-sm text-muted-foreground">{t('activationJourney.preparation.staffPending')}</p>
        )}
        {state.lastCheckedAt && (
          <p className="text-sm text-muted-foreground">{t('activationJourney.preparation.lastCheck', {
            time: formatRomeDateTime(state.lastCheckedAt, i18n.language, { dateStyle: 'short', timeStyle: 'short' }),
          })}</p>
        )}
      </div>
      {state.sync && <OctorateSyncChecklist sync={state.sync} />}
      {canStart && !state.preparationStatus && flags.octorateOnboarding && (
        <AssistRequestButton part="octorateConnection" context="part" propertyId={propertyId} />
      )}
      {canStart && !staff && (
        <Button asChild variant="outline" className="min-h-11">
          <Link to={withReturnTo(wizardPath, returnTo)}>
            {t(needsRoom ? 'activationJourney.preparation.chooseRoom' : 'activationJourney.preparation.haveAccount')}
          </Link>
        </Button>
      )}
    </section>
  );
}

function PropertyJourney({ property, canEditProperty, canReadCatalog, canConnectChannels, linkedProperties }: PropertyJourneyProps) {
  const { t } = useTranslation();
  const { pathname, search } = useLocation();
  const service = useQuery({
    queryKey: ['property-activation-services', property.id],
    queryFn: () => propertyActivationServicesApi.detail(property.id),
    staleTime: 0,
    refetchOnWindowFocus: 'always',
    refetchInterval: ({ state }) => (state.data?.preparationStatus && state.data.preparationStatus !== 'Ready')
      || (state.data?.sync && !state.data.sync.ready) ? 30_000 : false,
  });
  const catalog = useMarketplaceCatalog(property.id, { enabled: canReadCatalog });
  const linked = service.data?.associationStatus === 'Linked';
  const connected = linked && (service.data?.sync?.ready ?? true);
  const previousLink = useRef(linked);
  const { refetch: refreshCatalog } = catalog;
  useEffect(() => {
    if (linked && !previousLink.current && canReadCatalog) void refreshCatalog();
    previousLink.current = linked;
  }, [linked, canReadCatalog, refreshCatalog]);
  const journeyParams = new URLSearchParams(search);
  journeyParams.delete('returnTo');
  const journeyPath = pathname + '?' + journeyParams.toString();
  const origin = readMarketplaceReturnTo(search);
  function portalPath(channel: { kind: string; code: string }) {
    const target = marketplaceActivationPath(channel.kind, channel.code);
    if (origin) {
      const source = new URL(origin, window.location.origin);
      if (source.pathname === target && source.searchParams.get('propertyId') === property.id) return origin;
    }
    return withReturnTo(marketplaceHref(target, property.id), journeyPath);
  }
  const reviewPath = canEditProperty && property.siteVisibility !== 'Published'
    ? withReturnTo(`${propertyWizardPath(property.id)}&prepareStructure=1`, pathname + search)
    : propertyPath(property.id);
  const channels = catalog.data?.groups.find((group) => group.id === 'salesChannels')?.entries ?? [];
  const [portalSearch, setPortalSearch] = useState('');
  const channelQuery = portalSearch.trim().toLocaleLowerCase();
  const matchingChannels = channels.filter((channel) => channel.name.toLocaleLowerCase().includes(channelQuery));
  const status = property.siteVisibility === 'Published'
    ? 'published'
    : property.lifecycleStatus === 'NeedsAttention' ? 'needsAttention' : 'readyForReview';

  return (
    <section aria-label={property.name} className="min-w-0 space-y-5 rounded-xl border bg-card p-4 sm:p-6">
      <div className="flex items-center gap-4 rounded-xl bg-muted/50 p-3">
        <PropertyThumb hideFallback photoUrls={property.photoUrls} className="size-16 rounded-lg" />
        <div>
        <h2 className="break-words text-xl font-semibold">{property.name}</h2>
        <p className="text-sm text-muted-foreground">{property.city}</p>
        </div>
      </div>

      {service.data ? (
        <PropertyConnectionStatus state={service.data} propertyId={property.id} canConnect={canConnectChannels} returnTo={pathname + search} />
      ) : service.isPending ? <SkeletonCard lines={2} /> : (
        <ErrorState title={t('activationJourney.services.loadError')} error={service.error} onRetry={() => void service.refetch()} />
      )}

      <div className="space-y-3 border-t pt-4">
        <h3 className="font-semibold">{t('activationJourney.reviewTitle')}</h3>
        <p className="text-sm text-muted-foreground">{t(`activationJourney.${status}`)}</p>
        <PropertyImportReview propertyId={property.id} canEdit={canEditProperty} />
        <Button asChild variant="outline" className="min-h-11">
          <Link to={reviewPath}>
            {t(canEditProperty && status !== 'published' ? 'activationJourney.review' : 'activationJourney.openProperty')}
          </Link>
        </Button>
      </div>

      {canReadCatalog && (
        <div className="space-y-3 border-t pt-4">
          <h3 className="font-semibold">{t('activationJourney.channels')}</h3>
          {canConnectChannels && (
            <p className="text-sm text-muted-foreground">{t(connected ? 'activationJourney.channelsIntro.ready' : 'activationJourney.channelsIntro.waiting')}</p>
          )}
          {channels.length > 0 && (
            <Input type="search" value={portalSearch} onChange={(event) => setPortalSearch(event.target.value)}
              aria-label={t('activationJourney.searchChannels')} placeholder={t('activationJourney.searchChannels')} className="min-h-11" />
          )}
          {catalog.isPending ? <SkeletonCard lines={2} /> : catalog.isError ? (
            <ErrorState title={t('activationJourney.channelsError')} error={catalog.error} onRetry={() => void catalog.refetch()} />
          ) : matchingChannels.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('activationJourney.noChannels')}</p>
          ) : (
            <ul className="divide-y">
              {matchingChannels.map((channel) => (
                <li key={channel.code} className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2">
                  <div className="flex min-w-0 items-center gap-3">
                    <BrandLogo
                      brand={channel.name}
                      src={httpsUrlOrNull(channel.logoUrl)}
                      fallback={<Monogram name={channel.name} className="h-7 w-16 rounded-md text-xs" />}
                    />
                    <div className="min-w-0">
                      <p className="break-words font-medium">{channel.name}</p>
                      <p className="text-sm text-muted-foreground">{t(`activationJourney.channelStatus.${!channel.canActivate && channel.status === 'NotActive' ? 'Unavailable' : channel.status}`)}</p>
                      {channel.status !== 'Active' && !channel.connectByPropertyId ? (
                        <p className="text-sm text-muted-foreground">{t('activationJourney.staffChannel')}</p>
                      ) : channel.reason === 'octorate_not_connected' ? (
                        <p className="text-sm text-muted-foreground">{t('activationJourney.connectionPreparation')}</p>
                      ) : channel.reason && channel.status === 'NotActive' && !channel.canActivate ? (
                        <p className="text-sm text-muted-foreground">{translateErrorCode(channel.reason, t)}</p>
                      ) : null}
                    </div>
                  </div>
                  {connected && canConnectChannels && channel.connectByPropertyId && (channel.status === 'Pending' || channel.status === 'ToFix' || (channel.canActivate && channel.status === 'NotActive')) && (
                    <Button asChild size="sm" variant="outline" className="min-h-11">
                      <Link to={portalPath(channel)}
                        aria-label={t('activationJourney.openChannel', { name: channel.name })}>
                        {t(channel.status === 'NotActive' ? 'activationJourney.connect' : 'activationJourney.resume')}
                      </Link>
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" className="min-h-11">
              <Link to={propertyTabPath(property.id, 'ical')}>{t('nav.channels')}</Link>
            </Button>
            <Button asChild variant="outline" className="min-h-11">
              <Link to={marketplaceHref(MARKETPLACE_MINE_PATH, property.id)}>{t('activationJourney.integrations')}</Link>
            </Button>
          </div>
        </div>
      )}
      {service.data && <PropertyActivationServices state={service.data} propertyId={property.id} channels={channels} canSetPortals={canConnectChannels} linkedProperties={linkedProperties} canRequestHelp={canEditProperty} />}
    </section>
  );
}

export function PropertyActivationPage() {
  const { t, i18n } = useTranslation();
  const { hasPermission } = useWorkspace();
  const { flags } = useFeatureFlags();
  const properties = useProperties(SHORT_PROPERTIES_OVERVIEW, { fresh: true });
  const connections = usePropertyConnections({ enabled: flags.octorateConnector });
  const states = new Map(connections.data?.map(row => [row.propertyId, row]));
  const linkedProperties = new Set(connections.data?.filter(row => row.associationStatus === 'Linked').map(row => row.propertyId));
  const [params, setParams] = useSearchParams();
  const { key: locationKey } = useLocation();
  const search = useRef<HTMLInputElement>(null);
  const firstResult = useRef<HTMLAnchorElement>(null);
  const returnTo = readMarketplaceReturnTo(params.toString());
  const routeQuery = params.get('q') ?? '';
  const [pendingSearch, setPendingSearch] = useState<{ locationKey: string; value: string }>();
  const query = pendingSearch?.locationKey === locationKey ? pendingSearch.value : routeQuery;
  const selected = properties.data?.find((property) => property.id === params.get('propertyId'));
  const match = query.trim().toLocaleLowerCase(i18n.language);
  const visible = properties.data?.filter((property) =>
    `${property.name} ${property.city}`.toLocaleLowerCase(i18n.language).includes(match)) ?? [];

  useEffect(() => {
    function openSearch(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k' && search.current?.getClientRects().length) {
        event.preventDefault();
        event.stopImmediatePropagation();
        search.current.focus();
      }
    }
    window.addEventListener('keydown', openSearch, true);
    return () => window.removeEventListener('keydown', openSearch, true);
  }, []);

  function paramsFor(propertyId = '', queryValue = query) {
    const next = new URLSearchParams(params);
    if (propertyId) next.set('propertyId', propertyId);
    else next.delete('propertyId');
    if (queryValue) next.set('q', queryValue);
    else next.delete('q');
    return { search: next.toString() };
  }

  return (
    <AppShell>
      <div className="min-w-0 space-y-6">
        <PageHeader title={t('activationJourney.title')} description={t('activationJourney.description')} />
        {returnTo && (
          <Button asChild variant="outline" className="min-h-11">
            <Link to={returnTo}><ArrowLeft aria-hidden="true" />{t('activationJourney.returnToSetup')}</Link>
          </Button>
        )}
        {properties.isPending ? <SkeletonCard lines={3} /> : properties.isError ? (
          <ErrorState title={t('activationJourney.propertiesError')} error={properties.error} onRetry={() => void properties.refetch()} />
        ) : (
          <div className="grid gap-5 lg:grid-cols-[minmax(16rem,1fr)_minmax(0,2fr)]">
            <section className={selected ? 'hidden min-w-0 space-y-3 lg:block' : 'min-w-0 space-y-3'}>
              <h2 className="font-semibold">{t('activationJourney.properties')}</h2>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-3 size-5 text-muted-foreground" aria-hidden="true" />
                <Input ref={search} type="search" value={query} maxLength={150} className="min-h-11 pl-10"
                  aria-label={t('activationJourney.search')} placeholder={t('activationJourney.search')}
                  onChange={(event) => {
                    const value = event.target.value;
                    setPendingSearch({ locationKey, value });
                    setParams(paramsFor(params.get('propertyId') ?? '', value).search, { replace: true });
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'ArrowDown') {
                      event.preventDefault();
                      firstResult.current?.focus();
                    }
                    if (event.key === 'Enter') firstResult.current?.click();
                  }} />
              </div>
              {visible.length === 0 ? <p className="text-sm text-muted-foreground">{t('activationJourney.noResults')}</p> : (
                <ul className="divide-y rounded-xl border bg-card">
                  {visible.map((property, index) => (
                    <li key={property.id}>
                      <Link ref={index === 0 ? firstResult : undefined} to={paramsFor(property.id)}
                        aria-current={selected?.id === property.id ? 'true' : undefined}
                        onKeyDown={(event) => {
                          if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
                          event.preventDefault();
                          const row = event.currentTarget.parentElement;
                          const target = event.key === 'ArrowDown' ? row?.nextElementSibling : row?.previousElementSibling;
                          if (target) target.querySelector('a')?.focus();
                          else if (event.key === 'ArrowUp') search.current?.focus();
                        }}
                        className="flex min-h-11 items-center justify-between gap-3 rounded-lg p-3 hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-[-2px] aria-current:bg-muted">
                        <PropertyThumb hideFallback photoUrls={property.photoUrls} className="size-10" />
                        <span className="min-w-0 flex-1 break-words">
                          <span className="block font-medium">{property.name}</span>
                          <span className="block text-sm text-muted-foreground">{property.city}</span>
                          {states.has(property.id) && <span className="block text-sm">{t(propertyConnectionLabel(states.get(property.id)!))}</span>}
                        </span>
                        <ChevronRight className="size-4 shrink-0" aria-hidden="true" />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            {selected ? (
              <div className="min-w-0 space-y-3">
                <Button asChild variant="ghost" className="min-h-11 lg:hidden">
                  <Link to={paramsFor()}><ArrowLeft aria-hidden="true" />{t('activationJourney.back')}</Link>
                </Button>
                <PropertyJourney key={selected.id} property={selected}
                  linkedProperties={linkedProperties} canEditProperty={hasPermission('short-rent', 'property.write')}
                  canReadCatalog={hasPermission('short-rent', 'booking.read')}
                  canConnectChannels={flags.octorateConnector && hasPermission('short-rent', 'ota.write')} />
              </div>
            ) : (
              <p className="hidden self-start rounded-xl border bg-muted p-6 text-sm text-muted-foreground lg:block">
                {t('activationJourney.selectProperty')}
              </p>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
