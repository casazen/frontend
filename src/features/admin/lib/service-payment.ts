import type { AdminServicePayment, AdminServicePaymentDetail, AdminServicePaymentRefund, AdminServicePaymentStatus } from '@/api/admin-service-payments.api';
import type { StatusTone } from '@/lib/status-dictionary';

export type PaymentGroup = 'all' | 'check' | 'held' | 'paid' | 'refunded';

// A refund Stripe refused leaves the payment `Disputed`, and the list does not say it: the whole status is among those to check.
export const PAYMENT_GROUPS: Readonly<Record<PaymentGroup, readonly AdminServicePaymentStatus[] | null>> = {
  all: null,
  check: ['NeedsReview', 'TransferFailed', 'Disputed'],
  held: ['Held', 'Disputed'],
  paid: ['Paid', 'Released'],
  refunded: ['PartiallyRefunded', 'Refunded'],
};

const NOT_CHARGED: readonly AdminServicePaymentStatus[] = ['Requested', 'Processing', 'Authorized', 'Failed', 'Canceled'];

export interface MoneySplit {
  paid: number;
  refunded: number;
  supplier: number;
  casazen: number;
}

/** Where the money of a payment is. Paid is always refunded + supplier + CasaZen: what is not with the other two is with CasaZen. */
export function paymentSplit(payment: AdminServicePayment): MoneySplit {
  if (NOT_CHARGED.includes(payment.status) || !(payment.paidAt || payment.capturedAt)) return { paid: 0, refunded: 0, supplier: 0, casazen: 0 };
  const paid = payment.amountCents;
  const refunded = Math.min(payment.refundedCents, paid);
  const supplier = payment.fundsModel === 'DirectCharge' || payment.stripeTransferId ? supplierShare(payment) : 0;
  return { paid, refunded, supplier, casazen: paid - refunded - supplier };
}

/** What the supplier is due after the refunds: its price without the part of the refunds that is not CasaZen's commission. */
export function supplierShare(payment: Pick<AdminServicePayment, 'netCents' | 'refundedCents' | 'commissionRefundedCents'>): number {
  return Math.max(0, payment.netCents - Math.max(0, payment.refundedCents - payment.commissionRefundedCents));
}

const isInProgress = (refund: AdminServicePaymentRefund) => refund.status === 'Pending' || refund.status === 'RequiresAction';
const lastRefund = (refunds: readonly AdminServicePaymentRefund[]) => [...refunds].sort((a, b) => b.sequence - a.sequence)[0];

export function refundInProgress(refunds: readonly AdminServicePaymentRefund[]): AdminServicePaymentRefund | undefined {
  return refunds.find(isInProgress);
}

/** The refund Stripe refused, while it is still the last word: a later one that is going or done takes its place. */
export function failedRefund(refunds: readonly AdminServicePaymentRefund[]): AdminServicePaymentRefund | undefined {
  const last = lastRefund(refunds);
  return last?.status === 'Failed' && !refunds.some(isInProgress) ? last : undefined;
}

const OPEN_CARD_DISPUTE = ['warning_needs_response', 'warning_under_review', 'needs_response', 'under_review'];

export const cardDisputeOpen = (payment: AdminServicePayment) => payment.cardDisputeId !== null && OPEN_CARD_DISPUTE.includes(payment.cardDisputeStatus ?? '');
export const cardDisputeToAnswer = (payment: AdminServicePayment) => payment.cardDisputeId !== null && (payment.cardDisputeStatus ?? '').endsWith('needs_response');

/** What can still be given back, with the rules of the server: money CasaZen holds until the transfer, or a direct charge paid by card. */
export function refundLimits({ payment, refunds }: AdminServicePaymentDetail): { all: number; keepingCommission: number | null } {
  const held = payment.fundsModel === 'PlatformHeld';
  const open = held
    ? ['Held', 'Disputed', 'TransferFailed'].includes(payment.status) && !payment.stripeTransferId
    : ['Paid', 'PartiallyRefunded'].includes(payment.status) && payment.paidVia === 'Stripe' && Boolean(payment.connectedAccountId);
  if (!open || !payment.stripePaymentIntentId) return { all: 0, keepingCommission: null };
  const sum = (rows: readonly AdminServicePaymentRefund[]) => rows.reduce((total, row) => total + row.amountCents, 0);
  const gone = sum(refunds.filter((refund) => refund.status === 'Succeeded')) + sum(refunds.filter(isInProgress));
  return {
    all: Math.max(0, payment.amountCents - gone),
    keepingCommission: held ? Math.max(0, payment.netCents - gone) : null,
  };
}

export interface PaymentStatusView {
  key: string;
  tone: StatusTone;
}

const STATUS_TONE: Record<AdminServicePaymentStatus, StatusTone> = {
  Requested: 'neutral',
  Processing: 'info',
  Authorized: 'info',
  Paid: 'success',
  Failed: 'danger',
  Canceled: 'neutral',
  PartiallyRefunded: 'info',
  Refunded: 'info',
  NeedsReview: 'danger',
  Held: 'neutral',
  Released: 'success',
  Disputed: 'warning',
  TransferFailed: 'warning',
};

/** `refunds` only where the detail was read: the list does not know them. */
export function paymentStatusView(payment: AdminServicePayment, refunds: readonly AdminServicePaymentRefund[] = []): PaymentStatusView {
  if (cardDisputeOpen(payment)) return { key: 'CardDispute', tone: 'danger' };
  if (failedRefund(refunds)) return { key: 'RefundFailed', tone: 'danger' };
  if (payment.status === 'Released' && payment.refundedCents > 0) return { key: 'PartiallyRefunded', tone: 'info' };
  // Held money goes to this status only when nothing is left for the supplier: the client had everything but the guarantee.
  if (payment.status === 'PartiallyRefunded' && payment.fundsModel === 'PlatformHeld' && !payment.stripeTransferId) return { key: 'Refunded', tone: 'info' };
  return { key: payment.status in STATUS_TONE ? payment.status : 'unknown', tone: STATUS_TONE[payment.status] ?? 'neutral' };
}

/** Only a payment on CasaZen's own account: a direct charge is on the supplier's and has another address. */
export function stripePaymentUrl(payment: Pick<AdminServicePayment, 'fundsModel' | 'stripePaymentIntentId'>): string | null {
  if (payment.fundsModel !== 'PlatformHeld' || !/^pi_\w+$/.test(payment.stripePaymentIntentId ?? '')) return null;
  const test = String(import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY ?? '').startsWith('pk_test_') ? 'test/' : '';
  return `https://dashboard.stripe.com/${test}payments/${payment.stripePaymentIntentId}`;
}

export const shortRequestId = (id: string) => id.slice(0, 8).toUpperCase();
