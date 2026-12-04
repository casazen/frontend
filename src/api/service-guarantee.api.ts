import axios from '@/lib/axios';
import { getHttpStatus } from '@/lib/api-errors';
import type { ServiceRequest } from '@/types/service-request';

export type ServiceRentalContext = 'short-rent' | 'long-rent';

export interface HostServicePayment {
  status: string;
  heldByCasaZen: boolean;
  guaranteed: boolean;
  amountCents: number;
  guaranteeCents: number;
  refundedCents: number;
  releaseAt: string | null;
  canConfirmOk: boolean;
  canReportProblem: boolean;
}

export type HostServiceProblemStatus = 'AwaitingSupplier' | 'AwaitingDecision' | 'ResolvedForCustomer' | 'ResolvedForSupplier' | 'Withdrawn';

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

export const fetchHostServicePayment = (context: ServiceRentalContext, id: string) =>
  readOrNull<HostServicePayment>(`${basePath(context, id)}/payment`);

export const fetchHostServiceProblem = (context: ServiceRentalContext, id: string) =>
  readOrNull<HostServiceProblem>(`${basePath(context, id)}/problem`);

export async function confirmHostServiceOk(context: ServiceRentalContext, id: string): Promise<ServiceRequest> {
  const { data } = await axios.post<ServiceRequest>(`${basePath(context, id)}/confirm-ok`);
  return data;
}

export async function reportHostServiceProblem(context: ServiceRentalContext, id: string, reason: string, text: string): Promise<HostServiceProblem> {
  const { data } = await axios.post<HostServiceProblem>(`${basePath(context, id)}/report-problem`, { reason, text: text || null });
  return data;
}

export async function withdrawHostServiceProblem(context: ServiceRentalContext, id: string): Promise<HostServiceProblem> {
  const { data } = await axios.post<HostServiceProblem>(`${basePath(context, id)}/withdraw-problem`);
  return data;
}
