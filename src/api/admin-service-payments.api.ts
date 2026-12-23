import { ApiClient } from '@/api/client';

export const ADMIN_SERVICE_PAYMENT_VIEWS = ['All', 'Review', 'Held', 'Paid', 'Refunded'] as const;
export type AdminServicePaymentView = (typeof ADMIN_SERVICE_PAYMENT_VIEWS)[number];

export const ADMIN_SERVICE_PAYMENT_STATUSES = [
  'Requested', 'Processing', 'Authorized', 'Held', 'Disputed', 'TransferFailed', 'NeedsReview', 'Paid', 'Released', 'PartiallyRefunded', 'Refunded', 'Failed', 'Canceled',
] as const;

export interface AdminServicePaymentQuery {
  view: AdminServicePaymentView;
  status?: string;
  supplierOrgId?: string;
  late?: boolean;
  from?: string;
  to?: string;
  page: number;
  pageSize: number;
}

export interface AdminServicePayment {
  id: string;
  serviceRequestId: string;
  supplierOrgId?: string;
  supplierName: string;
  payerName: string | null;
  propertyName?: string | null;
  serviceName: string | null;
  category: string | null;
  status: string;
  paidVia: string | null;
  amountCents: number;
  currency: string;
  commissionCents: number;
  netCents: number;
  refundedCents: number;
  paidAt: string | null;
  createdAt: string;
  fundsModel: 'DirectCharge' | 'PlatformHeld' | (string & {});
  authorizedAt?: string | null;
  capturedAt: string | null;
  releaseAt: string | null;
  releasedAt: string | null;
  stripePaymentIntentId: string | null;
  stripeChargeId: string | null;
  stripeTransferId: string | null;
  transferGroup: string | null;
  connectedAccountId: string | null;
  transferAttempts?: number;
  transferFailureCode: string | null;
  transferNextAttemptAt: string | null;
  cardDisputeId: string | null;
  cardDisputeStatus: string | null;
  cardDisputeAt: string | null;
  refundFailed: boolean;
}

export interface AdminServicePaymentRefund {
  id: string;
  sequence: number;
  amountCents: number;
  status: string;
  stripeRefundId: string | null;
  failureCode: string | null;
  createdAt: string;
  completedAt: string | null;
}

export interface AdminServicePaymentDetail {
  payment: AdminServicePayment;
  refunds: AdminServicePaymentRefund[];
}

export interface AdminServicePaymentCounts {
  all: number;
  review: number;
  held: number;
  paid: number;
  refunded: number;
}

export interface RefundAdminServicePayment {
  amountCents: number;
  reason: string | null;
  keepCommission: boolean;
}

export const AdminServicePaymentsApi = {
  list: (query: AdminServicePaymentQuery) =>
    ApiClient.get<{ items: AdminServicePayment[]; totalCount: number; page: number; pageSize: number }>('/admin/supplier-payments', { ...query }),
  counts: () => ApiClient.get<AdminServicePaymentCounts>('/admin/supplier-payments/counts'),
  exportMonth: (month: string) => ApiClient.getBlob(`/admin/supplier-payments/export?month=${encodeURIComponent(month)}`),
  get: (id: string) => ApiClient.get<AdminServicePaymentDetail>(`/admin/service-payments/${encodeURIComponent(id)}`),
  refund: (id: string, body: RefundAdminServicePayment) =>
    ApiClient.post<AdminServicePaymentRefund>(`/admin/service-payments/${encodeURIComponent(id)}/refund`, body),
};
