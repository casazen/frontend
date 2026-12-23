import { ApiClient } from '@/api/client';
import type { PagedResult } from '@/types/users.types';

export type AdminServicePaymentStatus =
  | 'Requested' | 'Processing' | 'Paid' | 'Failed' | 'Canceled' | 'PartiallyRefunded' | 'Refunded' | 'NeedsReview'
  | 'Authorized' | 'Held' | 'Released' | 'Disputed' | 'TransferFailed';

export const ADMIN_SERVICE_PAYMENT_STATUSES: readonly AdminServicePaymentStatus[] = [
  'Requested', 'Processing', 'Authorized', 'Held', 'Disputed', 'TransferFailed', 'NeedsReview', 'Paid', 'Released', 'PartiallyRefunded', 'Refunded', 'Failed', 'Canceled',
];

/** The groups of the list, as the server makes them: what is to check is in no other group. */
export const ADMIN_SERVICE_PAYMENT_VIEWS = ['All', 'Review', 'Held', 'Paid', 'Refunded'] as const;
export type AdminServicePaymentView = (typeof ADMIN_SERVICE_PAYMENT_VIEWS)[number];

export interface AdminServicePaymentCounts {
  all: number;
  review: number;
  held: number;
  paid: number;
  refunded: number;
}

export type AdminServiceRefundStatus = 'Pending' | 'Succeeded' | 'Failed' | 'Canceled' | 'RequiresAction';

export interface AdminServicePayment {
  id: string;
  serviceRequestId: string;
  supplierOrgId: string;
  supplierName: string;
  payerOrgId: string | null;
  payerName: string | null;
  propertyName?: string | null;
  serviceName: string | null;
  category: string | null;
  status: AdminServicePaymentStatus;
  paidVia: 'Stripe' | 'Offline' | null;
  amountCents: number;
  currency: string;
  commissionPercent: number;
  commissionCents: number;
  netCents: number;
  refundedCents: number;
  commissionRefundedCents: number;
  requestedAt: string;
  lateAt: string | null;
  paidAt: string | null;
  failureCode: string | null;
  stripePaymentIntentId: string | null;
  stripeChargeId: string | null;
  connectedAccountId: string | null;
  createdAt: string;
  fundsModel: 'DirectCharge' | 'PlatformHeld';
  authorizedAt?: string | null;
  capturedAt: string | null;
  releaseAt: string | null;
  releasedAt: string | null;
  stripeTransferId: string | null;
  transferGroup: string | null;
  transferAttempts: number;
  transferFailureCode: string | null;
  transferNextAttemptAt: string | null;
  cardDisputeId: string | null;
  cardDisputeStatus: string | null;
  cardDisputeAt: string | null;
  /** Until when the bank accepts an answer. Missing on the disputes received before it was kept. */
  cardDisputeDueBy?: string | null;
  /** The payment is in the test environment of Stripe. */
  stripeTestMode?: boolean;
  /** The last refund was refused by Stripe and none took its place. */
  refundFailed: boolean;
}

export interface AdminServicePaymentRefund {
  id: string;
  sequence: number;
  amountCents: number;
  status: AdminServiceRefundStatus;
  origin: 'Admin' | 'Stripe' | 'System';
  stripeRefundId: string | null;
  failureCode: string | null;
  reason: string | null;
  commissionRefundedCents: number;
  createdAt: string;
  completedAt: string | null;
}

export interface AdminServicePaymentDetail {
  payment: AdminServicePayment;
  refunds: AdminServicePaymentRefund[];
}

export interface AdminServicePaymentQuery {
  view: AdminServicePaymentView;
  status?: AdminServicePaymentStatus;
  supplierOrgId?: string;
  late?: boolean;
  from?: string;
  to?: string;
  page: number;
  pageSize: number;
}

export interface RefundServicePayment {
  amountCents: number;
  reason: string | null;
  keepCommission: boolean;
}

export const AdminServicePaymentsApi = {
  list: (query: AdminServicePaymentQuery): Promise<PagedResult<AdminServicePayment>> =>
    ApiClient.get<PagedResult<AdminServicePayment>>('/admin/supplier-payments', { ...query }),

  counts: (): Promise<AdminServicePaymentCounts> => ApiClient.get<AdminServicePaymentCounts>('/admin/supplier-payments/counts'),

  get: (id: string): Promise<AdminServicePaymentDetail> => ApiClient.get<AdminServicePaymentDetail>(`/admin/service-payments/${encodeURIComponent(id)}`),

  refund: (id: string, body: RefundServicePayment): Promise<AdminServicePaymentRefund> =>
    ApiClient.post<AdminServicePaymentRefund>(`/admin/service-payments/${encodeURIComponent(id)}/refund`, body),

  exportMonth: (month: string): Promise<Blob> => ApiClient.getBlob(`/admin/supplier-payments/export?month=${encodeURIComponent(month)}`),
};
