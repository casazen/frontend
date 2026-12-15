import { ApiClient } from './client';
import type { LatestSocialPost } from './marketing-social.api';

export const marketingChannels = [
  'email',
  'newsletter',
  'instagram',
  'facebook',
  'linkedin',
  'google-ads',
  'meta-ads',
  'linkedin-ads',
  'microsoft-ads',
  'chatgpt-ads',
] as const;
export type MarketingChannel = (typeof marketingChannels)[number];

export const socialPostChannels = ['instagram', 'facebook', 'linkedin'] as const;
export const adChannels = ['google-ads', 'meta-ads', 'linkedin-ads', 'microsoft-ads', 'chatgpt-ads'] as const;
export type SocialAdChannel = (typeof socialPostChannels)[number] | (typeof adChannels)[number];
const socialAdChannels: ReadonlySet<string> = new Set([...socialPostChannels, ...adChannels]);
export const isSocialAdChannel = (channel: string): channel is SocialAdChannel => socialAdChannels.has(channel);

export interface NewsletterSettings {
  segmentId: string | null;
  propertyId: string | null;
  cadenceDays: number;
  instructions: string;
  enabled: boolean;
}

export interface MarketingSettings {
  canEdit?: boolean;
  voice: string;
  propertyNotes: Record<string, string>;
  propertyUrls: Record<string, string>;
  monthlyEmailLimit: number;
  loyalStays: number;
  lostMonths: number;
  newsletter: NewsletterSettings;
}

// 'recurring' is an event the town's Wikipedia page says happens every year: its date this year is still to be checked.
export type EventConfidence = 'confirmed' | 'provisional' | 'recurring';

export interface LocalEvent {
  name: string;
  date: string;
  source: string;
  description: string;
  confidence?: EventConfidence | null;
}

// A home of the org, or a comune of the official ISTAT list.
export type EventPlace = string | { istatCode: string };

// 'brand': a content about an event or the host's brand, which speaks of no home (propertyId null).
export type SubjectKind = 'brand';

export interface ContentBrief {
  propertyId: string | null;
  subjectKind?: SubjectKind | null;
  segmentId?: string;
  channel: MarketingChannel;
  brief: string;
  eventName?: string;
  sourceEvent?: LocalEvent;
}

export interface MarketingCreative {
  headline: string;
  preheader: string;
  body: string;
  hashtags: string[] | null;
  callToAction: string;
  mediaUrls: string[] | null;
  html: string | null;
  credits?: string[] | null;
}

export interface GeneratedContent {
  subject: string;
  body: string;
  id: string;
  propertyId: string | null;
  subjectKind?: SubjectKind | null;
  segmentId: string | null;
  channel: MarketingChannel;
  approvedAt: string | null;
  trackingUrl: string | null;
  createdAt: string;
  campaignId?: string | null;
  sourceEvent?: LocalEvent | null;
  keywords: string;
  audience: string;
  budget: string;
  revision?: number;
  updatedAt?: string | null;
  content?: MarketingCreative | null;
  // The page the content points to, tagged for the count: what a copied post links, never the API address that redirects.
  publicUrl?: string | null;
  latestPost?: LatestSocialPost | null;
}

export type RevisionSource = 'ai' | 'ai-refine' | 'manual' | 'restore' | 'template';

export interface AssetRevision {
  number: number;
  source: RevisionSource;
  instruction: string | null;
  subject: string;
  content: MarketingCreative;
  createdAt: string;
}

export interface RenderedEmail {
  subject: string;
  preheader: string;
  html: string;
  fromName?: string;
}

export interface MarketingSender {
  fromName: string;
  signedBy: string;
  legalNameSet: boolean;
  registeredOfficeSet: boolean;
  contactSet: boolean;
  replyTo: string | null;
  complete: boolean;
}

export interface ImportPreview {
  headers: string[];
  sample: string[][];
  totalRows: number;
}

export interface ImportResult {
  imported: number;
  skipped: number;
  errors: { row: number; reason: string }[];
}

const studio = '/campaigns/studio';
const AI_TIMEOUT = { timeout: 120000 };
export const assetQueryKey = ['marketing-assets'];
// Without an edit the stored content is drafted; with one, an e-mail whose campaign is still a draft follows the new words (the server
// answers the same campaign, and refuses once it left the draft).
export const saveAssetDraft = (id: string, edit?: { subject: string; body: string; baseRevision?: number }) =>
  ApiClient.post<{ id: string }>(studio + '/assets/' + id + '/draft', edit ?? {});
export const approveAsset = (id: string) => ApiClient.post<GeneratedContent>(studio + '/assets/' + id + '/approve', {});
export const dismissAsset = (id: string) => ApiClient.post<void>(studio + '/assets/' + id + '/dismiss', {});
export const marketingStudioApi = {
  assets: () => ApiClient.get<GeneratedContent[]>(studio + '/assets'),
  settings: () => ApiClient.get<MarketingSettings>(studio + '/settings'),
  sender: () => ApiClient.get<MarketingSender>(studio + '/sender'),
  saveSettings: (value: MarketingSettings) => ApiClient.put<void>(studio + '/settings', value),
  suggestVoice: (examples: string, website?: string) =>
    ApiClient.post<{ voice: string }>(studio + '/suggest-voice', { examples, website }, { timeout: 120000 }),
  events: (place: EventPlace, from: string, to: string) =>
    ApiClient.post<LocalEvent[]>(
      studio + '/events',
      typeof place === 'string' ? { propertyId: place, from, to } : { istatCode: place.istatCode, from, to },
      { timeout: 120000 },
    ),
  generate: (brief: ContentBrief) => ApiClient.post<GeneratedContent>(studio + '/generate', brief, { timeout: 120000 }),
  createPost: (draft: Pick<ContentBrief, 'propertyId' | 'subjectKind' | 'channel' | 'brief'>) =>
    ApiClient.post<GeneratedContent>(studio + '/social', draft),
  previewImport: (file: File) => {
    const data = new FormData();
    data.append('file', file);
    return ApiClient.post<ImportPreview>('/marketing/import/preview', data, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  importGuests: (file: File, mapping: Record<string, number>, propertyId: string, basis: string, source: string) => {
    const data = new FormData();
    data.append('file', file);
    data.append('mapping', JSON.stringify(mapping));
    data.append('propertyId', propertyId);
    data.append('basis', basis);
    data.append('source', source);
    return ApiClient.post<ImportResult>('/marketing/import', data, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
};

export const contentStudioApi = {
  asset: (id: string) => ApiClient.get<GeneratedContent>(studio + '/assets/' + id),
  media: (propertyId: string | null, subjectKind?: SubjectKind | null) =>
    ApiClient.get<string[]>(studio + '/media', propertyId ? { propertyId } : subjectKind ? { subjectKind } : {}),
  update: (id: string, subject: string, content: MarketingCreative, baseRevision?: number) =>
    ApiClient.put<GeneratedContent>(studio + '/assets/' + id + '/content', { subject, content, baseRevision }),
  refine: (id: string, instruction: string, subject: string, content: MarketingCreative, baseRevision?: number) =>
    ApiClient.post<GeneratedContent>(studio + '/assets/' + id + '/refine', { instruction, subject, content, baseRevision }, AI_TIMEOUT),
  revisions: (id: string) => ApiClient.get<AssetRevision[]>(studio + '/assets/' + id + '/revisions'),
  restore: (id: string, number: number) => ApiClient.post<GeneratedContent>(studio + '/assets/' + id + '/revisions/' + number + '/restore', {}),
  emailPreview: (id: string, subject?: string, content?: MarketingCreative) =>
    ApiClient.post<RenderedEmail>(studio + '/assets/' + id + '/email-preview', content ? { subject, content } : {}),
};

export const revisionsQueryKey = (id: string) => ['marketing-asset-revisions', id];

export const singleAssetQueryKey = (id: string) => ['marketing-asset', id];
