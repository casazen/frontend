export type CampaignStatus = 'Draft' | 'PendingApproval' | 'Approved' | 'Scheduled' | 'Sent' | 'Sending' | 'Failed';

interface ConditionField {
  fieldId: string;
  operator: string;
  value: unknown;
}

export interface ConditionGroup {
  operator: 'AND' | 'OR';
  rules: ConditionField[];
}

export interface ConditionDefinition {
  version: string;
  groups: ConditionGroup[];
}

export interface Segment {
  id: string;
  name: string;
  condition: ConditionDefinition;
  createdAt: string;
  campaignCount?: number;
  activeCampaignCount?: number;
  contentCount?: number;
  usedByNewsletter?: boolean;
  canEdit?: boolean;
  /** The key of a group the system keeps from the stays (`recent60`, `families`, `property-<id>`…); null for a group of the host. */
  systemKey?: string | null;
  isSystem?: boolean;
  theme?: SystemGroupTheme | null;
}

export type SystemGroupTheme = 'moment' | 'trip' | 'spend' | 'channel' | 'season' | 'homes' | 'contacts';

/** Why a guest the rules select is or is not written to, best first: one per guest, from the best of its e-mail addresses. */
export type AudienceReason =
  | 'reachable'
  | 'capped'
  | 'not_confirmed'
  | 'no_basis'
  | 'ota_forward'
  | 'test_address'
  | 'undeliverable'
  | 'suppressed'
  | 'no_email';

export interface CreateSegmentDto {
  name: string;
  condition: ConditionDefinition;
}

export interface SuggestSegmentDto {
  brief: string;
  current?: CreateSegmentDto;
}

export interface SegmentPreviewResult {
  count: number;
  eligible?: number;
  matching?: number;
  /** With `marketingAudienceInsights` on: the guests of `matching` by reason, summing to it. */
  reasons?: Partial<Record<AudienceReason, number>> | null;
  /** False while the versions of the consent texts are not configured on the server: no page can collect a consent yet. */
  consentCollectionActive?: boolean | null;
}

export interface GroupConfirmationsResult {
  queued: number;
  remaining: number;
}

export interface Campaign {
  id: string;
  propertyId: string | null;
  propertyName?: string | null;
  // 'brand' when the content behind the campaign speaks of no home (an event or the host's brand).
  subjectKind?: string | null;
  assetId?: string | null;
  segmentId: string;
  segmentName: string;
  subject: string;
  body: string;
  status: CampaignStatus;
  scheduledAt: string | null;
  sentAt: string | null;
  createdAt: string;
  sentCount: number;
  errorCount: number;
  unsubscribeCount: number;
  isAiGenerated: boolean;
  coverUrl?: string | null;
  lastError?: string | null;
}

export interface CreateDraftDto {
  isAiGenerated?: boolean;
  propertyId?: string | null;
  subjectKind?: string | null;
  segmentId: string;
  subject: string;
  body: string;
  bodyFormat?: 'text' | 'html';
}

export interface SubmitForApprovalDto {
  campaignId: string;
}

export interface ScheduleCampaignDto {
  campaignId: string;
  scheduledAt: string;
}

export interface CampaignReport {
  id: string;
  sentCount: number;
  errorCount: number;
  bouncedCount: number;
  unsubscribeCount: number;
  /** The visits through the tracked link of the e-mail, as a total: `null` when the e-mail has no such link (absent from an older server). */
  visitCount?: number | null;
  results?: CampaignResults | null;
  audienceSnapshot?: CampaignAudienceSnapshot | null;
}

export type CampaignAction =
  | 'edit'
  | 'submit'
  | 'approve'
  | 'withdraw'
  | 'schedule'
  | 'sendNow'
  | 'reschedule'
  | 'unschedule'
  | 'retry'
  | 'duplicate'
  | 'delete'
  | 'test';

export type CampaignTimelineKind = 'created' | 'submitted' | 'rejected' | 'expired' | 'approved' | 'scheduled' | 'sent' | 'failed';

export interface CampaignTimelineEntry {
  kind: CampaignTimelineKind;
  at: string;
}

export interface CampaignDecision {
  kind: 'rejected' | 'expired';
  at: string;
  reason: string | null;
}

export interface CampaignReach {
  reachable: number;
  eligible: number;
  matching: number;
}

export interface CampaignAudienceSnapshot {
  at: string;
  matching: number;
  eligible: number;
  reachable: number;
  reasons: Record<string, number>;
  sent: number;
  failed: number;
  suppressed: number;
  skipped: number;
}

export interface CampaignRevenue {
  currency: string;
  revenue: number;
  count: number;
}

export interface CampaignResults {
  bookings: number;
  revenueByCurrency: CampaignRevenue[];
  externalDestination: boolean;
}

export interface CampaignDetail {
  id: string;
  propertyId: string | null;
  propertyName: string | null;
  subjectKind?: string | null;
  segmentId: string;
  segmentName: string | null;
  assetId: string | null;
  subject: string;
  preheader: string;
  coverUrl: string | null;
  status: CampaignStatus;
  isAiGenerated: boolean;
  createdAt: string;
  submittedAt: string | null;
  approvedAt: string | null;
  approvedByName: string | null;
  scheduledAt: string | null;
  sentAt: string | null;
  sentCount: number;
  errorCount: number;
  unsubscribeCount: number;
  lastError: string | null;
  pendingItemId: string | null;
  approvalExpiresAt: string | null;
  lastDecision: CampaignDecision | null;
  reachNow: CampaignReach | null;
  audienceSnapshot: CampaignAudienceSnapshot | null;
  allowedActions: CampaignAction[];
  timeline: CampaignTimelineEntry[];
}

export interface CampaignPreview {
  subject: string;
  preheader: string;
  html: string;
  fromName: string;
}

export interface UpdateCampaignTextDto {
  subject: string;
  body: string;
}

export interface GuestMarketingCategoriesDto {
  tripType: string[];
  tripTypeOverride: string[] | null;
  loyalty: string;
  spend: number;
  spendBand: string | null;
  dismissedInterests: string[];
  daysSinceLastStay: number | null;
  period: string[];
  channels: string[];
  averageStayNights: number | null;
  averageLeadDays: number | null;
  interests: string[];
  suggestedInterests: string[];
}

export interface GuestMarketingCategoriesEditDto {
  interests: string[];
  dismissedInterests: string[];
  tripType: string[] | null;
}

export type InterestSuggestionOutcome = 'suggested' | 'noTexts' | 'noSignals' | 'noneJustified' | 'alreadyKnown';

export interface GuestInterestSuggestion {
  suggestedInterests: string[];
  textsRead: number;
  outcome: InterestSuggestionOutcome;
}
