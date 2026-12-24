import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { BOOKINGS_PATH } from '@/features/bookings/lib/booking-list-query';
import { RecordPaymentDialog } from '@/features/payments/components/record-payment-dialog';
import { RemindPaymentButton, SendPaymentLinkButton } from '@/features/payments/receivables/receivable-actions';
import { useWorkspace } from '@/hooks/use-workspace';
import { REPORT_SUITE_KEY } from '@/queries/use-report-suite';
import type { CollectionsAnswer, PaidWith, ReportBalance } from '@/types/report-suite-money.types';
import { REPORT_COLORS } from './report-colors';
import { BarList, Kpi, KpiGrid, ReportCard, ReportTable } from './report-parts';
import { percentChange } from './report-suite-format';
import { ReportDisclosure } from './report-disclosure';
import { CollectionsDetails } from './collections-details';
import { useReportFilters } from './report-filters';
import { ReportSuiteLayout, type ReportViewContent } from './report-suite-layout';

const PAID_WITH_COLORS: Record<PaidWith, string> = {
  Channel: REPORT_COLORS.airbnb,
  Card: REPORT_COLORS.current,
  BankTransfer: REPORT_COLORS.direct,
  Cash: REPORT_COLORS.isolated,
  PayPal: REPORT_COLORS.other,
};

export function CollectionsView() {
  return <ReportSuiteLayout<CollectionsAnswer> view="collections">{(content) => <CollectionsContent {...content} />}</ReportSuiteLayout>;
}

function CollectionsContent({ data: { view }, frame, format }: ReportViewContent<CollectionsAnswer>) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const { hasPermission } = useWorkspace();
  const canRecord = hasPermission('short-rent', 'payment.write');
  const canSendLinks = canRecord && hasPermission('short-rent', 'booking.write');
  const { filters } = useReportFilters();
  const [recording, setRecording] = useState<ReportBalance | null>(null);
  const { total, previous, incoming } = view;
  const on = format.onComparison;
  const days = total.averageDaysToCollect;
  const daysChange = days === null || !previous || previous.averageDaysToCollect === null ? null : Math.round(days - previous.averageDaysToCollect);
  const refresh = () => void client.invalidateQueries({ queryKey: [REPORT_SUITE_KEY] });
  const guestOf = (row: ReportBalance) => row.guestName || row.bookingCode;

  const actionOf = (row: ReportBalance) => {
    if (row.action === 'Remind' && canSendLinks) return <RemindPaymentButton bookingId={row.bookingId} guestName={guestOf(row)} onDone={refresh} />;
    if (row.action === 'SendPaymentLink' && canSendLinks) return <SendPaymentLinkButton bookingId={row.bookingId} guestName={guestOf(row)} onDone={refresh} />;
    if (row.action === 'None') return <span className="text-[13px] text-(--stone-700)">{t('reportsSuiteMoney.collections.fromChannel')}</span>;
    if (row.action !== 'RecordPayment' || !canRecord) return <span aria-hidden="true">—</span>;
    return (
      <Button
        type="button" size="sm" variant="outline" className="min-h-11 sm:min-h-9" onClick={() => setRecording(row)}
        aria-label={t('payment.receivables.actions.recordFor', { name: guestOf(row) })} data-testid={`receivable-record-${row.bookingId}`}
      >
        <Plus aria-hidden="true" />
        {t('payment.receivables.actions.record')}
      </Button>
    );
  };

  return (
    <>
      <KpiGrid label={t('reportsSuite.views.collections')}>
        <Kpi
          label={t('reportsSuiteMoney.collections.kpi.collected')}
          value={format.money(total.collected)}
          delta={{ value: percentChange(total.collected, previous?.collected), on }}
          note={t('reportsSuiteMoney.collections.kpi.collectedNote')}
        />
        <Kpi label={t('reportsSuiteMoney.collections.kpi.toCollect')} value={format.money(view.toCollect)} note={t('reportsSuiteMoney.collections.kpi.stays', { count: view.balances.length })} />
        <Kpi
          label={t('reportsSuiteMoney.collections.kpi.overdue')}
          value={format.money(view.overdue)}
          note={view.overdueOver30Count > 0
            ? t('reportsSuiteMoney.collections.kpi.over30', { count: view.overdueOver30Count })
            : t('reportsSuiteMoney.collections.kpi.stays', { count: view.overdueCount })}
          testId="collections-overdue"
        />
        <Kpi
          label={t('reportsSuiteMoney.collections.kpi.refunded')}
          value={format.money(total.refunded)}
          delta={{ value: percentChange(total.refunded, previous?.refunded), better: 'down', on }}
          note={t('reportsSuiteMoney.collections.kpi.refunds', { count: total.refundCount })}
        />
        <Kpi
          label={t('reportsSuiteMoney.collections.kpi.days')}
          value={days === null ? null : format.number(days, 1)}
          note={[
            daysChange === null ? '' : t('reportsSuiteMoney.collections.kpi.daysBefore', { value: format.number(previous?.averageDaysToCollect ?? 0, 1), name: format.comparisonName }),
            t('reportsSuiteMoney.collections.kpi.daysNote'),
          ].filter(Boolean).join(' · ')}
        />
        <Kpi
          label={t('reportsSuiteMoney.collections.kpi.incoming')}
          value={format.money(incoming.amount)}
          note={incoming.by ? t('reportsSuiteMoney.collections.kpi.incomingBy', { day: format.day(incoming.by) }) : t('reportsSuiteMoney.collections.kpi.incomingNone')}
        />
      </KpiGrid>

      <div className="grid gap-4 lg:grid-cols-2">
        <ReportCard title={t('reportsSuiteMoney.collections.aging.title')} description={t('reportsSuiteMoney.collections.aging.description')} testId="collections-aging">
          <BarList
            rows={view.aging.map((bucket) => ({
              key: bucket.age,
              label: t(`reportsSuiteMoney.collections.aging.${bucket.age}`),
              note: bucket.stayCount === 0 ? undefined : bucket.onlyGuestName ?? t('reportsSuiteMoney.collections.kpi.stays', { count: bucket.stayCount }),
              value: bucket.amount,
              text: format.money(bucket.amount),
              color: bucket.age === 'NotYetDue' ? REPORT_COLORS.current : REPORT_COLORS.booking,
            }))}
          />
        </ReportCard>
        <ReportCard title={t('reportsSuiteMoney.collections.paidWith.title')} testId="collections-paid-with">
          {view.paidWith.length === 0 ? (
            <p className="text-sm text-(--stone-700)">{t('reportsSuiteMoney.collections.paidWith.empty')}</p>
          ) : (
            <BarList
              max={1}
              rows={view.paidWith.map((row) => ({
                key: row.method,
                label: t(`reportsSuiteMoney.collections.paidWith.${row.method}`),
                note: format.money(row.amount),
                value: row.share ?? 0,
                text: row.share === null ? '–' : format.percent(row.share),
                color: PAID_WITH_COLORS[row.method],
              }))}
            />
          )}
        </ReportCard>
      </div>

      <ReportCard title={t('reportsSuiteMoney.collections.balances.title')} description={t('reportsSuiteMoney.collections.balances.asOf', { day: format.day(view.asOf) })} testId="collections-balances">
        {view.balances.length === 0 ? (
          <p className="text-sm text-(--stone-700)">{t('reportsSuiteMoney.collections.balances.empty')}</p>
        ) : (
          <ReportTable
            caption={t('reportsSuiteMoney.collections.balances.title')}
            rows={view.balances}
            rowKey={(row) => row.bookingId}
            columns={[
              {
                key: 'booking', label: t('reportsSuiteMoney.columns.booking'),
                cell: (row) => <Link to={`${BOOKINGS_PATH}/${row.bookingId}`} className="font-semibold underline-offset-4 hover:underline">{guestOf(row)}</Link>,
              },
              { key: 'property', label: t('reportsSuiteMoney.columns.property'), cell: (row) => row.propertyName },
              { key: 'checkOut', label: t('reportsSuiteMoney.collections.balances.checkOut'), cell: (row) => (row.checkOut === view.asOf ? t('payment.receivables.today') : format.day(row.checkOut)) },
              { key: 'overdue', label: t('reportsSuiteMoney.collections.balances.overdueFor'), cell: (row) => (row.daysOverdue > 0 ? t('reportsSuiteMoney.days', { count: row.daysOverdue }) : '—') },
              { key: 'amount', label: t('reportsSuiteMoney.columns.amount'), number: true, cell: (row) => format.moneyExact(row.amount) },
              { key: 'action', label: t('payment.receivables.columns.actions'), cell: actionOf },
            ]}
          />
        )}
      </ReportCard>

      <ReportDisclosure title={t('reportsSuiteMoney.collections.details')} testId="collections-details">
        <CollectionsDetails days={frame.period} propertyIds={frame.properties.length === 1 ? [frame.properties[0].id] : filters.propertyIds} currency={frame.currency} />
      </ReportDisclosure>

      {recording ? (
        <RecordPaymentDialog
          bookingId={recording.bookingId}
          balance={recording.amount}
          currency={frame.currency}
          open
          onOpenChange={(open) => {
            if (open) return;
            setRecording(null);
            refresh();
          }}
        />
      ) : null}
    </>
  );
}
