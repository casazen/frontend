import { ApiClient } from '@/api/client';
import type { ServiceDisputeAi, ServiceDisputeAsk, ServiceDisputeOffer, ServiceDisputeOutcome, ServiceDisputePhoto, ServiceDisputeRedoAnswer, ServiceDisputeStatus } from '@/types/service-dispute';
import type { ServiceRequestChecklistItem, ServiceRequestWorkPhoto, WorkProofKind } from '@/types/service-request';

export type AdminServiceDisputeStatus = ServiceDisputeStatus;

export type AdminServiceDisputeOutcome = ServiceDisputeOutcome;

export type AdminServiceDisputeView = 'to_decide' | 'awaiting_supplier' | 'ai' | 'all';

export const ADMIN_SERVICE_DISPUTE_VIEWS: readonly AdminServiceDisputeView[] = ['to_decide', 'awaiting_supplier', 'ai', 'all'];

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
  /** When CasaZen gives the money back by itself, if nobody has decided. */
  autoRefundAt?: string | null;
  serviceName?: string | null;
  category?: string | null;
  amountCents: number;
  netCents: number;
  refundedCents: number;
  refundableCents: number;
  decidedRefundCents: number | null;
  settled: boolean;
  guaranteed: boolean;
  ask?: ServiceDisputeAsk | null;
  ai?: ServiceDisputeAi | null;
  propertyName?: string | null;
  /** The address or meeting point of a host's request without a property. */
  location?: string | null;
  payerKind?: 'host' | 'private' | (string & {});
  payerName?: string | null;
  currency?: string;
}

export interface AdminServiceDisputeWorkProof {
  proofKind: WorkProofKind | null;
  checklist: ServiceRequestChecklistItem[];
  photos: ServiceRequestWorkPhoto[];
  completionNotes: string | null;
  startedAt: string | null;
  completedAt: string | null;
}

export interface AdminServiceDisputeDetail extends AdminServiceDispute {
  paymentStatus: string;
  commissionCents: number;
  serviceName: string;
  requestStatus: string;
  scheduledStartUtc?: string | null;
  scheduledEndUtc: string | null;
  customerText: string | null;
  supplierReply: string | null;
  adminNote: string | null;
  resolvedByUserId: string | null;
  resolvedByName?: string | null;
  supplierOffer?: ServiceDisputeOffer | null;
  redoAnswer?: ServiceDisputeRedoAnswer | null;
  redoAnsweredAt?: string | null;
  photos?: ServiceDisputePhoto[];
  workProof?: AdminServiceDisputeWorkProof | null;
}

export interface AdminServiceDisputeList {
  items: AdminServiceDispute[];
  totalCount: number;
  page: number;
  pageSize: number;
}

export interface AdminServiceDisputeQuery {
  view: AdminServiceDisputeView;
  page: number;
  pageSize: number;
}

export interface AdminServiceDisputeCounts {
  toDecide: number;
  awaitingSupplier?: number;
  ai: number;
  all: number;
}

export interface ResolveAdminServiceDispute {
  outcome: AdminServiceDisputeOutcome;
  refundCents: number | null;
  note: string | null;
}

export interface ServiceDisputeAiSettings {
  autoDecide: boolean;
  confidenceThresholdPercent: number;
  maxAutoRefundCents: number | null;
  providerConfigured: boolean;
  minThresholdPercent: number;
  maxThresholdPercent: number;
  reviewHours: number;
  updatedAt: string | null;
}

export interface UpdateServiceDisputeAiSettings {
  autoDecide: boolean;
  confidenceThresholdPercent: number;
  maxAutoRefundCents: number | null;
}

const BASE = '/admin/service-payment-disputes';

export const AdminServiceDisputesApi = {
  list: (query: AdminServiceDisputeQuery): Promise<AdminServiceDisputeList> => ApiClient.get<AdminServiceDisputeList>(BASE, { ...query }),

  counts: (): Promise<AdminServiceDisputeCounts> => ApiClient.get<AdminServiceDisputeCounts>(`${BASE}/counts`),

  get: (id: string): Promise<AdminServiceDisputeDetail> => ApiClient.get<AdminServiceDisputeDetail>(`${BASE}/${encodeURIComponent(id)}`),

  resolve: (id: string, body: ResolveAdminServiceDispute): Promise<AdminServiceDisputeDetail> =>
    ApiClient.post<AdminServiceDisputeDetail>(`${BASE}/${encodeURIComponent(id)}/resolve`, body),

  aiSettings: (): Promise<ServiceDisputeAiSettings> => ApiClient.get<ServiceDisputeAiSettings>(`${BASE}/ai-settings`),

  saveAiSettings: (body: UpdateServiceDisputeAiSettings): Promise<ServiceDisputeAiSettings> =>
    ApiClient.put<ServiceDisputeAiSettings>(`${BASE}/ai-settings`, body),
};
