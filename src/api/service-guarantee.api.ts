import axios from '@/lib/axios';
import { getHttpStatus } from '@/lib/api-errors';
import type { ServiceDisputeAi, ServiceDisputeAsk, ServiceDisputeOffer, ServiceDisputePhoto, ServiceDisputeRedoAnswer, ServiceDisputeStatus } from '@/types/service-dispute';
import type { ServiceRequest } from '@/types/service-request';

export type ServiceRentalContext = 'short-rent' | 'long-rent';

export interface HostServiceDocument {
  reference: string;
  number?: string | null;
  issuedAt?: string | null;
}

export interface HostStripeHistory {
  authorizedAt?: string | null;
  paidAt: string | null;
  paymentIntentId?: string | null;
  chargeId?: string | null;
  invoice?: HostServiceDocument | null;
  guaranteeCorrection?: {
    invoice: HostServiceDocument;
    amountCents: number;
    status: string;
    paidAt?: string | null;
    paymentIntentId?: string | null;
    chargeId?: string | null;
  } | null;
  transfer?: { transferId: string; amountCents: number; at: string } | null;
  refunds: {
    refundId?: string | null;
    amountCents: number;
    status: string;
    at: string;
    creditNote?: HostServiceDocument | null;
  }[];
}

export interface HostServicePayment {
  stripeHistory?: HostStripeHistory | null;
  status: string;
  heldByCasaZen: boolean;
  guaranteed: boolean;
  amountCents: number;
  guaranteeCents: number;
  refundedCents: number;
  releaseAt: string | null;
  canConfirmOk: boolean;
  canReportProblem: boolean;
  currency?: string;
}

export type HostServiceProblemStatus = ServiceDisputeStatus;

export interface HostServiceProblem {
  id: string;
  status: HostServiceProblemStatus;
  reason: string;
  openedBy: string;
  noShow: boolean;
  text: string | null;
  openedAt: string;
  supplierReplyDueAt: string;
  supplierReplied: boolean;
  resolvedAt: string | null;
  refundCents: number | null;
  settled: boolean;
  // Absent from older backends, and empty or null while the evidence and AI triage flags are off.
  ask?: ServiceDisputeAsk | null;
  supplierOffer?: ServiceDisputeOffer | null;
  supplierReply?: string | null;
  supplierRepliedAt?: string | null;
  decideBy?: string | null;
  photos?: ServiceDisputePhoto[];
  canAddPhotos?: boolean;
  ai?: ServiceDisputeAi | null;
  canRequestHumanReview?: boolean;
  redoAnswer?: ServiceDisputeRedoAnswer | null;
  redoAnsweredAt?: string | null;
  canAnswerRedo?: boolean;
  currency?: string;
}

export interface ReportHostServiceProblem {
  reason: string;
  text: string;
  ask: ServiceDisputeAsk | null;
}

const basePath = (context: ServiceRentalContext, id: string) =>
  `${context === 'long-rent' ? '/long-rent/service-requests' : '/service-requests'}/${encodeURIComponent(id)}`;

async function readOrNull<T>(url: string): Promise<T | null> {
  try {
    const { data } = await axios.get<T>(url);
    return data;
  } catch (error) {
    if (getHttpStatus(error) === 404) return null;
    throw error;
  }
}

export async function fetchServiceDocumentUrl(context: ServiceRentalContext, id: string, reference: string) {
  const { data } = await axios.get<{ url: string }>(`${basePath(context, id)}/payment/documents/${encodeURIComponent(reference)}`);
  const url = new URL(data.url);
  if (url.protocol !== 'https:' || !url.hostname.endsWith('.stripe.com')) throw new Error('Invalid Stripe URL');
  return url.href;
}

export const fetchHostServicePayment = (context: ServiceRentalContext, id: string) =>
  readOrNull<HostServicePayment>(`${basePath(context, id)}/payment`);

export const fetchHostServiceProblem = (context: ServiceRentalContext, id: string) =>
  readOrNull<HostServiceProblem>(`${basePath(context, id)}/problem`);

export async function confirmHostServiceOk(context: ServiceRentalContext, id: string): Promise<ServiceRequest> {
  const { data } = await axios.post<ServiceRequest>(`${basePath(context, id)}/confirm-ok`);
  return data;
}

export async function reportHostServiceProblem(context: ServiceRentalContext, id: string, report: ReportHostServiceProblem): Promise<HostServiceProblem> {
  const body = { reason: report.reason, text: report.text || null, ...(report.ask ? { ask: report.ask } : {}) };
  const { data } = await axios.post<HostServiceProblem>(`${basePath(context, id)}/report-problem`, body);
  return data;
}

export async function addHostServiceProblemPhoto(context: ServiceRentalContext, id: string, file: File): Promise<HostServiceProblem> {
  const form = new FormData();
  form.append('file', file);
  const { data } = await axios.post<HostServiceProblem>(`${basePath(context, id)}/problem/photos`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
}

export async function requestHostServiceProblemReview(context: ServiceRentalContext, id: string): Promise<HostServiceProblem> {
  const { data } = await axios.post<HostServiceProblem>(`${basePath(context, id)}/problem/human-review`);
  return data;
}

export async function answerHostServiceRedo(context: ServiceRentalContext, id: string, accept: boolean): Promise<HostServiceProblem> {
  const { data } = await axios.post<HostServiceProblem>(`${basePath(context, id)}/problem/redo-answer`, { accept });
  return data;
}

export async function withdrawHostServiceProblem(context: ServiceRentalContext, id: string): Promise<HostServiceProblem> {
  const { data } = await axios.post<HostServiceProblem>(`${basePath(context, id)}/withdraw-problem`);
  return data;
}
