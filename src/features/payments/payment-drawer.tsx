import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { DetailContentProps, DetailTitleProps } from '@/components/shared/detail-drawer/detail-registry';
import { useDetailDrawer } from '@/components/shared/detail-drawer/use-detail-drawer';
import { filterListRows, sortListRows } from '@/components/shared/list-view/list-data';
import { readListState } from '@/components/shared/list-view/list-state';
import { ErrorState } from '@/components/shared/error-state';
import { Button } from '@/components/ui/button';
import { SkeletonCard } from '@/components/ui/skeleton';
import { getHttpStatus } from '@/lib/api-errors';
import { getPaymentMethodLabel } from '@/lib/i18n-labels';
import { formatCurrency } from '@/lib/utils';
import { usePayment, usePayments } from '@/queries/use-payments';
import type { Payment, PaymentListItem } from '@/types';
import { RefundDialog } from './components/refund-dialog';
import { neighbours, PAYMENT_DRAWER_KIND } from './lib/payment-panels';
import { usePaymentsList } from './payments-list';
import { PaymentDetailActions, PaymentDetailSections } from './payment-detail-view';
import { usePaymentDetailRights } from './lib/use-payment-detail-rights';

const NO_ROWS: readonly PaymentListItem[] = [];

export function PaymentDrawerTitle({ id }: DetailTitleProps) {
  const { t } = useTranslation();
  return <>{t('payment.detail.title') + id.slice(0, 8)}</>;
}

/** The rows of Incassi as the list shows them now (search, quick filter, filters and order are in the address), so the arrows follow the list. */
function useShownPayments(): { rows: readonly PaymentListItem[]; chipLabel: string | null } {
  const { i18n } = useTranslation();
  const [params] = useSearchParams();
  const list = usePaymentsList({ canCreateBooking: false, canRecordPayment: false });
  const payments = usePayments();
  const all = Array.isArray(payments.data) ? payments.data : NO_ROWS;
  return useMemo(() => {
    const state = readListState(list, params);
    const rows = sortListRows(list, filterListRows(list, all, state), state.sort, i18n.language);
    return { rows, chipLabel: list.chips?.find((chip) => chip.id === state.chip)?.label ?? null };
  }, [list, params, all, i18n.language]);
}

export function PaymentDrawerContent({ id }: DetailContentProps) {
  const { t } = useTranslation();
  const { data: payment, isLoading, isError, error, refetch } = usePayment(id);

  if (isLoading) return <SkeletonCard lines={5} label={t('payment.detail.loading')} />;
  if (isError && getHttpStatus(error) !== 404) return <ErrorState title={t('payment.list.loadError')} error={error} onRetry={() => void refetch()} />;
  if (!payment) {
    return (
      <div className="py-8 text-center" data-testid="payment-panel-not-found">
        <h2 className="mb-2 text-lg font-semibold">{t('payment.detail.notFound')}</h2>
        <p className="text-muted-foreground">{t('payment.detail.notFoundDescription')}</p>
      </div>
    );
  }
  return <PaymentPanel payment={payment} />;
}

function PaymentPanel({ payment }: { payment: Payment }) {
  const { t, i18n } = useTranslation();
  const drawer = useDetailDrawer();
  const [refundOpen, setRefundOpen] = useState(false);
  const { canRefund } = usePaymentDetailRights(payment);
  const { rows, chipLabel } = useShownPayments();
  const { index, previous, next } = neighbours(rows, payment.id);
  const row = rows.find((item) => item.id === payment.id);
  const when = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(row?.processedAt ?? payment.createdAt));
  const move = (target: PaymentListItem | null) => {
    if (target) drawer.open(PAYMENT_DRAWER_KIND, target.id);
  };

  return (
    <div className="space-y-4" data-testid="payment-panel">
      {index >= 0 ? (
        <div className="flex items-center gap-1">
          <p className="flex-1 text-sm text-muted-foreground" data-testid="payment-panel-position">
            {t('payment.panel.position', { list: chipLabel ?? t('nav.payments'), index: index + 1, count: rows.length })}
          </p>
          <Button type="button" variant="ghost" size="icon" className="size-11" disabled={!previous} onClick={() => move(previous)} aria-label={t('payment.panel.previous')} data-testid="payment-panel-previous">
            <ChevronLeft aria-hidden="true" />
          </Button>
          <Button type="button" variant="ghost" size="icon" className="size-11" disabled={!next} onClick={() => move(next)} aria-label={t('payment.panel.next')} data-testid="payment-panel-next">
            <ChevronRight aria-hidden="true" />
          </Button>
        </div>
      ) : null}
      <div>
        <p className="text-lg font-semibold" data-testid="payment-panel-headline">
          {[row?.guestName, formatCurrency(payment.amount, payment.currency || 'EUR', i18n.language)].filter(Boolean).join(' · ')}
        </p>
        <p className="text-sm text-muted-foreground">
          {[t('payment.detail.title') + payment.id.slice(0, 8), getPaymentMethodLabel(payment.method, t), when].join(' · ')}
        </p>
      </div>
      <PaymentDetailSections payment={payment} stacked />
      <PaymentDetailActions payment={payment} onRefund={() => setRefundOpen(true)} />
      {(canRefund || refundOpen) && <RefundDialog payment={payment} open={refundOpen} onOpenChange={setRefundOpen} />}
    </div>
  );
}
