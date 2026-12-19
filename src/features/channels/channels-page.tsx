import { useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { usePlanReturn } from '@/features/onboarding/plan-return';
import { CalendarDays, Copy } from 'lucide-react';
import { toast } from 'sonner';
import { propertyIcalApi } from '@/api/property-ical.api';
import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { Button } from '@/components/ui/button';
import { ManualHint } from '@/components/shared/manual-hint';
import { PropertyThumb } from '@/features/properties/components/property-thumb';
import { SkeletonCard, SkeletonLine } from '@/components/ui/skeleton';
import { ChannelManagerFunctionsSection } from '@/features/marketplace/functions/channel-manager-functions-section';
import { PROPERTIES_PATH } from '@/features/properties/properties-paths';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { useProperties } from '@/queries/use-properties';
import { useCalendarOverview, useSyncCalendarFeed } from '@/queries/use-property-ical';
import { CalendarRowItem } from './calendar-row';
import { buildCalendarRows, feedHealth, needsCheck, type FeedRow } from './lib/calendar-rows';
import { useNowDate } from '@/hooks/use-now';

export function ChannelsPage() {
  const { t } = useTranslation();
  const planReturn = usePlanReturn();
  const overview = useCalendarOverview();
  const { data: properties } = useProperties({ mode: 'short' });
  const { mutate: syncFeed, isPending: syncRequested, variables: syncVariables } = useSyncCalendarFeed();
  const { hasPermission } = useWorkspace();
  const tick = useNowDate();
  const { flags, isLoading: loadingFlags, isError: flagsError } = useFeatureFlags();
  const canWrite = hasPermission('short-rent', 'property.write');

  const data = overview.data;
  const now = useMemo(() => new Date(Math.max(tick.getTime(), overview.dataUpdatedAt)), [tick, overview.dataUpdatedAt]);
  const groups = useMemo(() => data?.properties.map(property => {
    const rows = buildCalendarRows({ ...data, properties: [property] });
    const priority = (row: typeof rows[number]) => Number(row.kind === 'feed' && !row.feed.deprecated &&
      needsCheck(feedHealth(row.feed, data.staleAfterMinutes, now)));
    rows.sort((a, b) => priority(b) - priority(a));
    return { property, rows, issues: rows.filter(priority).length };
  }).sort((a, b) => b.issues - a.issues) ?? [], [data, now]);
  const issues = groups.reduce((count, group) => count + group.issues, 0);
  const photosByProperty = useMemo(
    () => new Map((Array.isArray(properties) ? properties : []).map((property) => [property.id, property.photoUrls] as const)),
    [properties],
  );

  const handleSync = useCallback((row: FeedRow) => syncFeed({ propertyId: row.propertyId, feedId: row.feed.feedId }), [syncFeed]);

  const handleCopyLink = useCallback(
    async (row: { propertyId: string; exportUrl?: string | null }) => {
      try {
        const url = row.exportUrl ?? (await propertyIcalApi.getExportUrl(row.propertyId)).exportUrl;
        await navigator.clipboard.writeText(url);
        toast.success(t('ical.copied'), { description: t('ical.exportPrivate') });
      } catch {
        toast.error(t('channels.copyFailed'));
      }
    },
    [t],
  );

  return (
    <AppShell>
      <div className="space-y-6" data-testid="channels-page">
        <PageHeader title={t('channels.title')} description={data ? t('channels.frequency', { count: data.syncEveryMinutes }) : t('channels.description')}
          crumbs={planReturn ? [{ label: t('onboardingPlan.launch.backToPlan'), to: planReturn }, { label: t('channels.title') }] : undefined} />

        {overview.isError && !data ? (
          <ErrorState title={t('channels.loadError')} error={overview.error} onRetry={() => void overview.refetch()} testId="channels-error-state" />
        ) : !data ? (
          <div className="space-y-4">
            <SkeletonCard lines={3} label={t('channels.loading')} />
            <SkeletonLine lines={3} />
          </div>
        ) : groups.length === 0 ? (
          <EmptyState
            icon={CalendarDays}
            title={t('channels.emptyTitle')}
            description={t('channels.emptyDescription')}
            action={{ label: t('channels.toProperties'), href: PROPERTIES_PATH }}
          />
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm" data-testid="channels-intro">
              <p className="font-medium">{t('channels.reviewCount', { count: issues })}</p>
              <div className="flex items-center gap-1">
                <span>{t('channels.crossTitle')}</span>
                <ManualHint page="canali-channel-manager" anchor="evitare-le-doppie-prenotazioni-tra-portali-con-i-calendari-ical" title={t('channels.crossTitle')}>
                  <span className="block">{t('channels.help.ical')}</span>
                  {!loadingFlags && !flagsError && !flags.otaPartnerApi && (
                    <span className="block">{t('channels.help.noDirect')}</span>
                  )}
                  <Link to="/help/ical" className="inline-flex min-h-11 items-center text-primary underline underline-offset-4">
                    {t('ical.helpLink')}
                  </Link>
                  <span className="block">{t('channels.crossHint')}</span>
                </ManualHint>
              </div>
            </div>
            <div className="space-y-6" data-testid="channels-list">
              {groups.map(({ property, rows }) => (
                <section key={property.propertyId} aria-label={property.propertyName}>
                  {property.feeds.length > 0 && (
                    <h2 className="mb-2 flex items-center gap-2 break-words font-semibold">
                      <PropertyThumb photoUrls={photosByProperty.get(property.propertyId)} className="hidden size-9 rounded-md sm:flex" />
                      {property.propertyName}
                    </h2>
                  )}
                  <ul role="list" className="divide-y divide-border border-y bg-card">
                    {rows.map(row => (
                      <CalendarRowItem key={row.key} row={row} grouped photoUrls={photosByProperty.get(row.propertyId)}
                        staleAfterMinutes={data.staleAfterMinutes} now={now} canWrite={canWrite}
                        requested={row.kind === 'feed' && syncRequested && syncVariables?.feedId === row.feed.feedId}
                        onSync={handleSync} />
                    ))}
                    {(property.feeds.length > 0 || property.exportUrl) && (
                      <li className="flex flex-wrap items-center justify-between gap-2 px-4 py-3" data-testid="channels-export">
                        <div className="text-sm">
                          <strong>{t('channels.outbound')}</strong>
                          <p className="text-muted-foreground">{t('channels.exportHint')}</p>
                        </div>
                        {canWrite && (
                          <Button type="button" variant="ghost" size="sm" className="min-h-11" onClick={() => void handleCopyLink(property)}
                            aria-label={t('dashboard.row.actionFor', { action: t('channels.copyLink'), name: property.propertyName })} data-testid="channels-copy">
                            <Copy aria-hidden="true" className="mr-2 size-4" />
                            {t('channels.copyLink')}
                          </Button>
                        )}
                      </li>
                    )}
                  </ul>
                </section>
              ))}
            </div>
          </>
        )}
        <ChannelManagerFunctionsSection />
      </div>
    </AppShell>
  );
}
