import { useMemo } from 'react';
import { Scale } from 'lucide-react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ADMIN_SERVICE_DISPUTE_VIEWS, type AdminServiceDispute, type AdminServiceDisputeView } from '@/api/admin-service-disputes.api';
import { PageHeader } from '@/components/layout/page-header';
import { defineList } from '@/components/shared/list-view/define-list';
import { DeskListView } from '@/components/shared/list-view/desk-list-view';
import { useListState } from '@/components/shared/list-view/use-list-state';
import { isFeatureEnabled } from '@/config/feature-flags';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { deskMoment, requestCode } from '@/lib/desk-when';
import { exactMoney } from '@/lib/exact-money';
import { useAdminServiceDisputeCounts, useAdminServiceDisputes } from '@/queries/use-admin-service-disputes';
import { isOpenServiceDispute } from '@/types/service-dispute';
import { ServiceDisputeAiSettingsPanel } from './components/service-dispute-ai-settings';
import { disputeReasonText } from './lib/service-dispute-text';
import { DisputePills } from './service-disputes/dispute-pills';
import { disputePayer } from './service-disputes/dispute-state';
import { currentStaffSearch, SERVICE_DISPUTE_DRAWER_KIND } from './service-payments/paths';
import { serviceNameOf } from './service-payments/payment-story';

const PAGE_SIZE = 20;
const key = 'admin.serviceDisputes';
const EMPTY_KEY: Record<AdminServiceDisputeView, string> = { to_decide: 'emptyOpen', awaiting_supplier: 'emptyAwaitingSupplier', ai: 'emptyAi', all: 'empty' };

export function AdminServiceDisputesPage() {
  const [params] = useSearchParams();
  const current = currentStaffSearch(params, 'dispute', SERVICE_DISPUTE_DRAWER_KIND);
  return current === null ? <DisputesPage /> : <Navigate to={{ search: `?${current}` }} replace />;
}

function DisputesPage() {
  const { t, i18n } = useTranslation();
  const { flags } = useFeatureFlags();
  const withAi = isFeatureEnabled(flags, 'serviceDisputeAiTriage');
  const counts = useAdminServiceDisputeCounts().data;
  const whoOf = (dispute: AdminServiceDispute) => [requestCode(dispute.serviceRequestId), disputePayer(dispute, t)].filter(Boolean).join(' · ');

  const list = useMemo(() => {
    const money = (cents: number, dispute: AdminServiceDispute) => exactMoney(cents, i18n.language, dispute.currency);
    return defineList<AdminServiceDispute>({
      key: 'staff-service-disputes',
      wideDefaultColumns: true,
      title: t(`${key}.title`),
      rowKey: (dispute) => dispute.id,
      rowLabel: (dispute) => serviceNameOf(dispute, t),
      columns: [
        {
          id: 'request',
          label: t(`${key}.table.request`),
          always: true,
          rowHeader: true,
          render: (dispute, cell) => (
            <>
              {cell.open(serviceNameOf(dispute, t))}
              <span className="mt-0.5 block text-xs text-muted-foreground wrap-break-word">{[requestCode(dispute.serviceRequestId), disputePayer(dispute, t)].join(' · ')}</span>
            </>
          ),
        },
        { id: 'supplier', label: t(`${key}.table.supplier`), default: true, render: (dispute) => dispute.supplierName },
        { id: 'status', label: t(`${key}.table.status`), default: true, render: (dispute) => <DisputePills dispute={dispute} withAi={withAi} /> },
        { id: 'due', label: t(`${key}.table.due`), default: true, render: (dispute) => (dispute.decisionDueAt && isOpenServiceDispute(dispute.status) ? deskMoment(dispute.decisionDueAt, i18n.language) : '—') },
        { id: 'openedAt', label: t(`${key}.table.openedAt`), render: (dispute) => deskMoment(dispute.openedAt, i18n.language) },
        { id: 'paid', label: t(`${key}.table.paid`), default: true, align: 'end', render: (dispute) => money(dispute.amountCents, dispute) },
        { id: 'refundable', label: t(`${key}.table.refundable`), default: true, align: 'end', render: (dispute) => money(dispute.refundableCents, dispute) },
      ],
      chips: ADMIN_SERVICE_DISPUTE_VIEWS.filter((id) => id !== 'ai' || withAi).map((id) => ({ id, label: t(`${key}.tabs.${id}`), counted: true })),
      defaultChip: 'to_decide',
      primaryAction: (_dispute, openDetail) => ({ id: 'open', label: t(`${key}.open`), onSelect: openDetail, testId: 'service-disputes-open' }),
      detail: { drawerKind: SERVICE_DISPUTE_DRAWER_KIND },
      csv: false,
      empty: { icon: Scale, title: t(`${key}.emptyOpen`), description: t(`${key}.emptyHint`) },
      countLabel: (count) => t(`${key}.count`, { count }),
    });
  }, [t, i18n.language, withAi]);
  const { state } = useListState(list);
  const view = ADMIN_SERVICE_DISPUTE_VIEWS.includes(state.chip as AdminServiceDisputeView) ? (state.chip as AdminServiceDisputeView) : 'to_decide';
  const rows = useAdminServiceDisputes({ view, page: state.page, pageSize: PAGE_SIZE });
  const shown = useMemo(() => ({ ...list, empty: { icon: Scale, title: t(`${key}.${EMPTY_KEY[view]}`), description: t(`${key}.emptyHint`) }, noResults: { title: t(`${key}.${EMPTY_KEY[view]}`), description: t(`${key}.emptyHint`) } }), [list, t, view]);

  return (
    <div className="min-w-0 space-y-5 max-md:space-y-3 xl:px-2" data-testid="service-disputes-page">
      <PageHeader title={t(`${key}.title`)} description={t(`${key}.description`)} />
      <DeskListView<AdminServiceDispute>
        list={shown}
        rows={rows.data?.items ?? []}
        totalCount={rows.data?.totalCount}
        pageSize={PAGE_SIZE}
        chipCounts={counts ? { to_decide: counts.toDecide, awaiting_supplier: counts.awaitingSupplier, ai: counts.ai, all: counts.all } : undefined}
        isLoading={rows.isLoading}
        isRefreshing={rows.isPlaceholderData}
        isError={rows.isError && !rows.isLoading}
        error={rows.error}
        errorTitle={t(`${key}.loadError`)}
        onRetry={() => void rows.refetch()}
        actionLabel={null}
        actionClassName="w-24"
        card={(dispute) => ({
          title: serviceNameOf(dispute, t),
          end: exactMoney(dispute.refundableCents, i18n.language, dispute.currency),
          lines: [
            `${whoOf(dispute)} · ${dispute.supplierName}`,
            dispute.decisionDueAt && isOpenServiceDispute(dispute.status) ? t(`${key}.decideBy`, { when: deskMoment(dispute.decisionDueAt, i18n.language) }) : disputeReasonText(dispute, t),
          ],
          pill: <DisputePills dispute={dispute} withAi={withAi} />,
        })}
        testId="service-disputes-list"
      />
      {withAi ? <ServiceDisputeAiSettingsPanel /> : null}
    </div>
  );
}
