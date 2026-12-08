type CampaignStatus = 'Draft' | 'PendingApproval' | 'Approved' | 'Scheduled' | 'Sent' | 'Sending' | 'Failed';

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
}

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
}

export interface Campaign {
  id: string;
  propertyId: string | null;
  propertyName?: string | null;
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
}

export interface CreateDraftDto {
  isAiGenerated?: boolean;
  propertyId?: string;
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
