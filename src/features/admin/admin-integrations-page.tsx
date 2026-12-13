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
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset', view.className)}>
      <Icon aria-hidden="true" className="size-3.5" />
      {t(view.labelKey)}
    </span>
  );
}

function HealthCard() {
  const { t } = useTranslation();
  const health = usePlatformHealth();

  if (health.isError && !health.data) {
    return <ErrorState title={t('admin.integrations.health.loadError')} error={health.error} onRetry={() => void health.refetch()} testId="admin-integrations-health-error" />;
  }

  return (
    <Card data-testid="admin-integrations-health">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <CardTitle>{t('admin.integrations.health.title')}</CardTitle>
          <p className="text-sm text-muted-foreground">{t('admin.integrations.health.description')}</p>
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
                <li key={check.name} className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                  <div className="min-w-0 space-y-0.5">
                    <p className="font-medium">{checkLabel(check, t)}</p>
                    {check.description && check.status !== 'healthy' ? (
                      <p className="break-words text-sm text-muted-foreground">{check.description}</p>
                    ) : null}
                  </div>
                  <HealthBadge status={check.status} />
                </li>
              ))}
            </ul>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function FlagsCard() {
  const { t } = useTranslation();
  const { flags, isLoading } = useFeatureFlags();
  const entries = Object.entries(flags ?? {}).sort(([a], [b]) => a.localeCompare(b));
  const enabled = entries.filter(([, on]) => on).length;

  return (
    <Card data-testid="admin-integrations-flags">
      <CardHeader className="space-y-1">
        <CardTitle>{t('admin.integrations.flags.title')}</CardTitle>
        <p className="text-sm text-muted-foreground">{t('admin.integrations.flags.description')}</p>
      </CardHeader>
      <CardContent className="space-y-3">
        {isLoading ? (
          <SkeletonLine lines={4} label={t('admin.integrations.flags.loading')} />
        ) : (
          <>
            <p className="text-sm">{t('admin.integrations.flags.summary', { enabled, total: entries.length })}</p>
            <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {entries.map(([name, on]) => (
                <li key={name} className="flex min-h-11 items-center justify-between gap-3 rounded-lg border px-3 py-2 text-sm">
                  <code className="min-w-0 break-all">{name}</code>
                  <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-xs font-medium', on ? 'bg-success-soft text-success-foreground' : 'bg-muted text-muted-foreground')}>
                    {on ? t('admin.integrations.flags.on') : t('admin.integrations.flags.off')}
                  </span>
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
