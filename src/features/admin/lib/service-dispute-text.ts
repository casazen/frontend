import type { TFunction } from 'i18next';
import type { AdminServiceDispute } from '@/api/admin-service-disputes.api';
import { noPropertyLabel } from '@/features/service-requests/lib/place';
import { SERVICE_DISPUTE_AI_HOLDS, type ServiceDisputeAi } from '@/types/service-dispute';

const KNOWN_REASONS = new Set(['not_done', 'incomplete', 'poor_quality', 'not_as_described', 'other']);

export function disputeReasonText(dispute: Pick<AdminServiceDispute, 'openedBy' | 'noShow' | 'reason'>, t: TFunction): string {
  if (dispute.openedBy === 'system') return t(dispute.noShow ? 'admin.serviceDisputes.noShow' : 'admin.serviceDisputes.openedByCasaZen');
  return t(`serviceDispute.reasons.${KNOWN_REASONS.has(dispute.reason) ? dispute.reason : 'other'}`);
}

// Who paid: the host's organization, or the private customer who booked from the supplier's vitrine.
export function payerText(dispute: Pick<AdminServiceDispute, 'payerKind' | 'payerName'>, t: TFunction): string {
  const name = dispute.payerName?.trim();
  if (dispute.payerKind === 'private') return name ? t('admin.serviceDisputes.payer.privateNamed', { name }) : t('admin.serviceDisputes.payer.private');
  return name ? t('admin.serviceDisputes.payer.host', { name }) : t('admin.serviceDisputes.payer.hostUnknown');
}

// What the AI proposes, in the words of the decision form: a refund equal to the supplier's price is the whole of what can come back.
export function aiProposalText(ai: Pick<ServiceDisputeAi, 'outcome' | 'refundCents'>, dispute: Pick<AdminServiceDispute, 'netCents'>, t: TFunction, money: (cents: number) => string): string {
  if (ai.outcome === 'for_supplier') return t('admin.serviceDisputes.ai.proposal.forSupplier');
  if (ai.outcome !== 'for_customer') return t('admin.serviceDisputes.ai.proposal.none');
  const refund = ai.refundCents ?? 0;
  if (refund <= 0) return t('admin.serviceDisputes.ai.proposal.forCustomer');
  return t(refund >= dispute.netCents ? 'admin.serviceDisputes.ai.proposal.full' : 'admin.serviceDisputes.ai.proposal.partial', { amount: money(refund) });
}

export function holdText(ai: ServiceDisputeAi, threshold: number | null, t: TFunction, when: (instant: string) => string): string | null {
  const hold = ai.hold ?? 'none';
  if (hold === 'below_threshold') {
    return ai.confidence !== null && threshold !== null
      ? t('admin.serviceDisputes.ai.hold.below_threshold', { confidence: ai.confidence, threshold, ...(threshold >= 80 && threshold < 90 ? { context: 'vowel' } : {}) })
      : t('admin.serviceDisputes.ai.hold.below_threshold_plain');
  }
  if (hold === 'none') {
    if (ai.decidedByAi) return ai.assessedAt ? t('admin.serviceDisputes.ai.decidedAt', { when: when(ai.assessedAt) }) : t('admin.serviceDisputes.ai.decided');
    return ai.appliesAt ? t('admin.serviceDisputes.ai.appliesAt', { when: when(ai.appliesAt) }) : null;
  }
  const known = (SERVICE_DISPUTE_AI_HOLDS as readonly string[]).includes(hold) ? hold : 'unavailable';
  // i18next would read the `_other` ending of this code as a plural form.
  return t(`admin.serviceDisputes.ai.hold.${known === 'reason_other' ? 'reasonOther' : known}`);
}

// A host's request without a property has no name to show: «Senza immobile» and the place the host wrote say where the job was.
export function disputePlace(dispute: Pick<AdminServiceDispute, 'propertyName' | 'location' | 'payerKind'>, t: TFunction): string | null {
  const name = dispute.propertyName?.trim();
  if (name) return name;
  return dispute.payerKind === 'host' ? noPropertyLabel(dispute, t) : dispute.location?.trim() || null;
}
