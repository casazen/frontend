import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { AlertTriangle, CheckCircle2, RefreshCw, XCircle, type LucideIcon } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { ErrorState } from '@/components/shared/error-state';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { SkeletonLine } from '@/components/ui/skeleton';
import { getManifestEntry, hasEntryPermission, isEntryFeatureEnabled, type AppContextKey, type RouteManifestEntry } from '@/config/route-manifest';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { getNavLabel } from '@/lib/nav-labels';
import { cn } from '@/lib/utils';
import { usePlatformHealth } from '@/queries/use-platform-health';
import type { PlatformHealthCheck, PlatformHealthStatus } from '@/api/platform-health.api';
import { FlagsCard } from './components/platform-flags-card';
import { HealthGuidanceDialog } from './components/health-guidance-dialog';

const STATUS_VIEW: Record<PlatformHealthStatus, { icon: LucideIcon; className: string; labelKey: string }> = {
  healthy: { icon: CheckCircle2, className: 'bg-success-soft text-success-foreground ring-success-border', labelKey: 'admin.integrations.status.healthy' },
  degraded: { icon: AlertTriangle, className: 'bg-warning-soft text-warning-foreground ring-warning-border', labelKey: 'admin.integrations.status.degraded' },
  unhealthy: { icon: XCircle, className: 'bg-danger-soft text-danger-foreground ring-danger-border', labelKey: 'admin.integrations.status.unhealthy' },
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
    <span className={cn('inline-flex w-fit shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset', view.className)}>
      <Icon aria-hidden="true" className="size-3.5" />
      {t(view.labelKey)}
    </span>
  );
}

function HealthCard() {
  const { t } = useTranslation();
  const health = usePlatformHealth();
  const { flags } = useFeatureFlags();

  if (health.isError && !health.data) {
    return <ErrorState title={t('admin.integrations.health.loadError')} error={health.error} onRetry={() => void health.refetch()} testId="admin-integrations-health-error" />;
  }

  return (
    <Card data-testid="admin-integrations-health">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <CardTitle>{t('admin.integrations.health.title')}</CardTitle>
          <p className="text-sm text-muted-foreground">{t(flags.staffConsole ? 'admin.integrations.health.description' : 'admin.integrations.health.interval')}</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void health.refetch()} disabled={health.isFetching}>
          <RefreshCw aria-hidden="true" className={cn('size-4', health.isFetching && 'animate-spin')} />
          {t('admin.integrations.health.refresh')}
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        {health.isLoading || !health.data ? (
          <SkeletonLine lines={6} label={t('admin.integrations.health.loading')} />
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <span className="font-medium">{t('admin.integrations.health.overall')}</span>
              <HealthBadge status={health.data.status} />
              {health.data.commit ? (
                <span className="text-muted-foreground">{t('admin.integrations.health.commit', { commit: health.data.commit.slice(0, 7) })}</span>
              ) : null}
            </div>
            <ul className="divide-y rounded-xl border">
              {health.data.checks.map((check) => (
                <li key={check.name} className="flex flex-col gap-2 px-4 py-3 lg:flex-row lg:items-start lg:justify-between lg:gap-4">
                  <div className="min-w-0 space-y-0.5">
                    <p className="font-medium">{checkLabel(check, t)}</p>
                    {check.description && check.status !== 'healthy' ? (
                      <details className="text-sm text-muted-foreground">
                        <summary className="w-fit cursor-pointer rounded py-1 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
                          {t('admin.integrations.health.details')}
                        </summary>
                        <p className="pb-1 leading-relaxed [overflow-wrap:anywhere]">{check.description}</p>
                      </details>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 lg:shrink-0 lg:justify-end">
                    <HealthBadge status={check.status} />
                    {flags.staffConsole && (
                      <HealthGuidanceDialog
                        check={check}
                        label={checkLabel(check, t)}
                        onCheck={async () => {
                          const updated = await health.refetch();
                          return updated.isError ? undefined : updated.data?.checks.find((item) => item.name === check.name);
                        }}
                      />
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </CardContent>
    </Card>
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
    <Card data-testid="admin-integrations-operations">
      <CardHeader className="space-y-1">
        <CardTitle>{t('admin.integrations.operations.title')}</CardTitle>
        <p className="text-sm text-muted-foreground">{t('admin.integrations.operations.description')}</p>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-2">
        <Button asChild variant="outline" size="sm">
          <Link to="/app/admin?otaStatus=failed">{t('admin.dashboard.ota.title')}</Link>
        </Button>
        {links.map((entry) => (
          <Button key={entry.path} asChild variant="outline" size="sm">
            <Link to={entry.path}>{getNavLabel(entry, t)}</Link>
          </Button>
        ))}
      </CardContent>
    </Card>
  );
}

export function AdminIntegrationsPage() {
  const { t } = useTranslation();
  return (
    <div className="space-y-6" data-testid="admin-integrations-page">
      <PageHeader title={t('nav.adminIntegrations')} description={t('admin.integrations.description')} crumbs="auto" />
      <HealthCard />
      <OperationsCard />
      <FlagsCard />
    </div>
  );
}
