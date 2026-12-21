export const RECEIVABLE_FILTERS = ['all', 'overdue', 'due_soon', 'link_sent', 'from_guest', 'from_channel'] as const;

export type ReceivableFilter = (typeof RECEIVABLE_FILTERS)[number];

export type ReceivablePayer = 'guest' | 'channel';

export type ReceivableStatus = 'overdue' | 'due_soon' | 'upcoming' | 'from_channel';

export interface PaymentReceivable {
  bookingId: string;
  bookingCode: string;
  propertyId: string;
  propertyName: string;
  guestName: string;
  checkInDate: string;
  checkOutDate: string;
  payer: ReceivablePayer;
  /** The arrival: the guest pays at the latest when they arrive. */
  dueDate: string;
  currency: string;
  total: number;
  collected: number;
  amount: number;
  status: ReceivableStatus;
  paymentLinkSentAt: string | null;
}

/** One entry per currency for every row of the filter, never summed across currencies. */
export interface PaymentReceivableTotal {
  currency: string;
  amount: number;
  count: number;
  overdueAmount: number;
  overdueCount: number;
}

export interface PaymentReceivablePage {
  items: PaymentReceivable[];
  totalCount: number;
  page: number;
  pageSize: number;
  totals: PaymentReceivableTotal[];
  /** Rows per filter, whatever the filter of the page; servers before it leave it out. */
  counts?: Partial<Record<ReceivableFilter, number>>;
}

export interface PaymentReceivableQuery {
  filter: ReceivableFilter;
  page: number;
  pageSize?: number;
  propertyId?: string;
}
