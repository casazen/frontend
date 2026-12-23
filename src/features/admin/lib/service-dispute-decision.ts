import type { AdminServiceDisputeDetail, AdminServiceDisputeOutcome, ResolveAdminServiceDispute } from '@/api/admin-service-disputes.api';
import { parseEuros } from '@/features/supplier/services/lib/service-money';
import type { MoneySplit } from './service-payment';

export const NOTE_MAX = 1000;

export type DisputeChoice = 'partial' | 'total' | 'none';

export interface DisputeDraft {
  choice: DisputeChoice | null;
  amount: string;
  note: string;
}

type Amounts = Pick<AdminServiceDisputeDetail, 'amountCents' | 'netCents' | 'commissionCents' | 'refundedCents' | 'refundableCents'>;

/**
 * Who has what after a further refund, as the server splits it. The refund comes out of the supplier's price; only an old payment whose
 * commission was added to the price without the guarantee can give back more than that price, and then the commission goes back in proportion.
 */
export function decisionSplit(dispute: Amounts, refundCents: number): MoneySplit {
  const { amountCents: paid, netCents, commissionCents } = dispute;
  const refunded = Math.min(paid, dispute.refundedCents + refundCents);
  const commissionGoesBack = dispute.refundableCents + dispute.refundedCents > netCents;
  const commission = commissionGoesBack ? (refunded >= paid ? commissionCents : Math.min(commissionCents, Math.round((commissionCents * refunded) / paid))) : 0;
  const supplier = Math.max(0, netCents - (refunded - commission));
  return { paid, refunded, supplier, casazen: paid - refunded - supplier };
}

export type DraftProblem = 'choice' | 'amount.invalid' | 'amount.tooMuch' | 'note';

export function draftProblem(draft: DisputeDraft, refundableCents: number): DraftProblem | null {
  if (draft.choice === null) return 'choice';
  if (draft.choice === 'partial') {
    const { cents } = parseEuros(draft.amount);
    if (cents === null || cents < 1) return 'amount.invalid';
    if (cents > refundableCents) return 'amount.tooMuch';
  }
  if (draft.note.trim().length > NOTE_MAX) return 'note';
  return null;
}

/** The refund of the draft in cents, or null while what is written is not a refund the server would take. */
export function draftRefund(draft: DisputeDraft, refundableCents: number): number | null {
  if (draft.choice === 'none') return 0;
  if (draft.choice === 'total') return refundableCents;
  if (draft.choice === null) return null;
  const { cents } = parseEuros(draft.amount);
  return cents !== null && cents >= 1 && cents <= refundableCents ? cents : null;
}

export function draftBody(draft: DisputeDraft, refundableCents: number): ResolveAdminServiceDispute | null {
  const refund = draftRefund(draft, refundableCents);
  if (refund === null || draftProblem(draft, refundableCents)) return null;
  const outcome: AdminServiceDisputeOutcome = draft.choice === 'none' ? 'for_supplier' : 'for_customer';
  return { outcome, refundCents: outcome === 'for_customer' ? refund : null, note: draft.note.trim() || null };
}
