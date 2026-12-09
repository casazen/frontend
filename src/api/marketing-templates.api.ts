import { ApiClient } from './client';
import type { LocalEvent, RenderedEmail, SubjectKind } from './marketing-studio.api';

export const TEMPLATE_LANGUAGES = ['it', 'en'] as const;
export type TemplateLanguage = (typeof TEMPLATE_LANGUAGES)[number];

export const TEMPLATE_THEMES = ['season', 'offer', 'relationship', 'news'] as const;
export type TemplateTheme = (typeof TEMPLATE_THEMES)[number];

export const TEMPLATE_INPUTS = ['discount', 'offer_period', 'min_nights', 'event_name', 'event_date'] as const;
export type TemplateInput = (typeof TEMPLATE_INPUTS)[number];

export const TEMPLATE_VARIABLES = ['property_name', 'host_name', 'city', ...TEMPLATE_INPUTS] as const;

export interface TemplateContent {
  subject: string;
  preheader: string;
  headline: string;
  body: string;
  callToAction: string;
}

export interface MarketingTemplate {
  key: string;
  id: string | null;
  kind: 'preset' | 'org';
  language: TemplateLanguage;
  name: string;
  description: string | null;
  theme: TemplateTheme;
  months: number[];
  inputs: TemplateInput[];
  audiences: string[];
  cover: boolean;
  content: TemplateContent;
  source: 'ai' | 'manual' | 'copy' | null;
  basedOn: string | null;
  revision: number;
  updatedAt: string | null;
}

export interface MarketingTemplateList {
  language: TemplateLanguage;
  templates: MarketingTemplate[];
  canEdit: boolean;
}

export interface TemplateWrite {
  language: TemplateLanguage;
  name: string;
  theme: TemplateTheme;
  content: TemplateContent;
  source?: 'ai' | 'manual' | 'copy';
  prompt?: string;
  basedOn?: string;
  baseRevision?: number;
}

export interface TemplateProposal {
  language: TemplateLanguage;
  theme: TemplateTheme;
  name: string;
  content: TemplateContent;
  prompt: string;
}

export interface TemplateApplyRequest {
  template: string;
  language: TemplateLanguage;
  propertyId?: string | null;
  subjectKind?: SubjectKind | null;
  segmentId?: string;
  variables?: Partial<Record<TemplateInput, string>>;
  sourceEvent?: LocalEvent;
  assetId?: string;
  baseRevision?: number;
}

export interface TemplateApplied {
  assetId: string;
  subject: string;
  body: string;
  revision: number;
  campaignId: string | null;
}

const base = '/campaigns/studio/templates';

export const marketingTemplatesApi = {
  list: (language?: TemplateLanguage) => ApiClient.get<MarketingTemplateList>(base, language ? { language } : {}),
  propose: (request: { language: TemplateLanguage; theme: TemplateTheme; description: string }) =>
    ApiClient.post<TemplateProposal>(base + '/proposal', request, { timeout: 120000 }),
  create: (write: TemplateWrite) => ApiClient.post<MarketingTemplate>(base, write),
  update: (id: string, write: TemplateWrite) => ApiClient.put<MarketingTemplate>(base + '/' + id, write),
  remove: (id: string) => ApiClient.delete<void>(base + '/' + id),
  apply: (request: TemplateApplyRequest) => ApiClient.post<TemplateApplied>(base + '/apply', request),
  preview: (request: TemplateApplyRequest) => ApiClient.post<RenderedEmail>(base + '/preview', request),
};
