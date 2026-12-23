import { useMemo } from 'react';
import { Scale } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { DeskHeader } from '@/components/shared/desk/desk-header';
import { defineList } from '@/components/shared/list-view/define-list';
import { DeskListView } from '@/components/shared/list-view/desk-list-view';
import type { ListRowAction } from '@/components/shared/list-view/list-types';
import { useListState } from '@/components/shared/list-view/use-list-state';
import { useSupplierInbox, useSupplierInboxCounts } from '@/queries/supplier/use-inbox';
import type { SupplierServiceRequest } from '@/types/service-request';
import type { SupplierInboxDispute } from '@/types/supplier';
import { REQUEST_DRAWER_KIND, requestPath, requestTitle } from '../requests/request-model';
import '../requests/supplier-request-drawer';
import { ReceivedCell } from '../requests/supplier-list-cells';
import { requestCell, supplierRequestCard } from '../requests/supplier-request-cells';
import { SupplierStatePill } from '../requests/supplier-state-pill';

const PAGE_SIZE = 20;
const CHIPS: readonly SupplierInboxDispute[] = ['tutte', 'da-rispondere', 'in-valutazione', 'chiuse'];
const REASONS = new Set(['not_done', 'incomplete', 'poor_quality', 'not_as_described', 'other']);

function reasonText(request: SupplierServiceRequest, t: TFunction) {
  const reason = request.dispute?.reason;
  return reason ? t(`supplier.dispute.reason.${REASONS.has(reason) ? reason : 'other'}`).replace(/\.$/, '') : '—';
}

export function SupplierDisputesPage() {
  const { t, i18n } = useTranslation();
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
            className: 'w-[27%]',
            render: (request, cell) => requestCell(request, cell, t),
          },
          { id: 'reason', label: t('supplier.disputes.reason'), default: true, priority: 2, render: (request) => reasonText(request, t) },
          { id: 'state', label: t('supplier.requests.list.columns.state'), default: true, cardStatus: true, render: (request) => <SupplierStatePill request={request} /> },
          { id: 'money', label: t('supplier.disputes.money'), default: true, align: 'end', priority: 4, render: (request) => <ReceivedCell request={request} onHold /> },
        ],
        chips: CHIPS.map((id) => ({ id, label: t(`supplier.disputes.chips.${id}`), counted: true, urgent: id === 'da-rispondere' })),
        defaultChip: 'tutte',
        primaryAction: (request, openDetail): ListRowAction => {
          const reply = request.dispute?.status === 'AwaitingSupplier';
          return {
            id: reply ? 'reply' : 'open',
            label: t(reply ? 'supplier.disputes.reply' : 'supplier.disputes.open'),
            onSelect: openDetail,
            href: openDetail ? undefined : requestPath(request.id),
            testId: `dispute-${request.id}`,
          };
        },
        rowHref: (request) => requestPath(request.id),
        detail: { drawerKind: REQUEST_DRAWER_KIND },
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
    <div className="min-w-0 space-y-5 max-md:space-y-3 xl:px-2" data-testid="supplier-disputes-page">
      <DeskHeader title={t('supplier.disputes.title')} description={t('supplier.disputes.description')} />
      <DeskListView<SupplierServiceRequest>
        list={list}
        card={(request) => supplierRequestCard(request, t, i18n.language, { onHold: true, note: reasonText(request, t) })}
        phoneAction={false}
        actionClassName="w-31"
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
