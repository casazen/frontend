import {
  Building2, ChevronRight, CircleAlert, CreditCard, FileSearch, Receipt, RefreshCw, Users,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { AdminOtaReport } from './admin-ota-report';
import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/components/layout/page-header';
import { ErrorState } from '@/components/shared/error-state';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { useAdminOverview } from '@/queries/use-admin';
import type { AdminOverview } from '@/types';
import { AdminKpiCard } from './components/admin-kpi-card';

const billing = '/app/admin/billing';
const workspaces = '/app/admin/workspaces';

interface StatusRow {
  label: string;
  count: number;
  to: string;
  color: string;
}

function StatusList({ title, rows, total }: { title: string; rows: StatusRow[]; total?: number }) {
  const { i18n } = useTranslation();
  return (
    <section className="flex-1 p-4 sm:p-6">
      <h2 className="mb-4 flex items-center justify-between gap-2 text-lg font-semibold">
        {title}{' '}
        {total != null && <span className="text-base font-medium tabular-nums text-muted-foreground">{total.toLocaleString(i18n.language)}</span>}
      </h2>
      {total != null && total > 0 && (
        <div className="mb-3 flex h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
          {rows.map(({ to, count, color }) => (
            <span key={to} className={color} style={{ width: `${100 * count / total}%` }} />
          ))}
        </div>
      )}
      <ul className="divide-y">
        {rows.map(({ label, count, to, color }) => (
          <li key={to}>
            <Link to={to} className="-mx-2 flex min-h-12 items-center gap-3 rounded-lg px-2 py-2 text-sm outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
              <span className={cn('size-2.5 shrink-0 rounded-full', count ? color : 'bg-muted-foreground/40')} aria-hidden />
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
  const overdue = stats.pastDueSubscriptions + stats.unpaidSubscriptions;
  const automatic = [
    { label: t('admin.billing.status.rejected'), count: stats.sdiRejected, to: billing + '?chip=rejected', color: 'bg-danger' },
    { label: t('admin.billing.status.review'), count: stats.sdiReview, to: billing + '?chip=review', color: 'bg-warning' },
    { label: t('admin.billing.status.ready'), count: stats.sdiReady, to: billing + '?chip=ready', color: 'bg-info' },
    { label: t('admin.billing.status.queued'), count: stats.sdiQueued, to: billing + '?chip=queued', color: 'bg-info' },
    { label: t('admin.billing.status.delivered'), count: stats.sdiDelivered, to: billing + '?chip=delivered', color: 'bg-success' },
  ];
  const invoices = [
    ...automatic.filter(({ count }) => count > 0),
    { label: t('admin.dashboard.failed'), count: stats.sdiFailed, to: billing + '?chip=failed', color: 'bg-danger' },
    { label: t('admin.dashboard.manual'), count: stats.sdiManualRequired, to: billing + '?chip=manual_required', color: 'bg-warning' },
    { label: t('admin.dashboard.pending'), count: stats.sdiPending, to: billing + '?chip=pending', color: 'bg-info' },
    { label: t('admin.dashboard.submitted'), count: stats.sdiSubmitted, to: billing + '?chip=submitted', color: 'bg-success' },
    { label: t('admin.dashboard.issued'), count: stats.sdiManualIssued, to: billing + '?chip=manual_issued', color: 'bg-primary' },
  ];
  const subscriptions = [
    { label: t('admin.dashboard.pastDue'), count: stats.pastDueSubscriptions, to: workspaces + '?f_subscriptionStatus=PastDue', color: 'bg-warning' },
    { label: t('admin.dashboard.unpaid'), count: stats.unpaidSubscriptions, to: workspaces + '?f_subscriptionStatus=Unpaid', color: 'bg-danger' },
    { label: t('admin.dashboard.trial'), count: stats.trialingSubscriptions, to: workspaces + '?f_subscriptionStatus=Trialing', color: 'bg-info' },
    { label: t('admin.dashboard.active'), count: stats.activeSubscriptions, to: workspaces + '?f_subscriptionStatus=Active', color: 'bg-success' },
  ];

  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <AdminKpiCard title={t('nav.users')} icon={Users} value={number(stats.totalUsers)}
          description={t('admin.dashboard.activeUsers', { value: number(stats.activeUsers) })} to="/app/admin/users" />
        <AdminKpiCard title={t('nav.adminWorkspaces')} icon={Building2} value={number(stats.totalWorkspaces)}
          description={t('admin.dashboard.activeWorkspaces', { value: number(stats.activeWorkspaces) })} to={workspaces} />
        <AdminKpiCard title={t('admin.dashboard.subscriptions')} icon={CreditCard} value={number(stats.activeSubscriptions)}
          description={t('admin.dashboard.inTrial', { value: number(stats.trialingSubscriptions) })} to={workspaces + '?f_subscriptionStatus=Active'} />
        <AdminKpiCard title={t('admin.dashboard.gross')} icon={Receipt} value={gross} highlight
          description={t('admin.dashboard.month', { count: stats.monthInvoices })} to={billing} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="flex flex-col rounded-xl">
          <StatusList title={t('admin.dashboard.invoices')} rows={invoices} total={stats.totalInvoices} />
          <Link to={billing + '?f_taxReview=true'}
            className={cn('flex min-h-14 items-center gap-3 rounded-b-xl border-t px-4 py-3 text-sm font-medium outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring sm:px-6',
              stats.taxReview ? 'bg-warning-soft text-warning-foreground' : 'bg-muted/40')}>
            <FileSearch className="size-5 shrink-0" aria-hidden />
            <span className="flex-1">{t('admin.dashboard.taxReview')}</span>{' '}
            {number(stats.taxReview)}
            <ChevronRight className="size-4" aria-hidden />
          </Link>
        </Card>
        <Card className="flex flex-col rounded-xl">
          <StatusList title={t('admin.dashboard.plans')} rows={subscriptions} />
          <div className="space-y-3 border-t p-4 sm:px-6">
            {overdue > 0 && (
              <p className="flex items-start gap-2 text-sm text-warning-foreground">
                <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                {t('admin.dashboard.overdue', { count: overdue })}
              </p>
            )}
            <Button asChild variant="soft" block>
              <Link to={workspaces}>{t('admin.dashboard.manage')}<ChevronRight className="size-4" aria-hidden /></Link>
            </Button>
          </div>
        </Card>
      </div>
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
