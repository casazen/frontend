import { ApiClient } from '@/api/client';

export type AdminServiceDisputeStatus = 'AwaitingSupplier' | 'AwaitingDecision' | 'ResolvedForCustomer' | 'ResolvedForSupplier' | 'Withdrawn';

export type AdminServiceDisputeOutcome = 'for_customer' | 'for_supplier';

export interface AdminServiceDispute {
  id: string;
  serviceRequestId: string;
  paymentId: string;
  supplierOrgId: string;
  supplierName: string;
  status: AdminServiceDisputeStatus;
  reason: string;
  openedBy: string;
  noShow: boolean;
  openedAt: string;
  supplierReplyDueAt: string;
  supplierRepliedAt: string | null;
  decisionDueAt: string | null;
  overdue: boolean;
  resolvedAt: string | null;
  amountCents: number;
  netCents: number;
  refundedCents: number;
  refundableCents: number;
  decidedRefundCents: number | null;
  settled: boolean;
  guaranteed: boolean;
}

export interface AdminServiceDisputeDetail extends AdminServiceDispute {
  paymentStatus: string;
  commissionCents: number;
  serviceName: string;
  requestStatus: string;
  scheduledEndUtc: string | null;
  customerText: string | null;
  supplierReply: string | null;
  adminNote: string | null;
  resolvedByUserId: string | null;
}

export interface AdminServiceDisputeList {
  items: AdminServiceDispute[];
  totalCount: number;
  page: number;
  pageSize: number;
}

export interface AdminServiceDisputeQuery {
  openOnly: boolean;
  page: number;
  pageSize: number;
}

export interface ResolveAdminServiceDispute {
  outcome: AdminServiceDisputeOutcome;
  refundCents: number | null;
  note: string | null;
}

const BASE = '/admin/service-payment-disputes';

export const AdminServiceDisputesApi = {
  list: (query: AdminServiceDisputeQuery): Promise<AdminServiceDisputeList> => ApiClient.get<AdminServiceDisputeList>(BASE, query),

  get: (id: string): Promise<AdminServiceDisputeDetail> => ApiClient.get<AdminServiceDisputeDetail>(`${BASE}/${encodeURIComponent(id)}`),

  resolve: (id: string, body: ResolveAdminServiceDispute): Promise<AdminServiceDisputeDetail> =>
    ApiClient.post<AdminServiceDisputeDetail>(`${BASE}/${encodeURIComponent(id)}/resolve`, body),
};
