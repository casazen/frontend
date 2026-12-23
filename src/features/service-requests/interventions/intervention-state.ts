import type { StatusTone } from '@/lib/status-dictionary';
import type { ServiceRequest } from '@/types/service-request';
import { paymentOutcomeOf } from '../payment-outcome';
import { needsAuthorization } from '../prepayment';
import { closedWithRefund } from '../refund-closure';
import { hostActionKind } from './intervention-model';

const HELD = new Set(['Held', 'TransferFailed', 'Disputed']);

export const INTERVENTION_STATES = {
  problemReported: 'warning',
  underReview: 'warning',
  refunding: 'info',
  refunded: 'info',
  partlyRefunded: 'info',
  paid: 'success',
  paidDisputeClosed: 'neutral',
  quote: 'warning',
  proposal: 'warning',
  authorize: 'warning',
  waiting: 'warning',
  taken: 'neutral',
  working: 'neutral',
  amount: 'warning',
  toCheck: 'warning',
  toPay: 'warning',
  completed: 'neutral',
  rejected: 'danger',
  cancelled: 'neutral',
} as const satisfies Record<string, StatusTone>;

export type InterventionState = keyof typeof INTERVENTION_STATES;

/** The one word that says where an intervention stands for the host: it joins the state of the job, of its money and of the complaint. */
export function interventionStateOf(request: ServiceRequest): InterventionState {
  const dispute = request.dispute?.status;
  if (dispute === 'AwaitingSupplier') return 'problemReported';
  if (dispute === 'AwaitingDecision') return 'underReview';
  const outcome = paymentOutcomeOf(request);
  if (dispute === 'ResolvedForCustomer' && !outcome && HELD.has(request.paymentStatus ?? '')) return 'refunding';
  if (outcome === 'paid') return dispute ? 'paidDisputeClosed' : 'paid';
  if (outcome) return outcome;
  if (closedWithRefund(request)) return 'refunded';

  switch (request.status) {
    case 'Richiesto':
      if (request.quote) return 'quote';
      if (request.proposal) return 'proposal';
      return needsAuthorization(request) ? 'authorize' : 'waiting';
    case 'PresoInCarico':
      return 'taken';
    case 'InCorso':
      return 'working';
    case 'Completato':
      if (hostActionKind(request) === 'confirmFinalAmount') return 'amount';
      if (HELD.has(request.paymentStatus ?? '')) return 'toCheck';
      return hostActionKind(request) === 'none' ? 'completed' : 'toPay';
    case 'Pagato':
      return 'paid';
    case 'Rifiutato':
      return 'rejected';
    default:
      return 'cancelled';
  }
}
