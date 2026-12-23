import { ApiClient } from '@/api/client';
import type { PagedResult } from '@/types/users.types';

export type AdminServicePaymentStatus =
  | 'Requested' | 'Processing' | 'Paid' | 'Failed' | 'Canceled' | 'PartiallyRefunded' | 'Refunded' | 'NeedsReview'
  | 'Authorized' | 'Held' | 'Released' | 'Disputed' | 'TransferFailed';

export const ADMIN_SERVICE_PAYMENT_STATUSES: readonly AdminServicePaymentStatus[] = [
  'Requested', 'Processing', 'Authorized', 'Held', 'Disputed', 'TransferFailed', 'NeedsReview', 'Paid', 'Released', 'PartiallyRefunded', 'Refunded', 'Failed', 'Canceled',
];

export type AdminServiceRefundStatus = 'Pending' | 'Succeeded' | 'Failed' | 'Canceled' | 'RequiresAction';

export interface AdminServicePayment {
  id: string;
  serviceRequestId: string;
  supplierOrgId: string;
  supplierName: string;
  payerOrgId: string | null;
  payerName: string | null;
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
  connectedAccountId: string | null;
  createdAt: string;
  fundsModel: 'DirectCharge' | 'PlatformHeld';
  capturedAt: string | null;
  releaseAt: string | null;
  releasedAt: string | null;
  stripeTransferId: string | null;
  transferAttempts: number;
  transferFailureCode: string | null;
  transferNextAttemptAt: string | null;
  cardDisputeId: string | null;
  cardDisputeStatus: string | null;
  cardDisputeAt: string | null;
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

const SERVER_MAX_PAGE = 100;

const list = (query: AdminServicePaymentQuery): Promise<PagedResult<AdminServicePayment>> =>
  ApiClient.get<PagedResult<AdminServicePayment>>('/admin/supplier-payments', { ...query });

export const AdminServicePaymentsApi = {
  list,

  /** The endpoint takes one status: a group is as many reads as its statuses, put back in the order of the server (the latest first). */
  listGroup: async (statuses: readonly AdminServicePaymentStatus[], query: Omit<AdminServicePaymentQuery, 'status'>): Promise<PagedResult<AdminServicePayment>> => {
    const { page, pageSize, ...filters } = query;
    if (statuses.length === 0) return { items: [], totalCount: 0, page, pageSize };
    if (statuses.length === 1) return list({ ...filters, status: statuses[0], page, pageSize });
    const needed = page * pageSize;
    const size = Math.min(needed, SERVER_MAX_PAGE);
    const parts = await Promise.all(statuses.map(async (status) => {
      const items: AdminServicePayment[] = [];
      for (let at = 1; ; at += 1) {
        const part = await list({ ...filters, status, page: at, pageSize: size });
        items.push(...part.items);
        if (part.items.length === 0 || items.length >= Math.min(needed, part.totalCount)) return { items, total: part.totalCount };
      }
    }));
    return {
      items: parts.flatMap((part) => part.items).sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)).slice(needed - pageSize, needed),
      totalCount: parts.reduce((sum, part) => sum + part.total, 0),
      page,
      pageSize,
    };
  },

  get: (id: string): Promise<AdminServicePaymentDetail> => ApiClient.get<AdminServicePaymentDetail>(`/admin/service-payments/${encodeURIComponent(id)}`),

  refund: (id: string, body: RefundServicePayment): Promise<AdminServicePaymentRefund> =>
    ApiClient.post<AdminServicePaymentRefund>(`/admin/service-payments/${encodeURIComponent(id)}/refund`, body),

  exportMonth: (month: string): Promise<Blob> => ApiClient.getBlob(`/admin/supplier-payments/export?month=${encodeURIComponent(month)}`),
};
