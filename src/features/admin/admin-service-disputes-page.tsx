import { useMemo } from 'react';
import { Scale } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Navigate, useSearchParams } from 'react-router-dom';
import { ADMIN_SERVICE_DISPUTE_VIEWS, type AdminServiceDispute, type AdminServiceDisputeView } from '@/api/admin-service-disputes.api';
import { PageHeader } from '@/components/layout/page-header';
import { defineList } from '@/components/shared/list-view/define-list';
import { ListView } from '@/components/shared/list-view/list-view';
import { useListState } from '@/components/shared/list-view/use-list-state';
import { isFeatureEnabled } from '@/config/feature-flags';
import { exactMoney } from '@/lib/exact-money';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { requestCode } from '@/lib/desk-when';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { useAdminServiceDisputeCounts, useAdminServiceDisputes, useServiceDisputeAiSettings } from '@/queries/use-admin-service-disputes';
import { isOpenServiceDispute } from '@/types/service-dispute';
import { ServiceDisputeAiSettingsPanel } from './components/service-dispute-ai-settings';
import { ConfidenceMeter } from './components/service-dispute-detail';
import { DisputeStatus, ServiceDisputePanel } from './components/service-dispute-panel';
import { aiProposalText, disputePlace, disputeReasonText, payerText } from './lib/service-dispute-text';
import { jobName } from './lib/service-payment';

const PAGE_SIZE = 20;

const EMPTY_KEY: Record<AdminServiceDisputeView, string> = {
  to_decide: 'admin.serviceDisputes.emptyOpen',
  awaiting_supplier: 'admin.serviceDisputes.emptyAwaitingSupplier',
  ai: 'admin.serviceDisputes.emptyAi',
  all: 'admin.serviceDisputes.empty',
};

// Deciding for the customer gives back at most the supplier's price: CasaZen keeps its guarantee. Deciding for the supplier releases the
// money at the next run of the funds job.
export function AdminServiceDisputesPage() {
  // The links already sent by email call the tab `view`: the same page, with the name the lists use.
  const [params] = useSearchParams();
  const view = params.get('view');
  if (view === null) return <DisputesPage />;
  const next = new URLSearchParams(params);
  next.delete('view');
  if (view) next.set('chip', view);
  return <Navigate to={{ search: `?${next}` }} replace />;
}

function DisputesPage() {
  const { t, i18n } = useTranslation();
  const { flags } = useFeatureFlags();
  const withAi = isFeatureEnabled(flags, 'serviceDisputeAiTriage');
  const settings = useServiceDisputeAiSettings(withAi);
  const threshold = withAi ? (settings.data?.confidenceThresholdPercent ?? null) : null;
  // The open dispute is in the address, so that a link to it can be shared with the rest of the staff and sent by email.
  const [searchParams, setSearchParams] = useSearchParams();
  const selected = searchParams.get('dispute');
  const select = (id: string | null) => setSearchParams((current) => {
    const next = new URLSearchParams(current);
    if (id) next.set('dispute', id);
    else next.delete('dispute');
    return next;
  }, { replace: id === null || selected !== null });

  const list = useMemo(() => {
    const money = (dispute: AdminServiceDispute, cents: number) => <span className="whitespace-nowrap tabular-nums">{exactMoney(cents, i18n.language, dispute.currency)}</span>;
    const when = (instant: string) => formatRomeDateTime(instant, i18n.language, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    const job = (dispute: AdminServiceDispute) => jobName(dispute, t) ?? t('admin.servicePayments.request', { id: requestCode(dispute.serviceRequestId) });
    const about = (dispute: AdminServiceDispute) => [requestCode(dispute.serviceRequestId), disputePlace(dispute, t), payerText(dispute, t)].filter(Boolean).join(' · ');
    const address = (dispute: AdminServiceDispute) => {
      const next = new URLSearchParams(searchParams);
      next.set('dispute', dispute.id);
      return `?${next}`;
    };
    const proposal = (dispute: AdminServiceDispute) => {
      if (dispute.ai) return aiProposalText(dispute.ai, dispute, t, (cents) => exactMoney(cents, i18n.language, dispute.currency));
      if (dispute.status !== 'AwaitingSupplier') return '—';
      return t('admin.serviceDisputes.ai.afterReply', { time: formatRomeDateTime(dispute.supplierReplyDueAt, i18n.language, { hour: '2-digit', minute: '2-digit' }) });
    };
    return defineList<AdminServiceDispute>({
      key: 'admin-service-disputes',
      title: t('admin.serviceDisputes.title'),
      rowKey: (dispute) => dispute.id,
      rowLabel: (dispute) => `${job(dispute)} · ${dispute.supplierName}`,
      cardsUntil: 'lg',
      singleRow: true,
      wideDefaultColumns: true,
      csv: false,
      chips: ADMIN_SERVICE_DISPUTE_VIEWS.filter((view) => withAi || view !== 'ai').map((id) => ({ id, label: t(`admin.serviceDisputes.tabs.${id}`) })),
      allChip: 'all',
      columns: [
        {
          id: 'request', label: t('admin.serviceDisputes.table.request'), rowHeader: true, always: true, priority: 1,
          render: (dispute, { open }) => (
            <span className="[overflow-wrap:anywhere]" data-testid="service-disputes-request">
              {open(job(dispute))}
              <span className="block text-xs font-normal text-muted-foreground">{about(dispute)}</span>
              <span className="block text-xs font-normal text-muted-foreground">{disputeReasonText(dispute, t)}</span>
            </span>
          ),
        },
        {
          id: 'supplier', label: t('admin.serviceDisputes.table.supplier'), default: true,
          render: (dispute) => (
            <span className="[overflow-wrap:anywhere]">
              {dispute.supplierName}
              {dispute.openedBy === 'system' ? <span className="block text-xs text-muted-foreground">{t('admin.serviceDisputes.openedByCasaZen')}</span> : null}
            </span>
          ),
        },
        { id: 'status', label: t('admin.serviceDisputes.table.status'), default: true, cardStatus: true, render: (dispute) => <DisputeStatus dispute={dispute} withAi={withAi} /> },
        ...(withAi ? [{
          id: 'ai', label: t('admin.serviceDisputes.table.aiProposal'), default: true,
          render: (dispute: AdminServiceDispute) => (
            <span data-testid="service-disputes-ai-proposal">
              {proposal(dispute)}
              {typeof dispute.ai?.confidence === 'number' ? <span className="block"><ConfidenceMeter confidence={dispute.ai.confidence} threshold={threshold} /></span> : null}
            </span>
          ),
        }] : []),
        {
          id: 'decisionDue', label: t('admin.serviceDisputes.table.decisionDue'), default: true,
          render: (dispute) => (dispute.status === 'AwaitingDecision' && dispute.decisionDueAt ? when(dispute.decisionDueAt)
            : dispute.status === 'AwaitingSupplier' ? <span className="text-muted-foreground">{t('admin.serviceDisputes.afterSupplier', { when: when(dispute.supplierReplyDueAt) })}</span> : '—'),
        },
        { id: 'paid', label: t('admin.serviceDisputes.table.paid'), default: true, align: 'end', render: (dispute) => money(dispute, dispute.amountCents) },
        { id: 'refundable', label: t('admin.serviceDisputes.table.refundable'), default: true, align: 'end', render: (dispute) => money(dispute, dispute.refundableCents) },
        { id: 'openedAt', label: t('admin.serviceDisputes.table.openedAt'), render: (dispute) => when(dispute.openedAt) },
      ],
      rowHref: address,
      primaryAction: (dispute) => ({
        label: t(isOpenServiceDispute(dispute.status) ? 'admin.serviceDisputes.open' : 'admin.serviceDisputes.view'), variant: 'outline', opensRow: true, testId: 'service-disputes-open',
        onSelect: () => select(dispute.id),
      }),
      card: (dispute) => ({
        title: job(dispute),
        sub: <>{[dispute.supplierName, disputePlace(dispute, t), payerText(dispute, t), disputeReasonText(dispute, t)].filter(Boolean).join(' · ')} · {money(dispute, dispute.refundableCents)}</>,
        status: <DisputeStatus dispute={dispute} withAi={withAi} short />,
        meta: [
          ...(dispute.status === 'AwaitingDecision' && dispute.decisionDueAt ? [{ text: t('admin.serviceDisputes.decideBy', { when: when(dispute.decisionDueAt) }) }] : []),
          ...(withAi && dispute.ai ? [{ text: `${t('admin.serviceDisputes.table.aiProposal')}: ${proposal(dispute)}` }] : []),
        ],
      }),
      countLabel: (count) => t('admin.serviceDisputes.count', { count }),
      empty: { icon: Scale, title: t('admin.serviceDisputes.empty'), description: t('admin.serviceDisputes.emptyDescription') },
      noResults: { title: t('admin.serviceDisputes.empty') },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `select` is made again at every render and reads only what is listed here.
  }, [t, i18n.language, withAi, threshold, searchParams]);

  const { state } = useListState(list);
  const view = (state.chip ?? 'to_decide') as AdminServiceDisputeView;
  const query = useAdminServiceDisputes({ view, page: state.page, pageSize: PAGE_SIZE });
  const counts = useAdminServiceDisputeCounts();
  const chipCounts = Object.fromEntries(
    Object.entries({ to_decide: counts.data?.toDecide, awaiting_supplier: counts.data?.awaitingSupplier, ai: counts.data?.ai, all: counts.data?.all })
      .filter((entry): entry is [string, number] => entry[1] !== undefined),
  );
  const rows = query.data?.items ?? [];
  const at = rows.findIndex((dispute) => dispute.id === selected);
  const step = (row: AdminServiceDispute | undefined) => (at >= 0 && row ? () => select(row.id) : undefined);

  return (
    <div className="space-y-6">
      <PageHeader title={t('admin.serviceDisputes.title')} description={t('admin.serviceDisputes.description')} />
      <ListView
        list={{ ...list, empty: { ...list.empty, title: t(EMPTY_KEY[view]) }, noResults: { title: t(EMPTY_KEY[view]) } }}
        mode="server"
        rows={rows}
        totalCount={query.data?.totalCount}
        pageSize={PAGE_SIZE}
        chipCounts={chipCounts}
        isLoading={query.isLoading}
        isRefreshing={query.isPlaceholderData}
        isError={query.isError}
        error={query.error}
        errorTitle={t('admin.serviceDisputes.loadError')}
        onRetry={() => void query.refetch()}
        testId="service-disputes"
      />
      {withAi ? <ServiceDisputeAiSettingsPanel /> : null}
      {selected ? (
        <ServiceDisputePanel key={selected} id={selected} withAi={withAi} threshold={threshold} onPrevious={step(rows[at - 1])} onNext={step(rows[at + 1])} onClose={() => select(null)} />
      ) : null}
    </div>
  );
}
