import { useMemo } from 'react';
import { CreditCard } from 'lucide-react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ADMIN_SERVICE_PAYMENT_VIEWS, type AdminServicePayment, type AdminServicePaymentCounts, type AdminServicePaymentView } from '@/api/admin-service-payments.api';
import { CopyButton } from '@/components/shared/copy-button';
import { DeskPill } from '@/components/shared/desk/desk';
import { DeskHeader } from '@/components/shared/desk/desk-header';
import { defineList } from '@/components/shared/list-view/define-list';
import { DeskListView } from '@/components/shared/list-view/desk-list-view';
import { useListState } from '@/components/shared/list-view/use-list-state';
import { requestCode } from '@/lib/desk-when';
import { exactMoney } from '@/lib/exact-money';
import { useAdminServicePaymentCounts, useAdminServicePayments } from '@/queries/use-admin-service-payments';
import { ExportMonth } from './export-month';
import { currentStaffSearch, SERVICE_PAYMENT_DRAWER_KIND } from './paths';
import { PAYMENT_TONES, paymentMoneyOf, paymentStateOf } from './payment-state';
import { serviceNameOf } from './payment-story';
import { StaffSupplierSections } from './supplier-sections';

const PAGE_SIZE = 20;
const key = 'admin.servicePayments';
const VIEW_COUNT: Record<AdminServicePaymentView, keyof AdminServicePaymentCounts> = { All: 'all', Review: 'review', Held: 'held', Paid: 'paid', Refunded: 'refunded' };

const whoOf = (payment: AdminServicePayment) => [requestCode(payment.serviceRequestId), payment.supplierName].filter(Boolean).join(' · ');

function StatePill({ payment }: { payment: AdminServicePayment }) {
  const { t } = useTranslation();
  const state = paymentStateOf(payment);
  return <DeskPill tone={PAYMENT_TONES[state]} data-state={state}>{t(`${key}.status.${state}`)}</DeskPill>;
}

export function AdminServicePaymentsPage() {
  const [params] = useSearchParams();
  const current = currentStaffSearch(params, 'payment', SERVICE_PAYMENT_DRAWER_KIND);
  return current === null ? <PaymentsPage /> : <Navigate to={{ search: `?${current}` }} replace />;
}

function PaymentsPage() {
  const { t, i18n } = useTranslation();
  const list = useMemo(() => {
    const amount = (id: string, cents: (payment: AdminServicePayment) => number) => ({
      id,
      label: t(`${key}.columns.${id}`),
      default: true,
      align: 'end' as const,
      render: (payment: AdminServicePayment) => exactMoney(cents(payment), i18n.language, payment.currency),
    });
    return defineList<AdminServicePayment>({
      key: 'staff-service-payments',
      wideDefaultColumns: true,
      title: t('nav.supplierPayments'),
      rowKey: (payment) => payment.id,
      rowLabel: (payment) => serviceNameOf(payment, t),
      columns: [
        {
          id: 'request',
          label: t(`${key}.columns.request`),
          always: true,
          rowHeader: true,
          render: (payment, cell) => (
            <>
              {cell.open(serviceNameOf(payment, t))}
              <span className="mt-0.5 block text-xs text-muted-foreground wrap-break-word">{whoOf(payment)}</span>
            </>
          ),
        },
        { id: 'status', label: t(`${key}.columns.status`), default: true, render: (payment) => <StatePill payment={payment} /> },
        amount('paid', (payment) => payment.amountCents),
        amount('refunded', (payment) => payment.refundedCents),
        amount('supplier', (payment) => paymentMoneyOf(payment).paidOut),
        amount('casazen', (payment) => paymentMoneyOf(payment).withCasaZen),
        {
          id: 'intent',
          label: t(`${key}.columns.intent`),
          default: true,
          render: (payment) =>
            payment.stripePaymentIntentId ? (
              <span className="inline-flex items-center gap-0.5 font-mono text-[13px]">
                <span className="max-w-40 truncate" title={payment.stripePaymentIntentId}>{payment.stripePaymentIntentId}</span>
                <CopyButton value={payment.stripePaymentIntentId} />
              </span>
            ) : (
              '—'
            ),
        },
      ],
      chips: ADMIN_SERVICE_PAYMENT_VIEWS.map((id) => ({ id, label: t(`${key}.views.${id}`), counted: true })),
      defaultChip: 'All',
      primaryAction: (_payment, openDetail) => ({ id: 'open', label: t(`${key}.open`), onSelect: openDetail, testId: 'service-payments-open' }),
      detail: { drawerKind: SERVICE_PAYMENT_DRAWER_KIND },
      csv: false,
      empty: { icon: CreditCard, title: t(`${key}.empty`), description: t(`${key}.emptyHint`) },
      noResults: { title: t(`${key}.empty`), description: t(`${key}.emptyHint`) },
      countLabel: (count) => t(`${key}.count`, { count }),
    });
  }, [t, i18n.language]);
  const { state } = useListState(list);
  const view = ADMIN_SERVICE_PAYMENT_VIEWS.includes(state.chip as AdminServicePaymentView) ? (state.chip as AdminServicePaymentView) : 'All';
  const rows = useAdminServicePayments({ view, page: state.page, pageSize: PAGE_SIZE });
  const counts = useAdminServicePaymentCounts().data;
  const money = (cents: number, payment: AdminServicePayment) => exactMoney(cents, i18n.language, payment.currency);

  return (
    <div className="min-w-0 space-y-5 max-md:space-y-3 xl:px-2" data-testid="admin-service-payments-page">
      <DeskHeader title={t('admin.suppliers.title')} description={t(`${key}.description`)} />
      <StaffSupplierSections current="payments" />
      <DeskListView<AdminServicePayment>
        list={list}
        rows={rows.data?.items ?? []}
        totalCount={rows.data?.totalCount}
        pageSize={PAGE_SIZE}
        chipCounts={counts ? Object.fromEntries(ADMIN_SERVICE_PAYMENT_VIEWS.map((id) => [id, counts[VIEW_COUNT[id]]])) : undefined}
        isLoading={rows.isLoading}
        isRefreshing={rows.isPlaceholderData}
        isError={rows.isError && !rows.isLoading}
        error={rows.error}
        errorTitle={t(`${key}.loadError`)}
        onRetry={() => void rows.refetch()}
        actionLabel={null}
        actionClassName="w-24"
        card={(payment) => {
          const { paidOut, withCasaZen } = paymentMoneyOf(payment);
          return {
            title: serviceNameOf(payment, t),
            end: money(payment.amountCents, payment),
            lines: [whoOf(payment), t(`${key}.cardMoney`, { refunded: money(payment.refundedCents, payment), supplier: money(paidOut, payment), casazen: money(withCasaZen, payment) })],
            pill: <StatePill payment={payment} />,
          };
        }}
        testId="service-payments-list"
      />
      <ExportMonth />
    </div>
  );
}
