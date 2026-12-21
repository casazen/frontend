import { currencyOr } from '@/features/supplier/services/lib/service-money';
import { supplierOrderState } from './guest-supplier-order-copy';

export interface GuestSupplierOrder {
  id: string;
  serviceName: string;
  supplierName: string;
  state: string;
  requestedFor: string;
  completedAt: string | null;
  supplierPriceCents: number;
  commissionCents: number;
  totalCents: number;
  refundCents: number;
  refundStatus?: 'processing' | 'failed' | 'review' | 'succeeded' | 'not_requested' | null;
  refundRequestedCents?: number;
  bankDisputeStatus?: 'open' | 'lost' | 'closed' | 'recovery_pending' | null;
  documentPlan?: {
    sellerOrgId: string;
    guestGrossCents: number;
    guestRefundCents: number;
    commission: {
      issuerRole: 'host' | 'platform';
      issuerOrgId: string | null;
      debtorOrgId: string;
      grossCents: number;
      refundedCents: number;
    } | null;
  } | null;
  hostOrigin: boolean;
  currency?: string;
  guaranteed?: boolean;
  maxRefundCents?: number;
  stripeSandbox?: boolean;
  stripeLive?: boolean;
  scheduledEndUtc?: string | null;
  completionReport?: string | null;
  payout?: { cardFeeCents?: number | null; supplierTransferCents?: number; supplierTransferred?: boolean } | null;
  stripeDeferred?: boolean;
  requestNote: string | null;
  complaint: string | null;
  supplierReply: string | null;
  decision: string | null;
}

export const GUEST_ORDER_REFRESH_MS = 15_000;

export function orderNeedsUpdates(order: GuestSupplierOrder): boolean {
  return order.refundStatus === 'processing' || ['PendingQuote', 'Quoted', 'Authorized', 'CardSaved', 'PaymentActionRequired', 'PaymentFailed', 'PaymentProcessing', 'Accepted', 'Disputed'].includes(order.state);
}

export const orderStatus = (state: string, language = 'it', live = false) => supplierOrderState(live && state === 'CardSaved' ? 'saved' : state, language);
export const orderMoney = (cents: number, language = 'it', currency?: string | null) =>
  new Intl.NumberFormat(language, { style: 'currency', currency: currencyOr(currency) }).format(cents / 100);

export function orderOwner(order: Pick<GuestSupplierOrder, 'state' | 'decision' | 'hostOrigin' | 'supplierReply'>) {
  switch (order.state) {
    case 'PendingQuote': return 'supplierQuote';
    case 'Authorized':
    case 'CardSaved': return 'supplierApproval';
    case 'Quoted': return 'guestQuote';
    case 'PaymentActionRequired':
    case 'PaymentFailed': return 'guestPayment';
    case 'Accepted': return 'supplierWork';
    case 'Disputed':
      if (order.decision) return null;
      if (!order.supplierReply) return 'supplierReply';
      return order.hostOrigin ? 'hostReview' : 'platformReview';
    default: return null;
  }
}

export function orderedServices(orders: GuestSupplierOrder[], role: 'guest' | 'host' | 'supplier' | 'admin') {
  const actor = role === 'admin' ? 'platform' : role;
  function rank(order: GuestSupplierOrder) {
    const owner = orderOwner(order);
    if (owner?.startsWith(actor) && owner !== 'supplierWork') return 0;
    return orderNeedsUpdates(order) ? 1 : 2;
  }
  return [...orders].sort((a, b) => rank(a) - rank(b) ||
    (rank(a) === 2 ? -1 : 1) * (Date.parse(a.requestedFor) - Date.parse(b.requestedFor)));
}
