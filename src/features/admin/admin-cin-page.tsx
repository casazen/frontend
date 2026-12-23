import { useMemo } from 'react';
import { BadgeCheck, Settings } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/components/layout/page-header';
import { defineList } from '@/components/shared/list-view/define-list';
import { ListView } from '@/components/shared/list-view/list-view';
import { useListState } from '@/components/shared/list-view/use-list-state';
import { StatusBadge } from '@/components/shared/status/status-badge';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useCinCompliance, useCinStatusCounts } from '@/queries/use-admin';
import type { CinComplianceItem } from '@/types';
import { useStaffAccess } from './use-staff-access';

const PAGE_SIZE = 20;
const STATUSES = ['valid', 'missing', 'invalid'] as const;

export function AdminCinPage() {
  const { t } = useTranslation();
  const allowed = useStaffAccess();
  const { flags } = useFeatureFlags();
  const counts = useCinStatusCounts(flags.staffConsole);
  const list = useMemo(() => defineList<CinComplianceItem>({
    key: 'admin-cin',
    title: t('admin.cin.title'),
    rowKey: (item) => item.propertyId,
    rowLabel: (item) => item.propertyName,
    singleRow: true,
    csv: false,
    chipParam: 'cinStatus',
    chips: [
      { id: 'all', label: t('admin.cin.filter.allStatuses') },
      ...STATUSES.map((id) => ({ id, label: t(`admin.cin.filter.${id}`) })),
    ],
    columns: [
      { id: 'property', label: t('admin.cin.table.property'), always: true, rowHeader: true, render: (item) => <>{item.propertyName}{item.orgName ? <span className="block text-xs font-normal text-muted-foreground">{item.orgName}</span> : null}</> },
      { id: 'city', label: t('admin.cin.table.city'), always: true, render: (item) => item.city || '—' },
      { id: 'owner', label: t('admin.cin.table.owner'), always: true, className: '[overflow-wrap:anywhere]', render: (item) => item.ownerName
        ? <>{item.ownerName}<span className="block text-xs text-muted-foreground">{item.ownerEmail}</span></>
        : item.ownerEmail || '—' },
      { id: 'cin', label: t('admin.cin.table.cin'), always: true, render: (item) => item.cinCode ? <span className="font-mono text-[13px]">{item.cinCode}</span> : '—' },
      { id: 'status', label: t('admin.cin.table.status'), always: true, cardStatus: true, render: (item) => <StatusBadge kind="cin" status={item.cinStatus} /> },
    ],
    card: (item) => ({
      title: item.propertyName,
      sub: [item.orgName, item.city, item.ownerName || item.ownerEmail, item.cinCode ?? '—'].filter(Boolean).join(' · '),
      status: <StatusBadge kind="cin" status={item.cinStatus} />,
    }),
    countLabel: (count) => t('admin.cin.count', { count }),
    empty: { icon: BadgeCheck, title: t('admin.cin.table.empty'), description: t('admin.cin.table.emptyDescription') },
    noResults: { title: t('admin.cin.table.empty'), description: t('admin.cin.table.emptyDescription') },
  }), [t]);
  const { state } = useListState(list);
  const query = useCinCompliance(state.page, PAGE_SIZE, STATUSES.find((status) => status === state.chip));

  return (
    <div className="space-y-6">
      <PageHeader title={t('admin.cin.title')} description={t('admin.cin.description')} />
      <ListView
        list={list}
        mode="server"
        rows={query.data?.items ?? []}
        totalCount={query.data?.totalCount}
        pageSize={PAGE_SIZE}
        chipCounts={counts}
        isLoading={query.isLoading}
        isError={query.isError}
        errorTitle={t('admin.cin.loadError')}
        onRetry={() => void query.refetch()}
        viewsScope={null}
        testId="admin-cin"
      />
      {allowed('/app/admin/settings') && (
        <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
          {t('admin.cin.referenceTables')}
          <Link to="/app/admin/settings" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary-text underline-offset-4 hover:underline">
            <Settings className="size-4" aria-hidden="true" />{t('admin.cin.referenceTablesLink')}
          </Link>
        </p>
      )}
    </div>
  );
}
