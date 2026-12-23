import { useCallback, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Plus, TrendingUp } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import { StatStrip, StatTile } from '@/components/shared/calm';
import { ListView } from '@/components/shared/list-view/list-view';
import { Segmented } from '@/components/ui/segmented';
import { useListViewsScope } from '@/hooks/use-list-views-scope';
import { useWorkspace } from '@/hooks/use-workspace';
import { useCommercialModule, useCommercialRouteAccess } from '@/hooks/use-commercial-profile';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { REPORTS_PATH } from '@/features/reports/reports-pills';
import { usePayments } from '@/queries/use-payments';
import { usePaymentReceivables } from '@/queries/use-payment-receivables';
import { formatMoney } from '@/lib/money-format';
import type { PaymentReceivableTotal } from '@/types/payment-receivables.types';
import { useProperties } from '@/queries/use-properties';
import { formatStayDate, startOfMonth, todayInRome } from '@/lib/stay-dates';
import { formatCurrency } from '@/lib/utils';
import type { PaymentListItem } from '@/types';
import { PaymentLedgerPeriod } from './components/payment-ledger-period';
import { usePaymentsList, type PaymentPanelActions } from './payments-list';
import { RecordPaymentPanel } from './components/record-payment-panel';
import { TaxReceivables } from './receivables/tax-receivables';
import { ReceivablesSection } from './receivables/receivables-section';
import { PAYMENT_DRAWER_KIND, RECORD_PAYMENT_TASK, withoutRecordPanel } from './lib/payment-panels';
import { useDetailDrawer } from '@/components/shared/detail-drawer/use-detail-drawer';
import { PAYMENT_CREATE_PATH, PAYMENTS_PATH, monthRange, summarizeMonth, type PaymentsMonth } from './lib/payment-list';

const NO_PAYMENTS: readonly PaymentListItem[] = [];

const SUMMARY_TILE = 'max-sm:py-2 max-sm:[&>span:last-child]:mt-0 max-sm:[&>span:last-child]:text-lg';

type PaymentsView = 'payments' | 'ledger' | 'tax';

function PaymentsSummary({ months, today, overdue }: { months: readonly PaymentsMonth[]; today: string; overdue?: readonly PaymentReceivableTotal[] }) {
  const { t, i18n } = useTranslation();
  const late = overdue?.filter((total) => total.overdueAmount > 0) ?? [];
  const overdueLine = late.length
    ? t('dashboard.kpi.ofWhichOverdue', { amount: late.map((total) => formatMoney(total.overdueAmount, total.currency, i18n.language, t)).join(' · ') })
    : undefined;
  const monthName = formatStayDate(startOfMonth(today), i18n.language, { month: 'long' });
  const amounts = (cents: (month: PaymentsMonth) => number) => months.map((month) => formatCurrency(cents(month) / 100, month.currency)).join(' · ');
  const range = monthRange(today);

  return (
    <StatStrip className="rounded-none border-x-0 bg-transparent px-0" label={t('payment.list.summary.label')} data-testid="payments-summary">
      <StatTile
        className={SUMMARY_TILE}
        label={t('payment.list.summary.collected', { month: monthName })}
        value={amounts((month) => month.collectedCents)}
        href={`${PAYMENTS_PATH}?chip=collected&f_date=${range}`}
        data-testid="payments-summary-collected"
      />
      <StatTile
        className={SUMMARY_TILE}
        label={t('payment.list.summary.waiting')}
        value={amounts((month) => month.waitingCents)}
        href={`${PAYMENTS_PATH}?chip=toCollect`}
        delta={overdueLine}
        data-testid="payments-summary-waiting"
      />
      <StatTile
        className={SUMMARY_TILE}
        label={t('payment.list.summary.refunded', { month: monthName })}
        value={amounts((month) => month.refundedCents)}
        href={`${PAYMENTS_PATH}?chip=refunded&f_date=${range}`}
        data-testid="payments-summary-refunded"
      />
    </StatStrip>
  );
}

/**
 * The payments of the host (SR-04c): the three numbers of the month and the unified list in `client` mode. The API gives every
 * payment at once, so the search, the quick filters (in arrivo, which the page opens on, all, to collect, collected, refunded,
 * cancelled), the filters (property, method, dates), the order and the views all work on the rows in the page, and all of it is in
 * the address (`?chip=toCollect&f_method=BankTransfer`; the page opens on «In arrivo» when there is no `chip`).
 * The page is for who may read the payments (`payment.read`); the others find the reserved page of the shell.
 *
 * A switch above them, «Per pagamento» (the list, as it was) and «Per prenotazione e periodo» (E06/F04/US01/T04, FIS-05): the payment ledger of a period, a table with
 * one line for each thing collected, card, manual or channel, with its commission, its net and its state, a page at a time. The page opens on the list; the ledger asks
 * nothing until it is chosen, and the choice stays local unless another register linked a specific month.
 */
export function PaymentsPage() {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  const viewsScope = useListViewsScope();
  const [params, setParams] = useSearchParams();
  const [selected, setSelected] = useState<PaymentsView>('payments');
  const linked = params.get('ledger') === '1';
  const view = linked ? 'ledger' : selected;
  const setView = (value: PaymentsView) => {
    setSelected(value);
    if (linked && value !== 'ledger') {
      const next = new URLSearchParams(params);
      next.delete('ledger');
      next.delete('from');
      next.delete('to');
      setParams(next);
    }
  };
  const properties = useProperties({ mode: 'short' });
  const propertyPhotos = useMemo(
    () => new Map(Array.isArray(properties.data) ? properties.data.map((property) => [property.id, property.photoUrls] as const) : []),
    [properties.data],
  );
  const { flags } = useFeatureFlags();
  const drawer = useDetailDrawer();
  const taxOn = useCommercialModule('compliance') && flags.touristTaxOnlinePayment && hasPermission('short-rent', 'booking.read');
  const canWrite = hasPermission('short-rent', 'payment.write');
  const openRecord = useCallback(
    (bookingId?: string) =>
      setParams((current) => {
        const next = withoutRecordPanel(current);
        next.set('task', RECORD_PAYMENT_TASK);
        if (bookingId) next.set('booking', bookingId);
        return next;
      }),
    [setParams],
  );
  const closeRecord = useCallback((recorded: boolean) =>
    setParams((current) => {
      const next = withoutRecordPanel(current);
      if (recorded) next.set('chip', 'collected');
      return next;
    }), [setParams]);
  const panels = useMemo<PaymentPanelActions | undefined>(
    () => (flags.paymentDetailPanels ? { openDetail: (payment) => drawer.open(PAYMENT_DRAWER_KIND, payment.id), record: openRecord } : undefined),
    [flags.paymentDetailPanels, drawer, openRecord],
  );
  const list = usePaymentsList({
    canCreateBooking: hasPermission('short-rent', 'booking.write'),
    canRecordPayment: canWrite,
    propertyPhotos,
    panels,
  });
  const recordOpen = Boolean(panels) && canWrite && params.get('task') === RECORD_PAYMENT_TASK;
  const receivablesOn = flags.paymentReceivables === true;
  const showReceivables = receivablesOn && params.get('chip') === 'toCollect';
  const overdueTotals = usePaymentReceivables({ filter: 'overdue', page: 1, pageSize: 1 }, receivablesOn && view === 'payments').data?.totals;

  const payments = usePayments();
  const rows = Array.isArray(payments.data) ? payments.data : NO_PAYMENTS;
  const today = todayInRome();
  const months = useMemo(() => summarizeMonth(rows, today), [rows, today]);
  const canOpenPath = useCommercialRouteAccess();
  // Report is an entry of its own with the unified navigation: the payments keep the way to it.
  const openReport = flags.unifiedNavigation && canOpenPath(REPORTS_PATH)
    ? [{ label: t('dashboard.kpi.openReport'), icon: TrendingUp, to: REPORTS_PATH, testId: 'payments-open-report' }]
    : undefined;

  return (
    <AppShell>
      <div className="space-y-4">
        <PageHeader
          title={t('nav.payments')}
          description={t('payment.list.description')}
          primary={
            !canWrite || view === 'tax'
              ? undefined
              : panels
                ? { label: t('payment.list.actions.record'), icon: Plus, onClick: () => openRecord(), testId: 'payments-record' }
                : { label: t('payment.list.actions.record'), icon: Plus, to: PAYMENT_CREATE_PATH, testId: 'payments-record' }
          }
          secondary={openReport}
        />

        <Segmented<PaymentsView>
          label={t('paymentLedger.switch.label')}
          value={view}
          onValueChange={setView}
          options={[
            { value: 'payments', label: t('paymentLedger.switch.byPayment'), testId: 'payments-view-payments' },
            ...(taxOn ? [{ value: 'tax' as const, label: t('checkin.wizard.steps.tax.label'), testId: 'payments-view-tax' }] : []),
            { value: 'ledger', label: t('paymentLedger.switch.byPeriod'), testId: 'payments-view-ledger' },
          ]}
          testId="payments-view-switch"
        />

        {view === 'tax' && taxOn ? <TaxReceivables canWrite={canWrite} /> : view === 'ledger' ? (
          <PaymentLedgerPeriod />
        ) : (
          <>
            {rows.length > 0 && !payments.isError ? <PaymentsSummary months={months} today={today} overdue={overdueTotals} /> : null}

            <ListView
              list={list}
              rows={rows}
              isLoading={payments.isLoading}
              isError={payments.isError && !payments.isLoading}
              error={payments.error}
              errorTitle={t('payment.list.loadError')}
              onRetry={() => void payments.refetch()}
              viewsScope={viewsScope}
              testId="payments-list"
            />

            {showReceivables ? (
              <ReceivablesSection
                canRecord={canWrite}
                canSendLinks={canWrite && hasPermission('short-rent', 'booking.write')}
                onRecord={panels?.record}
                recordHref={(bookingId) => `${PAYMENT_CREATE_PATH}?bookingId=${encodeURIComponent(bookingId)}`}
              />
            ) : null}
          </>
        )}
      </div>
      {recordOpen ? <RecordPaymentPanel bookingId={params.get('booking')} canCreateBooking={hasPermission('short-rent', 'booking.write')} onClose={closeRecord} /> : null}
    </AppShell>
  );
}
