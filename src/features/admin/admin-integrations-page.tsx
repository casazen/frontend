import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { Check, CircleHelp, RefreshCw, TriangleAlert, type LucideIcon } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { ErrorState } from '@/components/shared/error-state';
import { PanelSection } from '@/components/shared/panel-section';
import { Button } from '@/components/ui/button';
import { SkeletonLine } from '@/components/ui/skeleton';
import { getManifestEntry, hasEntryPermission, isEntryFeatureEnabled, type AppContextKey, type RouteManifestEntry } from '@/config/route-manifest';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { useWorkspace } from '@/hooks/use-workspace';
import { getNavLabel } from '@/lib/nav-labels';
import { cn } from '@/lib/utils';
import { usePlatformHealth } from '@/queries/use-platform-health';
import type { PlatformHealthCheck, PlatformHealthStatus } from '@/api/platform-health.api';
import { FlagsCard } from './components/platform-flags-card';
import { HealthGuidanceCard } from './components/health-guidance-card';

const STATUS_VIEW: Record<PlatformHealthStatus, { icon: LucideIcon; className: string; labelKey: string }> = {
  healthy: { icon: Check, className: 'bg-success-soft text-success-foreground border-success-border', labelKey: 'admin.integrations.status.healthy' },
  degraded: { icon: TriangleAlert, className: 'bg-warning-soft text-warning-foreground border-warning-border', labelKey: 'admin.integrations.status.degraded' },
  unhealthy: { icon: TriangleAlert, className: 'bg-danger-soft text-danger-foreground border-danger-border', labelKey: 'admin.integrations.status.unhealthy' },
};

// The keys are written out so that the i18n test finds a missing translation; a check the console does not know yet shows its own name.
const CHECK_LABEL_KEYS: Record<string, string> = {
  database: 'admin.integrations.checks.database',
  hangfire: 'admin.integrations.checks.hangfire',
  'db-connections': 'admin.integrations.checks.dbConnections',
  email: 'admin.integrations.checks.email',
  storage: 'admin.integrations.checks.storage',
  stripe: 'admin.integrations.checks.stripe',
  einvoicing: 'admin.integrations.checks.einvoicing',
  biometrics: 'admin.integrations.checks.biometrics',
  auth0: 'admin.integrations.checks.auth0',
  vercel: 'admin.integrations.checks.vercel',
  'api-url': 'admin.integrations.checks.apiUrl',
  legal: 'admin.integrations.checks.legal',
  social: 'admin.integrations.checks.social',
  comuni: 'admin.integrations.checks.comuni',
};

const OPERATION_PATHS = [
  '/app/admin/property-preparation',
  '/app/admin/onboarding-assist',
  '/app/admin/sdi-usage',
  '/app/admin/jobs',
];

function checkLabel(check: PlatformHealthCheck, t: TFunction): string {
  const key = CHECK_LABEL_KEYS[check.name];
  return key ? t(key) : check.name;
}

function HealthBadge({ status }: { status: PlatformHealthStatus }) {
  const { t } = useTranslation();
  const view = STATUS_VIEW[status] ?? STATUS_VIEW.unhealthy;
  const Icon = view.icon;
  return (
    <span className={cn('inline-flex w-fit shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-semibold', view.className)}>
      <Icon aria-hidden="true" className="size-3" />
      {t(view.labelKey)}
    </span>
  );
}

function HealthCard() {
  const { t } = useTranslation();
  const health = usePlatformHealth();
  const { flags } = useFeatureFlags();
  const isPhone = useMediaQuery(PHONE_QUERY);
  const [guide, setGuide] = useState<string | null>(null);
  const [all, setAll] = useState(false);

  const guideButton = (check: PlatformHealthCheck) => (
    <Button type="button" variant="ghost" size="sm" className="max-md:-my-2 max-md:h-11 max-md:px-0 max-md:text-xs max-md:font-normal max-md:text-muted-foreground pointer-coarse:min-h-11" aria-haspopup="dialog"
      aria-label={t('admin.integrations.guidance.forService', { service: checkLabel(check, t) })} onClick={() => setGuide(check.name)}>
      <CircleHelp className="size-4 max-md:hidden" aria-hidden="true" />
      {t('admin.integrations.guidance.action')}
    </Button>
  );

  if (health.isError && !health.data) {
    return <ErrorState title={t('admin.integrations.health.loadError')} error={health.error} onRetry={() => void health.refetch()} testId="admin-integrations-health-error" />;
  }

  const checks = health.data?.checks ?? [];
  const guided = flags.staffConsole ? checks.find((check) => check.name === guide) : undefined;
  // On a phone the services that ask for something come first and those that work are one tap away.
  const working = isPhone && !all ? checks.filter((check, index) => check.status === 'healthy' && index > 0) : [];
  const shown = checks.filter((check) => !working.includes(check));

  return (
    <>
      <PanelSection level={2} title={t('admin.integrations.health.title')} testId="admin-integrations-health">
        {health.isLoading || !health.data ? (
          <SkeletonLine lines={6} label={t('admin.integrations.health.loading')} />
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2 text-[13px]">
              <span>{t('admin.integrations.health.overall')}:</span>
              <HealthBadge status={health.data.status} />
              {health.data.commit ? (
                <span className="font-mono text-xs text-muted-foreground">{t('admin.integrations.health.commit', { commit: health.data.commit.slice(0, 7) })}</span>
              ) : null}
              <Button type="button" variant="outline" size="sm" className="ms-auto max-md:min-h-12 max-md:w-full pointer-coarse:min-h-11" onClick={() => void health.refetch()} disabled={health.isFetching}>
                <RefreshCw aria-hidden="true" className={cn('size-4', health.isFetching && 'animate-spin')} />
                {t('admin.integrations.health.refresh')}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground max-md:hidden">{t(flags.staffConsole ? 'admin.integrations.health.description' : 'admin.integrations.health.interval')}</p>
            <ul className="divide-y border-t max-md:rounded-lg max-md:border">
              {shown.map((check) => (
                <li key={check.name} className="flex min-h-10.5 items-center gap-3 py-1.5 text-sm max-md:min-h-14 max-md:px-3">
                  <div className="min-w-0 flex-1">
                    <p className="max-md:font-semibold">{checkLabel(check, t)}</p>
                    {!flags.staffConsole && check.description && check.status !== 'healthy' ? (
                      <details className="text-muted-foreground">
                        <summary className="w-fit cursor-pointer rounded py-1 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
                          {t('admin.integrations.health.details')}
                        </summary>
                        <p className="pb-1 leading-relaxed [overflow-wrap:anywhere]">{check.description}</p>
                      </details>
                    ) : null}
                    {isPhone && flags.staffConsole && check.status !== 'healthy' ? guideButton(check) : null}
                  </div>
                  <HealthBadge status={check.status} />
                  {!isPhone && flags.staffConsole && check.status !== 'healthy' ? guideButton(check) : null}
                </li>
              ))}
              {working.length > 0 && (
                <li>
                  <button type="button" className="min-h-14 w-full px-3 text-start text-sm font-semibold text-primary-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring" onClick={() => setAll(true)}>
                    {t('admin.integrations.health.more', { count: working.length })}
                  </button>
                </li>
              )}
            </ul>
          </>
        )}
      </PanelSection>
      {guided && (
        <HealthGuidanceCard key={guided.name} check={guided} label={checkLabel(guided, t)} onClose={() => setGuide(null)}
          onCheck={async () => {
            const updated = await health.refetch();
            return updated.isError ? undefined : updated.data?.checks.find((item) => item.name === guided.name);
          }} />
      )}
    </>
  );
}

function OperationsCard() {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  const { flags } = useFeatureFlags();
  const permitted = (contextKey: AppContextKey, permission: string) => hasPermission(contextKey, permission);
  const links = OPERATION_PATHS.map((path) => getManifestEntry(path)).filter(
    (entry): entry is RouteManifestEntry => entry !== undefined && hasEntryPermission(entry, permitted) && isEntryFeatureEnabled(entry, flags),
  );
  if (links.length === 0) return null;

  return (
    <PanelSection level={2} title={t('admin.integrations.operations.title')} testId="admin-integrations-operations">
      <p className="text-[13px] text-muted-foreground max-md:hidden">{t('admin.integrations.operations.description')}</p>
      <ul className="list-disc space-y-0.5 ps-5 text-[13px] marker:text-foreground max-md:list-none max-md:ps-0">
        {[{ path: '/app/admin?otaStatus=failed', label: t('admin.dashboard.ota.title') }, ...links.map((entry) => ({ path: entry.path, label: getNavLabel(entry, t) }))].map(({ path, label }) => (
          <li key={path}><Link to={path} className="inline-flex items-center rounded-sm text-primary-text underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11">{label}</Link></li>
        ))}
      </ul>
    </PanelSection>
  );
}

export function AdminIntegrationsPage() {
  const { t } = useTranslation();
  return (
    <div className="space-y-5 max-md:space-y-3" data-testid="admin-integrations-page">
      <PageHeader title={t('nav.adminIntegrations')} description={t('admin.integrations.description')} crumbs="auto" />
      <HealthCard />
      <FlagsCard />
      <OperationsCard />
    </div>
  );
}
