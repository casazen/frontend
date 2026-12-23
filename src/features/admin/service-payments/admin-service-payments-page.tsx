import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, CircleCheck, Clock, ExternalLink, Lock, RotateCcw, Undo2, type LucideIcon } from 'lucide-react';
import {
  ADMIN_SERVICE_PAYMENT_VIEWS,
  type AdminServicePayment,
  type AdminServicePaymentCounts,
  type AdminServicePaymentDetail,
  type AdminServicePaymentView,
} from '@/api/admin-service-payments.api';
import { PageHeader } from '@/components/layout/page-header';
import { StatusPill } from '@/components/shared/status/status-pill';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs } from '@/components/ui/tabs';
import { formatMoney } from '@/features/supplier/services/lib/service-money';
import { getServiceCategoryLabel } from '@/lib/i18n-labels';
import type { StatusTone } from '@/lib/status-dictionary';
import { useAdminServicePayment, useAdminServicePaymentCounts, useAdminServicePayments, useRefundAdminServicePayment } from '@/queries/use-admin-service-payments';
import { ErrorRow, LoadingRows, Pager } from '../components/admin-list-parts';
import { ConfirmAdminActionDialog } from '../components/confirm-admin-action-dialog';
import { ServicePaymentMoney } from './service-payment-money';

const PAGE_SIZE = 20;
const VIEW_COUNT: Record<AdminServicePaymentView, keyof AdminServicePaymentCounts> = { All: 'all', Review: 'review', Held: 'held', Paid: 'paid', Refunded: 'refunded' };

const asView = (value: string | null): AdminServicePaymentView =>
  ADMIN_SERVICE_PAYMENT_VIEWS.includes(value as AdminServicePaymentView) ? (value as AdminServicePaymentView) : 'All';

type PaymentState = 'refundFailed' | 'cardDispute' | 'transferWaiting' | 'review' | 'disputed' | 'blocked' | 'held' | 'refunded' | 'partlyRefunded' | 'paid' | 'pending';

const STATE_LOOK: Record<PaymentState, { tone: StatusTone; icon: LucideIcon }> = {
  refundFailed: { tone: 'danger', icon: AlertTriangle },
  cardDispute: { tone: 'danger', icon: AlertTriangle },
  transferWaiting: { tone: 'warning', icon: Clock },
  review: { tone: 'warning', icon: AlertTriangle },
  disputed: { tone: 'warning', icon: Lock },
  blocked: { tone: 'info', icon: Lock },
  held: { tone: 'info', icon: Lock },
  refunded: { tone: 'info', icon: Undo2 },
  partlyRefunded: { tone: 'info', icon: Undo2 },
  paid: { tone: 'success', icon: CircleCheck },
  pending: { tone: 'neutral', icon: Clock },
};

function stateOf(payment: AdminServicePayment): PaymentState {
  if (payment.refundFailed) return 'refundFailed';
  if (payment.cardDisputeId) return 'cardDispute';
  if (payment.status === 'TransferFailed') return 'transferWaiting';
  if (payment.status === 'NeedsReview') return 'review';
  if (payment.status === 'Disputed') return 'disputed';
  if (payment.status === 'Authorized') return 'blocked';
  if (payment.status === 'Held') return 'held';
  if (payment.refundedCents > 0) return payment.refundedCents >= payment.netCents ? 'refunded' : 'partlyRefunded';
  return payment.status === 'Released' || payment.status === 'Paid' ? 'paid' : 'pending';
}

function moneyOf(payment: AdminServicePayment) {
  const paidOut = payment.stripeTransferId || payment.status === 'Paid' ? Math.max(0, payment.netCents - payment.refundedCents) : 0;
  return { paidOut, withCasaZen: Math.max(0, payment.amountCents - payment.refundedCents - paidOut) };
}

function PaymentStateBadge({ payment }: { payment: AdminServicePayment }) {
  const { t } = useTranslation();
  const state = stateOf(payment);
  return (
    <StatusPill tone={STATE_LOOK[state].tone} icon={STATE_LOOK[state].icon} data-state={state}>
      {t(`admin.servicePayments.status.${state}`)}
    </StatusPill>
  );
}

function useServiceName() {
  const { t } = useTranslation();
  return (payment: AdminServicePayment) =>
    payment.serviceName?.trim() || (payment.category ? getServiceCategoryLabel(payment.category, t) : t('admin.servicePayments.payment'));
}

export function AdminServicePaymentsPage() {
  const { t, i18n } = useTranslation();
  const [params, setParams] = useSearchParams();
  const view = asView(params.get('view'));
  const selected = params.get('payment');
  const [pages, setPages] = useState<Partial<Record<AdminServicePaymentView, number>>>({});
  const page = pages[view] ?? 1;
  const list = useAdminServicePayments({ view, page, pageSize: PAGE_SIZE });
  const counts = useAdminServicePaymentCounts().data;
  const nameOf = useServiceName();
  const select = (id: string | null) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (id) next.set('payment', id);
        else next.delete('payment');
        return next;
      },
      { replace: id === null },
    );

  const columns = ['request', 'status', 'paid', 'refunded', 'supplier', 'casazen'] as const;

  return (
    <div className="space-y-6" data-testid="admin-service-payments-page">
      <PageHeader title={t('admin.suppliers.title')} description={t('admin.servicePayments.description')} />
      <Tabs<AdminServicePaymentView>
        label={t('admin.servicePayments.filter')}
        param="view"
        defaultValue="All"
        value={view}
        panelTestId="service-payments-panel"
        items={ADMIN_SERVICE_PAYMENT_VIEWS.map((value) => ({
          value,
          label: t(`admin.servicePayments.views.${value}`),
          count: counts?.[VIEW_COUNT[value]],
          ...(value === 'Review' ? { tone: 'warning' as const } : {}),
          testId: `service-payments-tab-${value}`,
        }))}
      >
        <Card>
          <CardContent className="space-y-4 pt-6">
            {list.isPending ? (
              <LoadingRows />
            ) : list.isError || !list.data ? (
              <ErrorRow error={list.error} message={t('admin.servicePayments.loadError')} onRetry={() => void list.refetch()} />
            ) : list.data.items.length === 0 ? (
              <p className="py-8 text-center text-muted-foreground">{t('admin.servicePayments.empty')}</p>
            ) : (
              <>
                <table className="w-full text-sm max-lg:block" data-testid="service-payments-table">
                  <thead className="max-lg:sr-only">
                    <tr className="border-b text-left text-muted-foreground">
                      {columns.map((column, index) => (
                        <th key={column} scope="col" className={index > 1 ? 'pb-2 pr-4 text-right font-medium' : 'pb-2 pr-4 font-medium'}>
                          {t(`admin.servicePayments.columns.${column}`)}
                        </th>
                      ))}
                      <th scope="col" className="pb-2">
                        <span className="sr-only">{t('admin.servicePayments.open')}</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="max-lg:block">
                    {list.data.items.map((payment) => {
                      const money = (cents: number) => formatMoney(cents, i18n.language, payment.currency);
                      const { paidOut, withCasaZen } = moneyOf(payment);
                      const amounts = [
                        ['paid', payment.amountCents],
                        ['refunded', payment.refundedCents],
                        ['supplier', paidOut],
                        ['casazen', withCasaZen],
                      ] as const;
                      return (
                        <tr key={payment.id} data-testid="service-payments-row" className="border-b last:border-0 max-lg:grid max-lg:grid-cols-2 max-lg:gap-x-3 max-lg:gap-y-1 max-lg:py-3">
                          <th scope="row" className="py-3 pr-4 text-left font-normal max-lg:col-span-2 max-lg:py-1">
                            <span className="block break-words font-medium">{nameOf(payment)}</span>
                            <span className="block break-words text-xs text-muted-foreground">{[payment.supplierName, payment.payerName].filter(Boolean).join(' · ')}</span>
                            <code className="block break-all text-xs text-muted-foreground">{payment.stripePaymentIntentId}</code>
                          </th>
                          <td className="py-3 pr-4 max-lg:col-span-2 max-lg:py-1">
                            <PaymentStateBadge payment={payment} />
                          </td>
                          {amounts.map(([column, cents]) => (
                            <td key={column} className="whitespace-nowrap py-3 pr-4 text-right tabular-nums max-lg:py-1 max-lg:text-left">
                              <span className="block text-xs text-muted-foreground lg:hidden">{t(`admin.servicePayments.columns.${column}`)}</span>
                              {money(cents)}
                            </td>
                          ))}
                          <td className="py-3 text-right max-lg:col-span-2 max-lg:text-left">
                            <Button variant="outline" size="sm" className="min-h-11 lg:min-h-9" onClick={() => select(payment.id)} data-testid="service-payments-open">
                              {t('admin.servicePayments.open')}
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                <Pager page={page} pageSize={PAGE_SIZE} totalCount={list.data.totalCount} onPage={(next) => setPages((current) => ({ ...current, [view]: next }))} />
              </>
            )}
          </CardContent>
        </Card>
      </Tabs>
      {selected ? <PaymentDialog id={selected} onClose={() => select(null)} /> : null}
    </div>
  );
}

function PaymentDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { t } = useTranslation();
  const detail = useAdminServicePayment(id);
  const nameOf = useServiceName();
  const payment = detail.data?.payment;
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl" data-testid="service-payment-dialog">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2">
            {payment ? nameOf(payment) : t('admin.servicePayments.payment')}
            {payment ? <PaymentStateBadge payment={payment} /> : null}
          </DialogTitle>
          <DialogDescription>{payment ? [payment.supplierName, payment.payerName].filter(Boolean).join(' · ') : ''}</DialogDescription>
        </DialogHeader>
        {detail.isPending ? (
          <LoadingRows />
        ) : detail.isError || !detail.data ? (
          <ErrorRow error={detail.error} message={t('admin.servicePayments.loadError')} onRetry={() => void detail.refetch()} />
        ) : (
          <PaymentBody detail={detail.data} />
        )}
      </DialogContent>
    </Dialog>
  );
}

function PaymentBody({ detail }: { detail: AdminServicePaymentDetail }) {
  const { t, i18n } = useTranslation();
  const { payment, refunds } = detail;
  const retry = useRefundAdminServicePayment(payment.id);
  const [asking, setAsking] = useState(false);
  const failed = payment.refundFailed ? refunds[refunds.length - 1] : undefined;
  const amount = failed ? formatMoney(failed.amountCents, i18n.language, payment.currency) : '';

  return (
    <div className="space-y-5 text-sm">
      <p className="rounded-xl border border-border bg-muted/40 p-3" data-testid="service-payment-next">
        {t(`admin.servicePayments.next.${stateOf(payment)}`, { amount })}
      </p>
      <ServicePaymentMoney detail={detail} />
      <dl className="grid gap-3 sm:grid-cols-2">
        {[
          ['account', payment.connectedAccountId],
          ['group', payment.transferGroup],
        ].map(([key, value]) =>
          value ? (
            <div key={key} className="min-w-0">
              <dt className="text-xs text-muted-foreground">{t(`admin.servicePayments.refs.${key}`)}</dt>
              <dd className="break-all font-mono text-xs">{value}</dd>
            </div>
          ) : null,
        )}
      </dl>
      <div className="flex flex-wrap justify-end gap-2">
        {payment.stripePaymentIntentId ? (
          <Button asChild variant="outline">
            <a href={`https://dashboard.stripe.com/payments/${encodeURIComponent(payment.stripePaymentIntentId)}`} target="_blank" rel="noreferrer">
              <ExternalLink aria-hidden="true" />
              {t('admin.servicePayments.openStripe')}
            </a>
          </Button>
        ) : null}
        {failed ? (
          <Button onClick={() => setAsking(true)} disabled={retry.isPending} data-testid="service-payment-retry">
            <RotateCcw aria-hidden="true" />
            {t('admin.servicePayments.retry.open')}
          </Button>
        ) : null}
      </div>
      {asking && failed ? (
        <ConfirmAdminActionDialog
          title={t('admin.servicePayments.retry.title', { amount })}
          description={t('admin.servicePayments.retry.text', { payer: payment.payerName ?? t('admin.servicePayments.customer') })}
          confirmLabel={t('admin.servicePayments.retry.confirm')}
          isPending={retry.isPending}
          onCancel={() => setAsking(false)}
          onConfirm={() =>
            retry.mutate(
              { amountCents: failed.amountCents, reason: t('admin.servicePayments.retry.reason'), keepCommission: payment.fundsModel === 'PlatformHeld' },
              { onSettled: () => setAsking(false) },
            )
          }
        />
      ) : null}
    </div>
  );
}
