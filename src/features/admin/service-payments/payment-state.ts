import type { AdminServicePayment } from '@/api/admin-service-payments.api';
import type { StatusTone } from '@/lib/status-dictionary';

export type PaymentState = 'refundFailed' | 'cardDispute' | 'transferWaiting' | 'review' | 'disputed' | 'blocked' | 'held' | 'refunded' | 'partlyRefunded' | 'paid' | 'pending';

export const PAYMENT_TONES: Record<PaymentState, StatusTone> = {
  refundFailed: 'danger',
  cardDispute: 'danger',
  transferWaiting: 'warning',
  review: 'warning',
  disputed: 'warning',
  blocked: 'info',
  held: 'info',
  refunded: 'info',
  partlyRefunded: 'info',
  paid: 'success',
  pending: 'neutral',
};

export function paymentStateOf(payment: AdminServicePayment): PaymentState {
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

/** Where the money of a payment is: what is not refunded and not with the supplier is on CasaZen's account. */
export function paymentMoneyOf(payment: AdminServicePayment) {
  const paidOut = payment.stripeTransferId || payment.status === 'Paid' ? Math.max(0, payment.netCents - payment.refundedCents) : 0;
  return { paidOut, withCasaZen: Math.max(0, payment.amountCents - payment.refundedCents - paidOut) };
}
