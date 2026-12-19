import { ApiClient } from '@/api/client';
import type { PagedResult } from '@/types/users.types';

const URL = '/admin/platform-invoices';

export const SDI_STATUSES = [
  'rejected', 'failed', 'review', 'manual_required', 'pending', 'queued', 'ready', 'submitted', 'delivered', 'manual_issued',
] as const;
export type SdiStatus = (typeof SDI_STATUSES)[number];

export const PLATFORM_INVOICE_ORIGINS = [
  'subscription', 'ai_credit', 'sdi_credit', 'sdi_module', 'concordato', 'lease_registration', 'commission', 'manual', 'credit', 'charge',
] as const;
export type PlatformInvoiceOrigin = (typeof PLATFORM_INVOICE_ORIGINS)[number];

export interface PlatformInvoice {
  id: string;
  orgId: string;
  orgName: string;
  automationKind: string | null;
  origin?: PlatformInvoiceOrigin;
  hasDraft?: boolean;
  creditForId?: string | null;
  dispatchState?: string | null;
  approvedSandbox?: boolean | null;
  hasReceipt?: boolean;
  sdiPreservationReceipt?: string | null;
  sdiPreservedAt?: string | null;
  events?: { action: string; at: string }[];
  fiscalNumber: string | null;
  fiscalDate: string | null;
  commissionAmount: number | null;
  stripeInvoiceId: string | null;
  stripeInvoiceNumber: string | null;
  currency: string | null;
  amountExVat: number;
  vatAmount: number;
  totalAmount: number;
  vatTreatment: string;
  ossApplied: boolean;
  customerCountry: string | null;
  taxCountry: string | null;
  vatRatePercent: number | null;
  taxabilityReasons: string | null;
  customerVatIdVerification: string | null;
  taxReviewReason: string | null;
  sdiStatus: SdiStatus;
  sdiTransmissionId: string | null;
  sdiError: string | null;
  sdiStatusUpdatedAt: string | null;
  vatId: string | null;
  sdiRecipientCode: string | null;
  pecEmail: string | null;
  fiscalCode: string | null;
  createdAt: string;
}

export interface PlatformInvoiceQuery {
  page: number;
  pageSize: number;
  orgId?: string;
  search?: string;
  sdiStatus?: SdiStatus;
  taxReview?: boolean;
  origin?: PlatformInvoiceOrigin;
}

export const AdminBillingApi = {
  list: (params: PlatformInvoiceQuery, signal: AbortSignal) =>
    ApiClient.get<PagedResult<PlatformInvoice>>(URL, params, { signal }),

  configuration: () =>
    ApiClient.get<{ configured: boolean; providerName: string | null }>(`${URL}/sdi-config`),

  receipt: (id: string, signal: AbortSignal) =>
    ApiClient.get<{ status: 'submitted' | 'delivered' | 'rejected'; errorCode: string | null }>(
      `${URL}/${encodeURIComponent(id)}/sdi-status`, undefined, { signal },
    ),

  submit: (id: string, xml: string) =>
    ApiClient.post<PlatformInvoice>(`${URL}/${encodeURIComponent(id)}/sdi-submit`, { xml }, { timeout: 60_000 }),

  markIssued: (id: string, reference: string) =>
    ApiClient.post<PlatformInvoice>(`${URL}/${encodeURIComponent(id)}/sdi-manual-issued`, { reference }),
};
