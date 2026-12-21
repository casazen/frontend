import {
  Building2, ChevronDown, ChevronRight, CreditCard, Receipt, RefreshCw, Users,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { AdminOtaReport } from './admin-ota-report';
import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/components/layout/page-header';
import { ErrorState } from '@/components/shared/error-state';
import { Button } from '@/components/ui/button';
import { useStaffAccess } from './use-staff-access';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { useAdminOverview } from '@/queries/use-admin';
import type { AdminOverview } from '@/types';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { AdminKpiCard } from './components/admin-kpi-card';
import { StaffDashboardPanels } from './components/staff-dashboard-panels';

const billing = '/app/admin/billing';
const workspaces = '/app/admin/workspaces';

interface StatusRow {
  label: string;
  count: number;
  to: string;
  color: string;
  priority?: number;
}

function StatusList({ title, rows }: { title: string; rows: StatusRow[] }) {
  const { i18n } = useTranslation();
  return (
    <section className="flex-1 py-3">
      <h2 className="mb-1 text-base font-semibold">
        {title}
      </h2>
      <ul className="divide-y">
        {rows.map(({ label, count, to, color }) => (
          <li key={to}>
            <Link to={to} className="-mx-2 flex min-h-11 items-center gap-3 px-2 py-2 text-sm outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
              <span className={cn('h-4 w-0.5 shrink-0', count ? color : 'bg-muted-foreground/40')} aria-hidden />
              <span className="flex-1">{label}</span>{' '}
              <span className="font-semibold tabular-nums">{count.toLocaleString(i18n.language)}</span>
              <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Overview({ stats }: { stats: AdminOverview }) {
  const { t, i18n } = useTranslation();
  const number = (value: number) => value.toLocaleString(i18n.language);
  const gross = stats.monthGrossEur.toLocaleString(i18n.language, { style: 'currency', currency: 'EUR' });
  const allowed = useStaffAccess();
  const { flags } = useFeatureFlags();
  const automatic: StatusRow[] = [
    { label: t('admin.billing.status.rejected'), count: stats.sdiRejected, to: billing + '?chip=rejected', color: 'bg-danger', priority: 1 },
    { label: t('admin.billing.status.review'), count: stats.sdiReview, to: billing + '?chip=review', color: 'bg-warning', priority: 2 },
    { label: t('admin.billing.status.ready'), count: stats.sdiReady, to: billing + '?chip=ready', color: 'bg-info' },
    { label: t('admin.billing.status.queued'), count: stats.sdiQueued, to: billing + '?chip=queued', color: 'bg-info' },
    { label: t('admin.billing.status.delivered'), count: stats.sdiDelivered, to: billing + '?chip=delivered', color: 'bg-success' },
  ];
  const invoices: StatusRow[] = [
    { label: t('admin.dashboard.failed'), count: stats.sdiFailed, to: billing + '?chip=failed', color: 'bg-danger', priority: 1 },
    { label: t('admin.dashboard.manual'), count: stats.sdiManualRequired, to: billing + '?chip=manual_required', color: 'bg-warning', priority: 2 },
    ...automatic.filter(({ count }) => count > 0),
    { label: t('admin.dashboard.pending'), count: stats.sdiPending, to: billing + '?chip=pending', color: 'bg-info' },
    { label: t('admin.dashboard.submitted'), count: stats.sdiSubmitted, to: billing + '?chip=submitted', color: 'bg-success' },
    { label: t('admin.dashboard.issued'), count: stats.sdiManualIssued, to: billing + '?chip=manual_issued', color: 'bg-primary' },
  ];
  const subscriptions: StatusRow[] = [
    { label: t('admin.dashboard.pastDue'), count: stats.pastDueSubscriptions, to: workspaces + '?f_subscriptionStatus=PastDue', color: 'bg-warning', priority: 2 },
    { label: t('admin.dashboard.unpaid'), count: stats.unpaidSubscriptions, to: workspaces + '?f_subscriptionStatus=Unpaid', color: 'bg-danger', priority: 1 },
    { label: t('admin.dashboard.trial'), count: stats.trialingSubscriptions, to: workspaces + '?f_subscriptionStatus=Trialing', color: 'bg-info' },
    { label: t('admin.dashboard.active'), count: stats.activeSubscriptions, to: workspaces + '?f_subscriptionStatus=Active', color: 'bg-success' },
  ];

  const review = { label: t('admin.dashboard.taxReview'), count: stats.taxReview, to: billing + '?f_taxReview=true', color: 'bg-warning' };
  const shortcuts = [
    { label: t('admin.staff.cinMissing'), to: '/app/admin/cin?cinStatus=missing' },
    { label: t('admin.staff.ota'), to: '/app/admin?otaStatus=failed' },
    { label: t('admin.staff.failedJobs'), to: '/app/admin/jobs?result=failed' },
  ].filter(row => allowed(row.to));
  const priorities = [
    ...invoices.filter(row => row.priority === 1),
    ...subscriptions.filter(row => row.priority), review,
    ...invoices.filter(row => row.priority === 2),
  ].filter(row => row.count > 0 && allowed(row.to));
  const other = (rows: StatusRow[]) => rows.filter(row => !priorities.includes(row) && allowed(row.to));
  const remaining = other([...invoices, review]);
  const plans = other(subscriptions);
  const overdue = stats.pastDueSubscriptions + stats.unpaidSubscriptions;
  return (
    <>
      <div className="grid gap-x-8 divide-y border-y lg:grid-cols-[1.2fr_1fr] lg:divide-x lg:divide-y-0">
        {priorities.length ? (
          <StatusList title={t('admin.staff.priority')} rows={priorities} />
        ) : <p className="px-2 py-4 text-sm text-muted-foreground">{t('admin.staff.clear')}</p>}
        <div className="lg:pl-6">
          {remaining.length > 0 && (
            <details className="group">
              <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-2 text-sm font-medium hover:underline">
                {t('admin.dashboard.invoices')}
                <span className="ml-auto">{number(stats.totalInvoices)}</span>
                <ChevronDown className="size-4 group-open:rotate-180" aria-hidden />
              </summary>
              <StatusList title={t('admin.staff.remaining')} rows={remaining} />
            </details>
          )}
          {plans.length > 0 && (
            <details className="group border-t">
              <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-2 text-sm font-medium hover:underline">
                {t('admin.dashboard.plans')}
                {overdue > 0 && <span className="ml-auto text-right text-xs font-normal text-muted-foreground">{t('admin.dashboard.overdue', { count: overdue })}</span>}
                <ChevronDown className="size-4 group-open:rotate-180" aria-hidden />
              </summary>
              <StatusList title={t('admin.staff.remaining')} rows={plans} />
            </details>
          )}
          {shortcuts.map(({ to, label }) => (
            <Link key={to} className="flex min-h-11 items-center justify-between border-t text-sm font-medium text-primary-text hover:underline" to={to}>
              {label} <ChevronRight className="size-4" aria-hidden />
            </Link>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 divide-x border-b pb-3 xl:grid-cols-4">
        <AdminKpiCard title={t('nav.users')} icon={Users} value={number(stats.totalUsers)}
          description={t('admin.dashboard.activeUsers', { value: number(stats.activeUsers) })} to="/app/admin/users" />
        <AdminKpiCard title={t('nav.adminWorkspaces')} icon={Building2} value={number(stats.totalWorkspaces)}
          description={t('admin.dashboard.activeWorkspaces', { value: number(stats.activeWorkspaces) })} to={workspaces} />
        <AdminKpiCard title={t('admin.dashboard.subscriptions')} icon={CreditCard} value={number(stats.activeSubscriptions)}
          description={t('admin.dashboard.inTrial', { value: number(stats.trialingSubscriptions) })} to={workspaces + '?f_subscriptionStatus=Active'} />
        <AdminKpiCard title={t('admin.dashboard.gross')} icon={Receipt} value={gross} highlight
          description={t('admin.dashboard.month', { count: stats.monthInvoices })} to={billing} />
      </div>
      {flags.staffConsole && <StaffDashboardPanels />}
    </>
  );
}

export function AdminDashboardPage() {
  const [params] = useSearchParams();
  const status = params.get('otaStatus');
  return status === 'failed' || status === 'neverSynced' || status === 'synced'
    ? <AdminOtaReport status={status} />
    : <PlatformOverview />;
}

function PlatformOverview() {
  const { t } = useTranslation();
  const { data, isPending, isRefetching, error, refetch } = useAdminOverview();
  return (
    <div className="space-y-5">
      <PageHeader
        title={t('admin.dashboard.title')}
        description={t('admin.dashboard.description')}
        action={
          <Button variant="outline" loading={isRefetching} disabled={isPending} onClick={() => void refetch()}>
            <RefreshCw className="size-4" aria-hidden />
            {t('admin.dashboard.refresh')}
          </Button>
        }
      />
      {isPending ? (
        <div role="status" className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          <span className="sr-only">{t('admin.dashboard.loading')}</span>
          {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-32" />)}
        </div>
      ) : error || !data || !Number.isFinite(data.monthGrossEur) ? (
        <ErrorState title={t('admin.dashboard.loadError')} error={error} onRetry={() => void refetch()} />
      ) : <Overview stats={data} />}
    </div>
  );
}
