type PendingBiometricOutcome = 'Accept' | 'Escalate' | 'Reject';

export interface VerificationReason {
  check: string;
  result: string;
  value?: number | null;
  threshold?: number | null;
}

export interface PendingVerification {
  bookingId: string;
  propertyId: string;
  propertyName: string;
  checkInDate: string;
  checkOutDate: string;
  guestName: string;
  guestEmail?: string | null;
  biometricOutcome?: PendingBiometricOutcome | string | null;
  biometricAttempts: number;
  raisedAt: string;
  reasons?: VerificationReason[];
  provisional?: boolean;
  evidence?: PendingEvidence | null;
  stage?: VerificationStage;
  photoRequestedAt?: string | null;
}

export type VerificationStage = 'to_review' | 'awaiting_guest';

export interface PendingEvidence {
  count: number;
  expiresAt: string;
}

export type IdentityEvidenceKind = 'documentPortrait' | 'frame' | 'documentFront' | 'documentBack' | 'selfie' | 'other';

export type IdentityEvidenceUploadKind = 'documentFront' | 'documentBack' | 'selfie' | 'other';

export type IdentityEvidenceSource = 'checkin' | 'operator' | 'whatsapp';

export interface IdentityEvidenceItem {
  id: string;
  kind: IdentityEvidenceKind | string;
  createdAt: string;
  expiresAt: string;
  source?: IdentityEvidenceSource | string;
  sha256?: string | null;
  contentType?: string | null;
}

export type IdentityVerificationMethod = 'online_review' | 'in_person' | 'chat' | 'video_call' | 'whatsapp' | 'email' | 'other';

export interface VerificationDocument {
  firstName?: string | null;
  lastName?: string | null;
  birthDate?: string | null;
  nationality?: string | null;
  documentType?: string | null;
  documentNumber?: string | null;
  issuingCountry?: string | null;
  issuePlace?: string | null;
  expiryDate?: string | null;
}

export interface VerificationCase {
  bookingId: string;
  propertyId: string;
  propertyName: string;
  guestName: string;
  checkInDate: string;
  checkOutDate: string;
  outcome?: 'accept' | 'escalate' | 'reject' | null;
  canDecide: boolean;
  prefill: VerificationDocument;
  evidence: IdentityEvidenceItem[];
  methods: IdentityVerificationMethod[];
  comparison?: DocumentComparison | null;
}

/** What was read on the document: sent only while the photos of the review are kept. */
export interface DocumentReading {
  firstName?: string | null;
  lastName?: string | null;
  birthDate?: string | null;
  documentNumber?: string | null;
  nationality?: string | null;
  expiryDate?: string | null;
}

/** How the document compared with what the guest entered. */
export interface DocumentComparison {
  read: boolean;
  names?: boolean | null;
  birthDate?: boolean | null;
  documentNumber?: boolean | null;
  nationality?: boolean | null;
  expired?: boolean | null;
  values?: DocumentReading | null;
}

export interface WorkbenchDecisionRequest {
  approve: boolean;
  method: IdentityVerificationMethod;
  note: string;
  document?: VerificationDocument | null;
  sendAccessCode: boolean;
}

export type AccessCodeChannel = 'email' | 'portal-chat' | 'whatsapp' | 'operator-shown' | string;

export interface AccessCodeDelivery {
  status: 'sent' | 'no_channel' | string;
  channels: AccessCodeChannel[];
}

export interface WorkbenchDecision {
  outcome: 'accept' | 'reject';
  accessCode?: AccessCodeDelivery | null;
}

export interface AccessCodeReveal {
  code: string;
}

export interface GuestMessageSent {
  channels: string[];
}

export interface NewPhotoRequested {
  link?: string | null;
  channels: string[];
}

export interface WhatsAppEvidenceCandidate {
  threadId: string;
  messageId: string;
  receivedAt: string;
  mediaKind: string;
  contentType?: string | null;
}

export type IdentityRegisterAction =
  | 'approved'
  | 'auto_approved'
  | 'rejected'
  | 'reopened'
  | 'new_photo_requested'
  | 'video_call_proposed'
  | 'guest_messaged'
  | 'evidence_added'
  | 'access_code_sent'
  | 'access_code_shown';

export interface IdentityRegisterEvidence {
  kind: string;
  source: string;
  sha256: string;
  addedAt: string;
}

export interface IdentityRegisterEntry {
  id: string;
  sequence: number;
  bookingId: string;
  propertyId: string;
  propertyName?: string | null;
  action: IdentityRegisterAction | string;
  method?: IdentityVerificationMethod | 'automatic' | string | null;
  actorName?: string | null;
  guestName?: string | null;
  note?: string | null;
  document?: VerificationDocument | null;
  evidence: IdentityRegisterEvidence[];
  channels: string[];
  createdAt: string;
  entryHash: string;
  payloadIntact: boolean;
}

export interface IdentityRegisterChain {
  intact: boolean;
  entries: number;
  firstBrokenSequence?: number | null;
}

export interface IdentityRegisterPage {
  items: IdentityRegisterEntry[];
  totalCount: number;
  page: number;
  pageSize: number;
  chain: IdentityRegisterChain;
}

export interface IdentityRegisterFilter {
  bookingId?: string;
  propertyId?: string;
  from?: string;
  to?: string;
  action?: IdentityRegisterAction | '';
  page?: number;
  pageSize?: number;
}

export interface VerificationDecisionRequest {
  outcome: boolean;
  note?: string;
}

/**
 * The meeting an operator created for a video call with the guest (`POST /api/verification/{bookingId}/video-call`, E22/F01/US01/T03): any provider, an absolute `https` address of at most 500
 * characters, with no spaces and no credentials in it. It is never fetched; it goes to the guest by e-mail and is kept in no table of CasaZen.
 */
export interface VideoCallRequest {
  url: string;
}

export interface VideoCallProposed {
  status: 'sent';
}

export interface VerificationRejectionRequest {
  reason: string;
}

export interface VerificationMetricsPeriod {
  from?: string;
  to?: string;
}

export interface VerificationMetrics {
  from: string;
  to: string;
  ok: number;
  review: number;
  notOk: number;
  operatorApproved: number;
  operatorRejected: number;
  operatorDecisions: number;
  operatorShare: number;
}
