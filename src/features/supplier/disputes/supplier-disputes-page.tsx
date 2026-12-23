import { useMemo } from 'react';
import { ExternalLink, MessageSquareWarning, Scale } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { PageHeader } from '@/components/layout/page-header';
import { defineList } from '@/components/shared/list-view/define-list';
import { ListView } from '@/components/shared/list-view/list-view';
import type { ListRowAction } from '@/components/shared/list-view/list-types';
import { useListState } from '@/components/shared/list-view/use-list-state';
import { StatusPill } from '@/components/shared/status/status-pill';
import { CategoryMark } from '@/features/marketplace/components/category-mark';
import { supplierDisputeLabel } from '@/features/service-requests/guarantee/supplier-dispute-label';
import { useSupplierInbox, useSupplierInboxCounts } from '@/queries/supplier/use-inbox';
import { isOpenServiceDispute } from '@/types/service-dispute';
import type { SupplierServiceRequest } from '@/types/service-request';
import type { SupplierInboxDispute } from '@/types/supplier';
import { RequestWho, WhenCell } from '../requests/request-cells';
import { requestPath, requestTitle } from '../requests/request-model';
import { formatMoney } from '../services/lib/service-money';

const PAGE_SIZE = 20;
const CHIPS: readonly SupplierInboxDispute[] = ['tutte', 'da-rispondere', 'in-valutazione', 'chiuse'];
const REASONS = new Set(['not_done', 'incomplete', 'poor_quality', 'not_as_described', 'other']);

const disputePath = (id: string) => `${requestPath(id)}?section=dispute`;

function reasonText(request: SupplierServiceRequest, t: TFunction) {
  const reason = request.dispute?.reason;
  return reason ? t(`supplier.dispute.reason.${REASONS.has(reason) ? reason : 'other'}`) : '—';
}

function received(request: SupplierServiceRequest): { cents: number; of: number } | null {
  const price = request.payment?.netCents;
  if (price == null) return null;
  const back = isOpenServiceDispute(request.dispute?.status) ? 0 : (request.payment?.serviceRefundedCents ?? 0);
  return { cents: Math.max(0, price - back), of: price };
}

function DisputeState({ request }: { request: SupplierServiceRequest }) {
  const { t, i18n } = useTranslation();
  const open = supplierDisputeLabel(request.dispute, t, i18n.language);
  const money = received(request);
  const outcome = !money || money.cents === money.of ? 'paid' : money.cents === 0 ? 'notPaid' : 'partlyPaid';
  return open ? (
    <StatusPill tone={open.tone} icon={open.tone === 'danger' ? MessageSquareWarning : Scale}>{open.text}</StatusPill>
  ) : (
    <StatusPill tone={outcome === 'paid' ? 'success' : outcome === 'notPaid' ? 'danger' : 'info'} icon={Scale} data-outcome={outcome}>
      {t(`supplier.disputes.outcome.${outcome}`)}
    </StatusPill>
  );
}

function DisputeMoney({ request }: { request: SupplierServiceRequest }) {
  const { t, i18n } = useTranslation();
  const money = received(request);
  if (!money) return <span className="text-foreground/70">—</span>;
  const text = (cents: number) => formatMoney(cents, i18n.language, request.price?.currency);
  if (isOpenServiceDispute(request.dispute?.status)) return <span className="whitespace-nowrap font-medium">{t('supplier.disputes.held', { amount: text(money.cents) })}</span>;
  return (
    <>
      <span className="block whitespace-nowrap font-medium">{text(money.cents)}</span>
      {money.cents < money.of ? <span className="block whitespace-nowrap text-xs text-foreground/70">{t('supplier.disputes.insteadOf', { amount: text(money.of) })}</span> : null}
    </>
  );
}

export function SupplierDisputesPage() {
  const { t } = useTranslation();
  const list = useMemo(
    () =>
      defineList<SupplierServiceRequest>({
        key: 'supplier-disputes',
        title: t('supplier.disputes.title'),
        rowKey: (request) => request.id,
        rowLabel: (request) => requestTitle(request, t),
        columns: [
          {
            id: 'request',
            label: t('supplier.requests.list.columns.request'),
            always: true,
            rowHeader: true,
            priority: 1,
            render: (request, cell) => (
              <div className="flex min-w-0 items-center gap-3">
                <CategoryMark category={request.category} />
                <div className="min-w-0">
                  {cell.open(requestTitle(request, t))}
                  <RequestWho request={request} />
                </div>
              </div>
            ),
          },
          { id: 'when', label: t('supplier.requests.list.columns.when'), default: true, priority: 3, render: (request) => <WhenCell request={request} /> },
          { id: 'reason', label: t('supplier.disputes.reason'), default: true, priority: 2, render: (request) => reasonText(request, t) },
          { id: 'state', label: t('supplier.requests.list.columns.state'), default: true, cardStatus: true, render: (request) => <DisputeState request={request} /> },
          { id: 'money', label: t('supplier.disputes.money'), default: true, align: 'end', priority: 4, render: (request) => <DisputeMoney request={request} /> },
        ],
        chips: CHIPS.map((id) => ({ id, label: t(`supplier.disputes.chips.${id}`), counted: true, urgent: id === 'da-rispondere' })),
        defaultChip: 'tutte',
        primaryAction: (request): ListRowAction => {
          const reply = request.dispute?.status === 'AwaitingSupplier';
          return {
            id: reply ? 'reply' : 'open',
            label: t(reply ? 'supplier.disputes.reply' : 'supplier.disputes.open'),
            icon: reply ? MessageSquareWarning : ExternalLink,
            href: disputePath(request.id),
            testId: `dispute-${request.id}`,
          };
        },
        rowHref: (request) => disputePath(request.id),
        rowTone: (request) => (request.dispute?.status === 'AwaitingSupplier' ? 'urgent' : isOpenServiceDispute(request.dispute?.status) ? undefined : 'done'),
        cardsUntil: 'xl',
        csv: false,
        empty: { icon: Scale, title: t('supplier.disputes.empty.title'), description: t('supplier.disputes.empty.description') },
        noResults: { title: t('supplier.disputes.noResults'), description: t('supplier.disputes.empty.description') },
        countLabel: (count) => t('supplier.disputes.count', { count }),
      }),
    [t],
  );
  const { state } = useListState(list);
  const dispute = CHIPS.includes(state.chip as SupplierInboxDispute) ? (state.chip as SupplierInboxDispute) : 'tutte';
  const rows = useSupplierInbox({ dispute, page: state.page, pageSize: PAGE_SIZE });
  const counts = useSupplierInboxCounts().data;
  const toAnswer = counts?.disputesToAnswer ?? 0;
  const inReview = counts?.disputesInReview ?? 0;
  const closed = counts?.disputesClosed ?? 0;

  return (
    <div className="min-w-0 space-y-4" data-testid="supplier-disputes-page">
      <PageHeader title={t('supplier.disputes.title')} description={t('supplier.disputes.description')} />
      <ListView<SupplierServiceRequest>
        list={list}
        mode="server"
        rows={rows.data?.items ?? []}
        totalCount={rows.data?.total}
        pageSize={PAGE_SIZE}
        chipCounts={counts ? { tutte: toAnswer + inReview + closed, 'da-rispondere': toAnswer, 'in-valutazione': inReview, chiuse: closed } : undefined}
        isLoading={rows.isLoading}
        isRefreshing={rows.isPlaceholderData}
        isError={rows.isError && !rows.isLoading}
        error={rows.error}
        errorTitle={t('supplier.disputes.loadError')}
        onRetry={() => void rows.refetch()}
        testId="supplier-disputes-list"
      />
    </div>
  );
}
