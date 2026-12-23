import type { StatusTone } from '@/lib/status-dictionary';
import type { SupplierServiceRequest } from '@/types/service-request';
import { closedWithRefund } from '@/features/service-requests/refund-closure';
import { allowsManualPayment, phaseOf } from './request-model';

export const SUPPLIER_STATES = {
  replyDispute: 'danger',
  underReview: 'info',
  refunding: 'info',
  partlyPaid: 'info',
  notPaid: 'danger',
  paid: 'success',
  transferWaiting: 'warning',
  paymentComing: 'info',
  toAnswer: 'warning',
  backupActive: 'warning',
  backupWaiting: 'info',
  backupAccepted: 'info',
  waitingCustomer: 'info',
  scheduled: 'neutral',
  inProgress: 'neutral',
  toCollect: 'warning',
  late: 'danger',
  rejected: 'neutral',
  cancelled: 'neutral',
} as const satisfies Record<string, StatusTone>;

export type SupplierState = keyof typeof SUPPLIER_STATES;

const OUT_OF_CASAZEN = new Set(['Released', 'Paid', 'PartiallyRefunded', 'Refunded']);

/** What the supplier is paid for a job whose money CasaZen moved: its price, less what went back to the customer. */
export function supplierShare(request: SupplierServiceRequest): { cents: number; of: number } | null {
  const price = request.payment?.netCents ?? (closedWithRefund(request) ? request.price?.amountCents : null);
  if (price == null) return null;
  const refunded = closedWithRefund(request) ? price : (request.payment?.serviceRefundedCents ?? 0);
  return { cents: Math.max(0, price - refunded), of: price };
}

/** The one word that says where a request stands for the supplier, with the complaint and the money before the state of the job. */
export function supplierStateOf(request: SupplierServiceRequest): SupplierState {
  const dispute = request.dispute?.status;
  if (dispute === 'AwaitingSupplier') return 'replyDispute';
  if (dispute === 'AwaitingDecision') return 'underReview';
  const status = request.payment?.status ?? '';
  if (OUT_OF_CASAZEN.has(status) || closedWithRefund(request)) {
    const share = supplierShare(request);
    if (share && share.of > 0 && share.cents === 0) return 'notPaid';
    if (share && share.cents < share.of) return 'partlyPaid';
    return 'paid';
  }
  if (dispute === 'ResolvedForCustomer') return 'refunding';
  if (status === 'TransferFailed') return 'transferWaiting';

  const phase = phaseOf(request);
  switch (phase) {
    case 'toAnswer':
    case 'backupActive':
    case 'backupWaiting':
    case 'backupAccepted':
    case 'scheduled':
    case 'inProgress':
    case 'paid':
    case 'rejected':
      return phase;
    case 'proposalPending':
    case 'quotePending':
      return 'waitingCustomer';
    case 'completed':
      if (!allowsManualPayment(request) && (status === 'Held' || status === 'Disputed')) return 'paymentComing';
      return request.payment?.late ? 'late' : 'toCollect';
    default:
      return 'cancelled';
  }
}
