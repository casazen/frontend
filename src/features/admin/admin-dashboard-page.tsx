import type { ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Building2, ChevronDown, ChevronRight, CreditCard, RefreshCw, TriangleAlert, Users, Wallet,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { AdminBillingApi, type InvoiceState } from '@/api/admin-billing.api';
import { AdminOtaReport } from './admin-ota-report';
import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/components/layout/page-header';
import { ErrorState } from '@/components/shared/error-state';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useStaffAccess } from './use-staff-access';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { useAdminOverview } from '@/queries/use-admin';
import type { AdminOverview } from '@/types';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { usePageTitle } from '@/hooks/use-page-title';
import { AdminKpiCard } from './components/admin-kpi-card';
import { stateCount } from './lib/platform-invoice';
import { StaffDashboardPanels } from './components/staff-dashboard-panels';

const billing = '/app/admin/billing';
const REFINED = ['uncertain', 'non_delivery', 'sending', 'simulated'] as const;
const workspaces = '/app/admin/workspaces';

interface StatusRow {
  label: string;
  count: number;
  to: string;
  color: string;
  priority?: number;
}

const ROW = 'outline-none focus-visible:ring-2 focus-visible:ring-ring';

function StatusRows({ rows }: { rows: StatusRow[] }) {
  const { i18n } = useTranslation();
  return (
    <ul className="divide-y">
      {rows.map(({ label, count, to, color }) => (
        <li key={to}>
          <Link to={to} className={cn(ROW, '-mx-2 flex min-h-11 items-center gap-3 rounded px-2 py-1.5 text-sm transition-colors hover:bg-muted')}>
            <span className={cn('h-4 w-[3px] shrink-0 rounded-[1px]', count ? color : 'bg-muted-foreground/50')} aria-hidden />
            <span className="min-w-0 flex-1">{label}</span>{' '}
            <span className="font-bold tabular-nums">{count.toLocaleString(i18n.language)}</span>
            <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  );
}

function StatusGroup({ title, note, rows }: { title: string; note?: string; rows: StatusRow[] }) {
  const { t } = useTranslation();
  return (
    <details open className="group border-t first:border-t-0">
      <summary className={cn(ROW, 'flex min-h-12 cursor-pointer list-none items-center gap-2.5 rounded text-sm font-semibold [&::-webkit-details-marker]:hidden')}>
        {title}
        {note && <span className="ml-auto text-right text-[13px] font-medium text-muted-foreground">{note}</span>}
        <ChevronDown className={cn('size-4 shrink-0 group-open:rotate-180', !note && 'ml-auto')} aria-hidden />
      </summary>
      <p className="pb-1.5 pt-2.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t('admin.staff.remaining')}</p>
      <StatusRows rows={rows} />
    </details>
  );
}

function PhoneCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card className="flex flex-col gap-1 rounded-xl px-3.5 py-3">
      <h2 className="text-sm font-bold">{title}</h2>
      {children}
    </Card>
  );
}

function PhoneRows({ rows }: { rows: StatusRow[] }) {
  const { i18n } = useTranslation();
  return (
    <ul>
      {rows.map(({ label, count, to }) => (
        <li key={to}>
          <Link to={to} className={cn(ROW, 'flex min-h-11 items-center justify-between gap-3 rounded text-sm')}>
            <span className="text-muted-foreground">{label}</span>{' '}
            <span className="font-medium tabular-nums">{count.toLocaleString(i18n.language)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Overview({ stats }: { stats: AdminOverview }) {
  const { t, i18n } = useTranslation();
  const number = (value: number) => value.toLocaleString(i18n.language);
  const gross = stats.monthGrossEur.toLocaleString(i18n.language, { style: 'currency', currency: 'EUR' });
  const allowed = useStaffAccess();
  const { flags } = useFeatureFlags();
  const phone = useMediaQuery(PHONE_QUERY);
  // A row opens the register on that state: the number is the one its pill has there.
  const counts = useQuery({
    queryKey: ['admin', 'platform-invoices', 'counts', {}],
    queryFn: ({ signal }) => AdminBillingApi.counts({}, signal),
    enabled: flags.staffConsole && allowed(billing),
  });
  const inState = (state: InvoiceState, fallback: number) => counts.data ? stateCount(counts.data, state) : fallback;
  const automatic: StatusRow[] = [
    { label: t('admin.billing.status.rejected'), count: inState('rejected', stats.sdiRejected), to: billing + '?chip=rejected', color: 'bg-danger', priority: 1 },
    { label: t('admin.billing.status.review'), count: inState('review', stats.sdiReview), to: billing + '?chip=review', color: 'bg-warning', priority: 2 },
    { label: t('admin.billing.status.ready'), count: inState('ready', stats.sdiReady), to: billing + '?chip=ready', color: 'bg-info' },
    { label: t('admin.billing.status.queued'), count: inState('queued', stats.sdiQueued), to: billing + '?chip=queued', color: 'bg-info' },
    { label: t('admin.billing.status.delivered'), count: inState('delivered', stats.sdiDelivered), to: billing + '?chip=delivered', color: 'bg-success' },
    ...REFINED.map((state) => ({
      label: t(`admin.billing.status.${state}`), count: inState(state, 0), to: `${billing}?chip=${state}`,
      ...(state === 'uncertain' ? { color: 'bg-danger', priority: 1 as const } : { color: 'bg-info' }),
    })),
  ];
  const invoices: StatusRow[] = [
    { label: t('admin.dashboard.failed'), count: inState('failed', stats.sdiFailed), to: billing + '?chip=failed', color: 'bg-danger', priority: 1 },
    { label: t('admin.dashboard.manual'), count: inState('manual_required', stats.sdiManualRequired), to: billing + '?chip=manual_required', color: 'bg-warning', priority: 2 },
    ...automatic.filter(({ count }) => count > 0),
    { label: t('admin.dashboard.pending'), count: inState('pending', stats.sdiPending), to: billing + '?chip=pending', color: 'bg-info' },
    { label: t('admin.dashboard.submitted'), count: inState('submitted', stats.sdiSubmitted), to: billing + '?chip=submitted', color: 'bg-success' },
    { label: t('admin.dashboard.issued'), count: inState('manual_issued', stats.sdiManualIssued), to: billing + '?chip=manual_issued', color: 'bg-primary' },
  ];
  const subscriptions: StatusRow[] = [
    { label: t('admin.dashboard.unpaid'), count: stats.unpaidSubscriptions, to: workspaces + '?f_subscriptionStatus=Unpaid', color: 'bg-danger', priority: 1 },
    { label: t('admin.dashboard.pastDue'), count: stats.pastDueSubscriptions, to: workspaces + '?f_subscriptionStatus=PastDue', color: 'bg-warning', priority: 2 },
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
  const overdueNote = overdue > 0 ? t('admin.dashboard.overdue', { count: overdue }) : undefined;
  const kpis = (
    <div className="grid grid-cols-2 gap-2 md:gap-3 lg:grid-cols-4">
      <AdminKpiCard title={t('nav.users')} icon={Users} value={number(stats.totalUsers)} to="/app/admin/users"
        description={t('admin.dashboard.activeUsers', { value: number(stats.activeUsers) })}
        shortDescription={t('admin.dashboard.short.active', { value: number(stats.activeUsers) })} />
      <AdminKpiCard title={t('nav.adminWorkspaces')} icon={Building2} value={number(stats.totalWorkspaces)} to={workspaces}
        description={t('admin.dashboard.activeWorkspaces', { value: number(stats.activeWorkspaces) })}
        shortDescription={t('admin.dashboard.short.active', { value: number(stats.activeWorkspaces) })} />
      <AdminKpiCard title={t('admin.dashboard.subscriptions')} icon={CreditCard} value={number(stats.activeSubscriptions)} to={workspaces + '?f_subscriptionStatus=Active'}
        description={t('admin.dashboard.inTrial', { value: number(stats.trialingSubscriptions) })}
        shortDescription={t('admin.dashboard.short.trial', { value: number(stats.trialingSubscriptions) })} />
      <AdminKpiCard title={t('admin.dashboard.gross')} icon={Wallet} value={gross} highlight to={billing}
        shortValue={stats.monthGrossEur.toLocaleString(i18n.language, { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })}
        description={t('admin.dashboard.month', { count: stats.monthInvoices })}
        shortDescription={t('admin.dashboard.short.month', { count: stats.monthInvoices })} />
    </div>
  );
  const panels = flags.staffConsole && <StaffDashboardPanels />;

  if (phone) {
    return (
      <div className="flex flex-col gap-2.5" data-testid="staff-dashboard-phone">
        {kpis}
        <section className="flex flex-col gap-2.5">
          <h2 className="mt-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t('admin.staff.priority')}</h2>
          {priorities.length ? (
            <ul className="flex flex-col gap-2.5">
              {priorities.map(({ label, count, to }) => (
                <li key={to}>
                  <Link to={to} className={cn(ROW, 'flex min-h-13 items-center gap-2.5 rounded-xl border border-danger-border bg-danger-soft px-3 py-2 text-[13px] text-danger-foreground')}>
                    <TriangleAlert className="size-5 shrink-0" aria-hidden />
                    <span><b>{label} · {number(count)}</b> · {t(to.startsWith(billing) ? 'nav.adminBilling' : 'nav.adminWorkspaces')}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted-foreground">{t('admin.staff.clear')}</p>}
        </section>
        {remaining.length > 0 && (
          <PhoneCard title={`${t('admin.dashboard.invoices')} · ${number(stats.totalInvoices)}`}>
            <p className="text-xs text-muted-foreground">{t('admin.staff.remaining')}</p>
            <PhoneRows rows={remaining} />
          </PhoneCard>
        )}
        {plans.length > 0 && (
          <PhoneCard title={t('admin.dashboard.plans')}>
            <PhoneRows rows={plans} />
            {overdueNote && <p className="text-[13px]">{overdueNote}</p>}
          </PhoneCard>
        )}
        {shortcuts.length > 0 && (
          <PhoneCard title={t('admin.dashboard.shortcuts')}>
            {shortcuts.map(({ to, label }) => (
              <Link key={to} to={to} className={cn(ROW, 'flex min-h-11 items-center gap-1 rounded text-[13px] font-semibold text-primary-text')}>
                {label} <span aria-hidden="true">›</span>
              </Link>
            ))}
          </PhoneCard>
        )}
        {panels}
      </div>
    );
  }

  return (
    <>
      {kpis}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0 border-b px-5 py-4">
            <CardTitle className="text-base">{t('admin.staff.priority')}</CardTitle>
            {priorities.length > 0 && <span className="text-xs text-muted-foreground">{t('admin.dashboard.mostUrgent')}</span>}
          </CardHeader>
          <CardContent className="px-5 py-4">
            {priorities.length ? <StatusRows rows={priorities} /> : <p className="text-sm text-muted-foreground">{t('admin.staff.clear')}</p>}
          </CardContent>
        </Card>
        {(remaining.length > 0 || plans.length > 0 || shortcuts.length > 0) && (
          <Card>
            <CardContent className="px-5 pb-4 pt-1">
              {remaining.length > 0 && <StatusGroup title={t('admin.dashboard.invoices')} note={number(stats.totalInvoices)} rows={remaining} />}
              {plans.length > 0 && <StatusGroup title={t('admin.dashboard.plans')} note={overdueNote} rows={plans} />}
              {shortcuts.map(({ to, label }) => (
                <Link key={to} to={to} className={cn(ROW, 'flex min-h-11 items-center justify-between border-t text-sm font-semibold text-primary-text first:border-t-0 hover:underline')}>
                  {label} <ChevronRight className="size-4" aria-hidden />
                </Link>
              ))}
            </CardContent>
          </Card>
        )}
      </div>
      {panels}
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
  const phone = useMediaQuery(PHONE_QUERY);
  usePageTitle(t('admin.dashboard.title'));
  const refresh = (
    <Button variant="outline" size={phone ? 'sm' : 'default'} className="min-h-11" loading={isRefetching} disabled={isPending} onClick={() => void refetch()}>
      <RefreshCw className="size-4" aria-hidden />
      {t('admin.dashboard.refresh')}
    </Button>
  );
  return (
    <div className="space-y-2.5 md:space-y-5">
      {phone ? (
        <div className="flex items-center justify-between gap-2">
          <h1 className="sr-only">{t('admin.dashboard.title')}</h1>
          <Badge variant="outline" className="rounded-full border-primary/30 bg-primary-soft font-semibold text-primary-text">{t('admin.dashboard.role')}</Badge>
          {refresh}
        </div>
      ) : (
        <PageHeader title={t('admin.dashboard.title')} description={t('admin.dashboard.description')} action={refresh} />
      )}
      {isPending ? (
        <div role="status" className="grid grid-cols-2 gap-2 md:gap-3 lg:grid-cols-4">
          <span className="sr-only">{t('admin.dashboard.loading')}</span>
          {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-24 rounded-lg" />)}
        </div>
      ) : error || !data || !Number.isFinite(data.monthGrossEur) ? (
        <ErrorState title={t('admin.dashboard.loadError')} error={error} onRetry={() => void refetch()} />
      ) : <Overview stats={data} />}
    </div>
  );
}
