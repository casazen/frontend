import type { AdminServicePaymentDetail, AdminServicePaymentRefund } from '@/api/admin-service-payments.api';

const sum = (refunds: readonly AdminServicePaymentRefund[]) => refunds.reduce((total, refund) => total + refund.amountCents, 0);

/** The most that can still go back. Of the money CasaZen holds that is the supplier's price: the guarantee always stays with CasaZen. */
export function refundableCents({ payment, refunds }: AdminServicePaymentDetail): number {
  const held = payment.fundsModel === 'PlatformHeld';
  const open = held
    ? ['Held', 'Disputed', 'TransferFailed'].includes(payment.status) && !payment.stripeTransferId
    : ['Paid', 'PartiallyRefunded'].includes(payment.status) && payment.paidVia === 'Stripe' && Boolean(payment.connectedAccountId);
  if (!open || !payment.stripePaymentIntentId) return 0;
  const gone = sum(refunds.filter((refund) => ['Succeeded', 'Pending', 'RequiresAction'].includes(refund.status)));
  return Math.max(0, (held ? payment.netCents : payment.amountCents) - gone);
}
