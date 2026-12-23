import type { TFunction } from 'i18next';
import type { AdminServiceDispute } from '@/api/admin-service-disputes.api';
import { noPropertyLabel } from '@/features/service-requests/lib/place';
import type { StatusTone } from '@/lib/status-dictionary';

export type StaffDisputeState = 'AwaitingSupplier' | 'AwaitingDecision' | 'refunding' | 'ResolvedForCustomer' | 'ResolvedForSupplier' | 'Withdrawn';

export const STAFF_DISPUTE_TONES: Record<StaffDisputeState, StatusTone> = {
  AwaitingSupplier: 'warning',
  AwaitingDecision: 'warning',
  refunding: 'info',
  ResolvedForCustomer: 'info',
  ResolvedForSupplier: 'neutral',
  Withdrawn: 'neutral',
};

export const staffDisputeStateOf = (dispute: AdminServiceDispute): StaffDisputeState =>
  dispute.status === 'ResolvedForCustomer' && !dispute.settled && (dispute.decidedRefundCents ?? 0) > 0 ? 'refunding' : dispute.status;

/** Where the job was: a host's request without a property has no name to show, so «Senza immobile» and the place the host wrote say it. */
export function disputePlace(dispute: Pick<AdminServiceDispute, 'propertyName' | 'location' | 'payerKind'>, t: TFunction): string | null {
  const name = dispute.propertyName?.trim();
  if (name) return name;
  return dispute.payerKind === 'host' ? noPropertyLabel(dispute, t) : dispute.location?.trim() || null;
}

export const disputePayer = (dispute: Pick<AdminServiceDispute, 'payerKind' | 'payerName'>, t: TFunction): string =>
  dispute.payerName?.trim() || t(dispute.payerKind === 'private' ? 'admin.serviceDisputes.payer.private' : 'admin.serviceDisputes.payer.hostUnknown');
