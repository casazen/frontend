import type { ServiceRequest } from '@/types/service-request';
import type { StatusTone } from '@/lib/status-dictionary';

export type PaymentOutcome = 'paid' | 'partlyRefunded' | 'refunded';

type OutcomeRequest = Pick<ServiceRequest, 'status' | 'paymentStatus' | 'paymentAmountCents' | 'paymentRefundedCents' | 'paymentGuaranteeCents'>;

const SETTLED = new Set(['Released', 'Paid', 'PartiallyRefunded', 'Refunded']);

/** How the money of a job ended for the host. The guarantee is never given back, so the whole price of the supplier is a full refund. */
export function paymentOutcomeOf(request: OutcomeRequest): PaymentOutcome | null {
  const refunded = request.paymentRefundedCents ?? 0;
  if (!SETTLED.has(request.paymentStatus ?? '')) return null;
  if (refunded > 0) {
    const price = (request.paymentAmountCents ?? 0) - (request.paymentGuaranteeCents ?? 0);
    return refunded >= price ? 'refunded' : 'partlyRefunded';
  }
  return request.status === 'Pagato' ? 'paid' : null;
}

export const OUTCOME_TONE: Record<PaymentOutcome, StatusTone> = { paid: 'success', partlyRefunded: 'info', refunded: 'info' };
