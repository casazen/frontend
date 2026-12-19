import { addDays, endOfMonth, isStayDate, romeDateOf, startOfMonth } from '@/lib/stay-dates';
import type { PaymentListItem, PaymentStatus } from '@/types';

export const PAYMENTS_PATH = '/app/short-rent/payments';
export const PAYMENT_CREATE_PATH = `${PAYMENTS_PATH}/create`;

export const paymentPath = (payment: Pick<PaymentListItem, 'id'>) => `${PAYMENTS_PATH}/${payment.id}`;

const COLLECTED: readonly PaymentStatus[] = ['Completed', 'PartiallyRefunded'];
const WAITING: readonly PaymentStatus[] = ['Pending', 'Processing'];
const GIVEN_BACK: readonly PaymentStatus[] = ['Refunded', 'PartiallyRefunded'];
const NOTHING_COMING: readonly PaymentStatus[] = ['Canceled', 'Failed', 'Refunded'];

/**
 * A row only the host can collect (SR-06b): `Pending`, and neither a Stripe intent nor a transaction id. It is the "pay at the
 * property" row of an on-site booking, or a record the old form left `Pending` for good; recording the payment on its booking
 * closes it (the same rule as the backend, `ManualPaymentService`).
 */
export const isWaitingForTheHost = (payment: PaymentListItem) =>
  payment.status === 'Pending' && !payment.stripePaymentIntentId && !payment.transactionId;

export const isCollected = (payment: PaymentListItem) => COLLECTED.includes(payment.status);
export const isWaiting = (payment: PaymentListItem) => WAITING.includes(payment.status);
export const isGivenBack = (payment: PaymentListItem) => GIVEN_BACK.includes(payment.status);
export const isCanceled = (payment: PaymentListItem) => payment.status === 'Canceled';

export function isIncoming(payment: PaymentListItem, today: string): boolean {
  if (NOTHING_COMING.includes(payment.status)) return false;
  const stayEnd = payment.bookingCheckOut;
  return stayEnd && isStayDate(stayEnd) ? stayEnd >= today : isWaiting(payment);
}

const HAS_ZONE = /(?:Z|[+-]\d{2}:?\d{2})$/i;

function settledInstant(payment: PaymentListItem): string {
  const instant = payment.processedAt ?? payment.createdAt;
  return HAS_ZONE.test(instant) ? instant : `${instant}Z`;
}

export function settledDay(payment: PaymentListItem): string {
  return romeDateOf(settledInstant(payment));
}

export function settledTime(payment: PaymentListItem): number | null {
  const time = Date.parse(settledInstant(payment));
  return Number.isNaN(time) ? null : time;
}

export function dayInRange(day: string, range: { from?: string; to?: string }): boolean {
  if (!day) return !range.from && !range.to;
  return (!range.from || day >= range.from) && (!range.to || day <= range.to);
}

export function monthRange(day: string): string {
  return `${startOfMonth(day)}..${endOfMonth(day)}`;
}

export function previousMonthRange(day: string): string {
  return monthRange(addDays(startOfMonth(day), -1));
}

export interface PaymentsMonth {
  currency: string;
  collectedCents: number;
  waitingCents: number;
  refundedCents: number;
}

/** The three numbers of the month, one set for each currency of the payments: francs and euros are never added together. */
export function summarizeMonth(payments: readonly PaymentListItem[], today: string): PaymentsMonth[] {
  const first = startOfMonth(today);
  const last = endOfMonth(today);
  const months = new Map<string, PaymentsMonth>();
  const monthOf = (currency: string) => {
    let month = months.get(currency);
    if (!month) {
      month = { currency, collectedCents: 0, waitingCents: 0, refundedCents: 0 };
      months.set(currency, month);
    }
    return month;
  };

  for (const payment of payments) {
    const month = monthOf(payment.currency);
    if (isWaiting(payment)) {
      month.waitingCents += payment.amountCents;
      continue;
    }
    const day = settledDay(payment);
    if (!day || day < first || day > last) continue;
    if (isCollected(payment)) month.collectedCents += Math.max(0, payment.amountCents - payment.refundedAmountCents);
    if (isGivenBack(payment)) month.refundedCents += payment.refundedAmountCents;
  }
  return [...months.values()].sort((a, b) => a.currency.localeCompare(b.currency));
}
