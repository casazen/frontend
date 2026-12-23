export type ServiceDisputeStatus = 'AwaitingSupplier' | 'AwaitingDecision' | 'ResolvedForSupplier' | 'ResolvedForCustomer' | 'Withdrawn';

export const SERVICE_DISPUTE_REASONS = ['not_done', 'incomplete', 'poor_quality', 'not_as_described', 'other'] as const;

export const SERVICE_DISPUTE_ASKS = ['redo', 'partial_refund', 'full_refund'] as const;
export type ServiceDisputeAsk = (typeof SERVICE_DISPUTE_ASKS)[number];

export type ServiceDisputeOffer = 'none' | 'redo';

export type ServiceDisputeOutcome = 'for_customer' | 'for_supplier';

export type ServiceDisputeSide = 'payer' | 'supplier';

export type ServiceDisputeRedoAnswer = 'none' | 'accepted' | 'declined';

const OPEN_SERVICE_DISPUTE_STATUSES: readonly string[] = ['AwaitingSupplier', 'AwaitingDecision'];

// While a dispute is open the other side may answer at any time: the pages read it again this often, only while they are in front.
export const OPEN_DISPUTE_REFRESH_MS = 60_000;

export const isOpenServiceDispute = (status: string | null | undefined) => !!status && OPEN_SERVICE_DISPUTE_STATUSES.includes(status);

// The latest dispute of a request, as the lists give it (null when there is none).
export interface ServiceDisputeSummary {
  status: ServiceDisputeStatus | (string & {});
  replyDueAt: string | null;
  redoAnswer: ServiceDisputeRedoAnswer | null;
  aiAppliesAt: string | null;
  reason?: string | null;
}

export interface ServiceDisputePhoto {
  id: string;
  side: ServiceDisputeSide | (string & {});
  url: string;
  addedAt: string;
}

export const SERVICE_DISPUTE_AI_READ = ['customer_text', 'customer_ask', 'supplier_reply', 'checklist', 'photo_times', 'completion_notes', 'schedule'] as const;

export const SERVICE_DISPUTE_AI_HOLDS = [
  'none',
  'auto_off',
  'below_threshold',
  'refund_above_max',
  'reason_other',
  'no_supplier_reply',
  'no_show',
  'no_time_to_review',
  'unavailable',
  'invalid',
  'changed',
] as const;

// Reasons are short sentences written by the model, in Italian and in English: shown as they come, never translated or rewritten here.
export interface ServiceDisputeAi {
  outcome: ServiceDisputeOutcome | null;
  refundCents: number | null;
  confidence: number | null;
  reasons: string[];
  reasonsEn?: string[];
  // Set only once someone asked for a human review: by then a person decides, or the AI's decision applies.
  reviewDueAt?: string | null;
  read: string[];
  notRead: string[];
  hold: string | null;
  assessedAt: string | null;
  appliesAt: string | null;
  decidedByAi: boolean;
  humanReviewRequestedAt: string | null;
  humanReviewRequestedBy: ServiceDisputeSide | null;
}

export const DISPUTE_PHOTO_MAX = 3;
export const DISPUTE_PHOTO_MAX_BYTES = 4 * 1024 * 1024;
export const DISPUTE_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export type DisputePhotoProblem = 'type' | 'size';

export function disputePhotoProblem(file: Pick<File, 'type' | 'size'>): DisputePhotoProblem | null {
  if (!(DISPUTE_PHOTO_TYPES as readonly string[]).includes(file.type)) return 'type';
  if (file.size > DISPUTE_PHOTO_MAX_BYTES) return 'size';
  return null;
}
