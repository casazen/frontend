import { useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import type { AdminServicePayment, AdminServicePaymentDetail } from '@/api/admin-service-payments.api';
import { PanelFacts, PanelSection } from '@/components/shared/panel-section';
import { Alert, type AlertVariant } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { exactMoney } from '@/lib/exact-money';
import { getProblemMessage } from '@/lib/api-errors';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { useAdminServicePayment } from '@/queries/use-admin-service-payments';
import { cardDisputeOpen, cardDisputeToAnswer, failedRefund, paymentSplit, paymentStatusView, refundInProgress, refundableCents, stripePaymentUrl, supplierShare } from '../lib/service-payment';
import { CopyId } from './copy-id';
import { MoneySplitList, PaymentMovements, TonePill } from './payment-money';
import { ServiceRefundDialog } from './service-refund-dialog';

export function PaymentStatusPill({ payment, refunds }: { payment: AdminServicePayment; refunds?: AdminServicePaymentDetail['refunds'] }) {
  const { t } = useTranslation();
  const view = paymentStatusView(payment, refunds);
  return <TonePill tone={view.tone} testId="service-payment-status">{t(`admin.servicePayments.status.${view.key}`)}</TonePill>;
}

export function ServicePaymentPanelStatus({ row }: { row: AdminServicePayment }) {
  const { data } = useAdminServicePayment(row.id);
  return <PaymentStatusPill payment={data?.payment ?? row} refunds={data?.refunds} />;
}

function PaymentNotice({ detail }: { detail: AdminServicePaymentDetail }) {
  const { t, i18n } = useTranslation();
  const { payment, refunds } = detail;
  const money = (cents: number) => exactMoney(cents, i18n.language, payment.currency);
  const when = (instant: string) => formatRomeDateTime(instant, i18n.language, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const notice = (variant: AlertVariant, key: string, options: Record<string, unknown> = {}, more?: string | null) => (
    <Alert variant={variant} title={t(`admin.servicePayments.notice.${key}.title`, options)} data-testid="service-payment-notice" data-notice={key}>
      <p>{t(`admin.servicePayments.notice.${key}.text`, options)}</p>
      {more ? <p className="mt-1 font-semibold">{more}</p> : null}
    </Alert>
  );

  if (cardDisputeToAnswer(payment)) {
    return notice('danger', 'cardDispute', {}, payment.cardDisputeDueBy ? t('admin.servicePayments.notice.answerBy', { when: when(payment.cardDisputeDueBy) }) : null);
  }
  if (cardDisputeOpen(payment)) return notice('info', 'cardDisputeReview');
  const failed = failedRefund(refunds);
  if (failed) return notice('danger', 'refundFailed', { amount: money(failed.amountCents) }, t('admin.servicePayments.notice.refundFailed.next'));
  const going = refundInProgress(refunds);
  if (going) return notice('info', 'refundPending', { amount: money(going.amountCents) });
  switch (payment.status) {
    case 'TransferFailed':
      return notice('warning', payment.transferFailureCode === 'account_not_ready' ? 'accountNotReady' : 'transferFailed', {},
        payment.transferNextAttemptAt ? t('admin.servicePayments.notice.nextAttempt', { when: when(payment.transferNextAttemptAt) }) : null);
    case 'NeedsReview':
      return notice('danger', 'needsReview', {}, payment.failureCode);
    case 'Disputed':
      return notice('warning', 'disputed');
    case 'Held':
      return payment.releaseAt ? notice('info', 'held', { when: when(payment.releaseAt) }) : notice('info', 'heldNoDate');
    case 'Failed':
      return notice('warning', 'failed', {}, payment.failureCode);
    case 'Authorized':
      return notice('info', 'authorized');
    case 'Requested':
    case 'Processing':
      return notice('info', 'unpaid');
    case 'Released':
    case 'Paid':
      return payment.refundedCents > 0 ? notice('info', 'partlyRefunded', { amount: money(payment.refundedCents) }) : notice('success', 'fine');
    case 'PartiallyRefunded':
    case 'Refunded':
      return notice('info', supplierShare(payment) > 0 ? 'partlyRefunded' : 'refunded', { amount: money(payment.refundedCents) });
    default:
      return null;
  }
}

export function ServicePaymentPanel({ id }: { id: string }) {
  const { t, i18n } = useTranslation();
  const query = useAdminServicePayment(id);
  if (query.isPending) return <Skeleton className="h-64 w-full" />;
  if (!query.data) {
    return (
      <Alert variant="danger" action={<Button variant="outline" size="sm" onClick={() => void query.refetch()}>{t('admin.servicePayments.retry')}</Button>}>
        {getProblemMessage(query.error, t) ?? t('admin.servicePayments.detailError')}
      </Alert>
    );
  }
  const { payment } = query.data;
  const split = paymentSplit(payment);
  const held = payment.fundsModel === 'PlatformHeld' && ['Held', 'Disputed', 'TransferFailed', 'NeedsReview'].includes(payment.status);
  return (
    <div className="space-y-4" data-testid="service-payment-panel">
      <PaymentNotice detail={query.data} />
      {split.paid > 0 ? (
        <PanelSection title={t('admin.servicePayments.split.title', { amount: exactMoney(split.paid, i18n.language, payment.currency) })}>
          <MoneySplitList split={split} currency={payment.currency} held={held} testId="service-payment-split" />
        </PanelSection>
      ) : null}
      <PanelSection title={t('admin.servicePayments.movements.title')}><PaymentMovements detail={query.data} /></PanelSection>
      <PanelSection title={t('admin.servicePayments.ids.title')}>
        <PanelFacts items={[
          ...(payment.connectedAccountId ? [[t('admin.servicePayments.ids.account'), <CopyId key="account" id={payment.connectedAccountId} label={t('admin.servicePayments.ids.account')} />] as const] : []),
          ...(payment.transferGroup ? [[t('admin.servicePayments.ids.transferGroup'), <CopyId key="group" id={payment.transferGroup} label={t('admin.servicePayments.ids.transferGroup')} />] as const] : []),
          [t('admin.servicePayments.ids.request'), <CopyId key="request" id={payment.serviceRequestId} label={t('admin.servicePayments.ids.request')} />],
          [t('admin.servicePayments.commission'), `${exactMoney(payment.commissionCents, i18n.language, payment.currency)} (${new Intl.NumberFormat(i18n.language).format(payment.commissionPercent)}%)`],
        ]} />
      </PanelSection>
    </div>
  );
}

export function StripePaymentLink({ payment, primary = false }: { payment: AdminServicePayment; primary?: boolean }) {
  const { t } = useTranslation();
  const href = stripePaymentUrl(payment);
  return href ? (
    <Button asChild variant={primary ? 'ink' : 'outline'}>
      <a href={href} target="_blank" rel="noopener noreferrer"><ExternalLink className="size-4" aria-hidden="true" />{t('admin.servicePayments.openStripe')}<span className="sr-only"> {t('listView.row.newTab')}</span></a>
    </Button>
  ) : null;
}

export function ServicePaymentPanelFooter({ row }: { row: AdminServicePayment }) {
  const { t } = useTranslation();
  const [dialog, setDialog] = useState<'refund' | 'again' | null>(null);
  const { data } = useAdminServicePayment(row.id);
  if (!data) return null;
  const { payment, refunds } = data;
  const failed = failedRefund(refunds);
  const refundable = refundableCents(data);
  const canSendAgain = failed !== undefined && failed.amountCents <= refundable;
  return (
    <>
      <StripePaymentLink payment={payment} primary={cardDisputeToAnswer(payment)} />
      {payment.status === 'Disputed' && !cardDisputeOpen(payment) && !failed ? (
        <Button asChild variant="outline"><Link to="/app/admin/service-disputes?chip=all">{t('admin.servicePayments.openDisputes')}</Link></Button>
      ) : null}
      {payment.status === 'TransferFailed' ? (
        <Button asChild variant="outline"><Link to={`/app/admin/suppliers?q=${encodeURIComponent(payment.supplierName)}`}>{t('admin.servicePayments.openSupplier')}</Link></Button>
      ) : null}
      {refundable > 0 ? <Button variant="outline" onClick={() => setDialog('refund')} data-testid="service-payment-refund">{t('admin.servicePayments.refund.open')}</Button> : null}
      {canSendAgain ? <Button variant="ink" onClick={() => setDialog('again')} data-testid="service-payment-refund-again">{t('admin.servicePayments.refund.again')}</Button> : null}
      {dialog ? <ServiceRefundDialog detail={data} again={dialog === 'again' ? failed : undefined} onClose={() => setDialog(null)} /> : null}
    </>
  );
}
