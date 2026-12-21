import { isAxiosError } from 'axios';
import { getProblemCode } from '@/lib/api-errors';
import type { ServiceRequest, ServiceRequestPayer, ServiceRequestStatus } from '@/types/service-request';

export const PAYERS: readonly ServiceRequestPayer[] = ['Owner', 'Agency', 'Guest'];

// The server changes the payer only while the work is still to be done; afterwards it answers `service_request_payer_locked`.
const PAYER_OPEN: ReadonlySet<ServiceRequestStatus> = new Set(['Richiesto', 'PresoInCarico', 'InCorso']);

export const payerOf = (request: Pick<ServiceRequest, 'payer'>): ServiceRequestPayer => request.payer ?? 'Agency';

export const payerLocked = (request: Pick<ServiceRequest, 'status'>): boolean => !PAYER_OPEN.has(request.status);

export const guestNeedsBooking = (request: Pick<ServiceRequest, 'bookingId' | 'stay'>): boolean => !request.bookingId && !request.stay;

// A request with backup suppliers follows its group to the end: the server moves only a lone request nobody has taken yet.
export const mayReassign = (request: Pick<ServiceRequest, 'status' | 'group'>): boolean => request.status === 'Richiesto' && !request.group;

export function statementMonth(request: Pick<ServiceRequest, 'scheduledStart' | 'createdAt'>, language: string): string {
  const instant = new Date(request.scheduledStart ?? request.createdAt);
  const date = Number.isNaN(instant.getTime()) ? new Date() : instant;
  return new Intl.DateTimeFormat(language, { month: 'long', timeZone: 'Europe/Rome' }).format(date);
}

export type PayerProblem = 'locked' | 'guestNeedsBooking' | 'ownerMissing';

const PAYER_PROBLEMS: Readonly<Record<string, PayerProblem>> = {
  service_request_payer_locked: 'locked',
  service_request_payer_guest_needs_booking: 'guestNeedsBooking',
  service_request_payer_owner_missing: 'ownerMissing',
};

export type ReassignProblem =
  | 'notAllowed'
  | 'sameSupplier'
  | 'supplierInactive'
  | 'outsideComune'
  | 'currencyMismatch'
  | 'supplierNotFound'
  | 'commitmentConflict'
  | 'stateChanged';

const REASSIGN_PROBLEMS: Readonly<Record<string, ReassignProblem>> = {
  service_request_reassign_not_allowed: 'notAllowed',
  service_request_reassign_same_supplier: 'sameSupplier',
  service_request_supplier_inactive: 'supplierInactive',
  service_request_supplier_outside_comune: 'outsideComune',
  service_request_supplier_currency_mismatch: 'currencyMismatch',
  supplier_not_found: 'supplierNotFound',
  supplier_commitment_conflict: 'commitmentConflict',
  service_request_state_changed: 'stateChanged',
};

function problemOf<Problem extends string>(error: unknown, problems: Readonly<Record<string, Problem>>): Problem | null {
  if (!isAxiosError(error)) return null;
  const code = getProblemCode(error.response?.data);
  return code && Object.prototype.hasOwnProperty.call(problems, code) ? problems[code] : null;
}

export const payerProblemOf = (error: unknown): PayerProblem | null => problemOf(error, PAYER_PROBLEMS);

export const reassignProblemOf = (error: unknown): ReassignProblem | null => problemOf(error, REASSIGN_PROBLEMS);
