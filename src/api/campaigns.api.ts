import { ApiClient } from './client';
import type {
  Campaign,
  CampaignReport,
  ConditionDefinition,
  CreateDraftDto,
  CreateSegmentDto,
  GuestInterestSuggestion,
  GuestMarketingCategoriesDto,
  GuestMarketingCategoriesEditDto,
  ScheduleCampaignDto,
  GroupConfirmationsResult,
  Segment,
  SegmentPreviewResult,
  SubmitForApprovalDto,
  SuggestSegmentDto,
} from '@/types/campaign.types';

const segmentPath = (id: string) => `/campaigns/segments/${encodeURIComponent(id)}`;
const guestCategoriesPath = (profileId: string) => `/marketing/guests/${encodeURIComponent(profileId)}/categories`;

export const campaignsApi = {
  getSegments: () => ApiClient.get<Segment[]>('/campaigns/segments'),

  getSegment: (id: string) => ApiClient.get<Segment>(segmentPath(id)),

  requestGroupConfirmations: (id: string) => ApiClient.post<GroupConfirmationsResult>(`${segmentPath(id)}/request-confirmations`),

  createSegment: (data: CreateSegmentDto) => ApiClient.post<Segment>('/campaigns/segments', data),

  updateSegment: (id: string, data: CreateSegmentDto) => ApiClient.put<Segment>(segmentPath(id), data),

  deleteSegment: (id: string) => ApiClient.delete<void>(segmentPath(id)),

  getSegmentPreview: (segmentId: string, propertyId?: string) =>
    ApiClient.get<SegmentPreviewResult>(`/campaigns/segments/${segmentId}/preview`, propertyId ? {propertyId} : undefined),

  previewCondition: (condition: ConditionDefinition, propertyId?: string) =>
    ApiClient.post<SegmentPreviewResult>('/campaigns/segments/preview', { condition, propertyId }),

  suggestSegment: (brief: string, current?: CreateSegmentDto) =>
    ApiClient.post<CreateSegmentDto>('/campaigns/studio/suggest-segment', (current ? { brief, current } : { brief }) satisfies SuggestSegmentDto),

  getCampaigns: () => ApiClient.get<Campaign[]>('/campaigns'),

  getCampaignById: (id: string) => ApiClient.get<Campaign>(`/campaigns/${id}`),

  createDraft: (data: CreateDraftDto) => ApiClient.post<Campaign>('/campaigns', data),

  submitForApproval: (data: SubmitForApprovalDto) => ApiClient.post<void>(`/campaigns/${data.campaignId}/submit`, {}),

  scheduleCampaign: (data: ScheduleCampaignDto) =>
    ApiClient.post<void>(`/campaigns/${data.campaignId}/schedule`, { scheduledAt: data.scheduledAt }),

  getCampaignReport: (campaignId: string) => ApiClient.get<CampaignReport>(`/campaigns/${campaignId}/report`),

  getGuestCategories: (profileId: string) => ApiClient.get<GuestMarketingCategoriesDto>(guestCategoriesPath(profileId)),

  saveGuestCategories: (profileId: string, data: GuestMarketingCategoriesEditDto) =>
    ApiClient.put<void>(guestCategoriesPath(profileId), data),

  suggestGuestInterests: (profileId: string) =>
    ApiClient.post<GuestInterestSuggestion>(`${guestCategoriesPath(profileId)}/suggest`, {}),
};
