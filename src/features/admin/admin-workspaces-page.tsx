import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Building2, Settings2 } from 'lucide-react';
import { SUBSCRIPTION_CODES, type AdminWorkspace } from '@/types/admin.types';
import { PageHeader } from '@/components/layout/page-header';
import { defineList } from '@/components/shared/list-view/define-list';
import { ListView } from '@/components/shared/list-view/list-view';
import { useListState } from '@/components/shared/list-view/use-list-state';
import { StatusBadge } from '@/components/shared/status/status-badge';
import { getPlanTierLabel } from '@/lib/i18n-labels';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { useAdminWorkspaces } from '@/queries/use-admin-orgs';
import { useStaffAccess } from './use-staff-access';
import { ChangeOrgPlanDialog } from './components/change-org-plan-dialog';
import { useFeatureFlags } from '@/hooks/use-feature-flags';

const PAGE_SIZE = 20;

export function AdminWorkspacesPage() {
  const { t, i18n } = useTranslation();
  const { flags } = useFeatureFlags();
  const allowed = useStaffAccess();
  const users = allowed('/app/admin/users');
  const billing = allowed('/app/admin/billing');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const list = useMemo(() => defineList<AdminWorkspace>({
    key: 'admin-workspaces',
    title: t('admin.workspaces.title'),
    rowKey: (row) => row.id,
    rowLabel: (row) => row.name,
    search: { label: t('admin.workspaces.search'), placeholder: t('admin.workspaces.search') },
    cardsUntil: 'xl',
    wideDefaultColumns: flags.longRentInternal,
    csv: false,
    filters: [
      {
        type: 'select', id: 'planTier', label: t('admin.workspaces.plan'),
        options: ['Starter', 'Pro', 'Scale', 'Agency'].map((value) => ({ value, label: getPlanTierLabel(value, t) })),
      },
      {
        type: 'select', id: 'subscriptionStatus', label: t('admin.workspaces.subscription'),
        options: Object.entries(SUBSCRIPTION_CODES).map(([value, code]) => ({
          value, label: t(`status.subscription.${code}.label`),
        })),
      },
      ...(flags.longRentInternal ? [{
        type: 'select' as const, id: 'longRentInternal', label: t('admin.workspaces.longRent.column'),
        options: [
          { value: 'true', label: t('admin.workspaces.longRent.internal') },
          { value: 'false', label: t('admin.workspaces.longRent.external') },
        ],
      }] : []),
    ],
    columns: [
      {
        id: 'name', label: t('admin.workspaces.name'), rowHeader: true, always: true, priority: 1,
        render: (row) => (
          <span className="block [overflow-wrap:anywhere]">
            <span className="font-semibold">{row.name}</span>
            {!row.isActive && <span className="ml-2 text-xs text-danger-foreground">{t('admin.workspaces.inactive')}</span>}
            <span className="block text-sm font-normal text-foreground/70">{t(`admin.users.directory.${row.orgType === 'Supplier' ? 'Supplier' : row.isAgency ? 'Agency' : 'Host'}`)} · {row.contactEmail || row.slug}</span>
          </span>
        ),
      },
      {
        id: 'planTier', label: t('admin.workspaces.plan'), default: true, priority: 2,
        render: (row) => (
          <span className="font-medium text-foreground">
            {(flags.planCatalogV38 && row.planName) || getPlanTierLabel(row.planTier, t)}
            {row.managedByStripe && <span className="ml-1 text-xs font-normal text-foreground/70">· {t('admin.workspaces.stripe')}</span>}
          </span>
        ),
      },
      {
        id: 'subscriptionStatus', label: t('admin.workspaces.subscription'), default: true, cardStatus: true,
        render: (row) => (
          <span className="flex flex-col items-start gap-1">
            <StatusBadge kind="subscription" status={SUBSCRIPTION_CODES[row.subscriptionStatus]} />
            {row.subscriptionStatus === 'Active' && !row.isActive && (
              <span className="text-xs font-medium text-danger-foreground">{t('admin.workspaces.checkActivation')}</span>
            )}
            {row.subscriptionStatus === 'Active' && row.activeMembers === 0 && row.orgType !== 'Supplier' && (
              <span className="text-xs font-medium text-danger-foreground">{t('admin.workspaces.noMembers')}</span>
            )}
          </span>
        ),
      },
      {
        id: 'activeMembers', label: t('admin.workspaces.members'), default: true, align: 'end', priority: 3,
        render: (row) => users ? (
          <Link className="inline-flex min-h-11 min-w-11 items-center justify-end text-primary-text underline-offset-4 hover:underline focus-visible:ring-2"
            to={`/app/admin/users?orgId=${encodeURIComponent(row.id)}`}>
            {row.activeMembers}<span className="ml-1 xl:sr-only">{t('admin.workspaces.membersShort', { count: row.activeMembers })}</span>
            <span className="sr-only"> · {row.name}</span>
          </Link>
        ) : <>{row.activeMembers}<span className="xl:hidden"> {t('admin.workspaces.membersShort', { count: row.activeMembers })}</span></>,
      },
      {
        id: 'invoiceCount', label: t('admin.workspaces.invoices'), default: true, align: 'end', priority: 4,
        render: (row) => !billing ? row.invoiceCount : (
          <Link className="inline-flex min-h-11 items-center gap-1 text-primary underline-offset-4 hover:underline focus-visible:ring-2"
            to={`/app/admin/billing?orgId=${encodeURIComponent(row.id)}`}>
            {t('admin.workspaces.invoiceCount', { count: row.invoiceCount })}
            <span className="sr-only"> {row.name}</span>
          </Link>
        ),
      },
      {
        id: 'currentPeriodEnd', label: t('admin.workspaces.periodEnd'),
        render: (row) => row.currentPeriodEnd ? formatRomeDateTime(row.currentPeriodEnd, i18n.language, { dateStyle: 'medium' }) : '—',
      },
      ...(flags.longRentInternal ? [{
        id: 'longRentInternal', label: t('admin.workspaces.longRent.column'), default: true,
        render: (row: AdminWorkspace) => row.longRentInternal ? t('admin.workspaces.longRent.internal') : '—',
      }] : []),
    ],
    primaryAction: (row) => ({
      icon: Settings2, variant: 'soft', label: t('admin.workspaces.manage'), onSelect: () => setSelectedId(row.id),
    }),
    empty: { icon: Building2, title: t('admin.workspaces.empty'), description: t('admin.workspaces.emptyDescription') },
  }), [t, i18n.language, users, billing, flags.planCatalogV38, flags.longRentInternal]);

  const { state } = useListState(list);
  const query = useAdminWorkspaces({
    search: state.q.trim() || undefined,
    planTier: state.filters.planTier,
    subscriptionStatus: state.filters.subscriptionStatus,
    ...(flags.longRentInternal && state.filters.longRentInternal ? { longRentInternal: state.filters.longRentInternal === 'true' } : {}),
    page: state.page,
    pageSize: PAGE_SIZE,
  });
  const selected = query.data?.items.find((row) => row.id === selectedId);

  return (
    <div className="space-y-6">
      <PageHeader title={list.title} description={t('admin.workspaces.description')} />
      <ListView
        list={list}
        mode="server"
        rows={query.data?.items ?? []}
        totalCount={query.data?.totalCount}
        pageSize={PAGE_SIZE}
        isLoading={query.isLoading}
        isError={query.isError}
        error={query.error}
        errorTitle={t('admin.workspaces.loadError')}
        onRetry={() => void query.refetch()}
        className="[&_nav]:flex-wrap"
        testId="admin-workspaces"
      />
      {selected && (
        <ChangeOrgPlanDialog workspace={selected} onClose={() => setSelectedId(null)} asPanel={flags.staffConsole} />
      )}
    </div>
  );
}
