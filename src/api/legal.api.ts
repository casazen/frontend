import { ApiClient } from '@/api/client';
import type { LegalDocumentKey, LegalDocumentMeta, SubprocessorsDocument } from '@/types/onboarding.types';

export interface MetaDataDeletionStatus {
  status: 'received' | 'completed';
  requestedAt: string;
  completedAt: string | null;
}

export const LegalApi = {
  getDocument: (key: LegalDocumentKey, lang?: string): Promise<LegalDocumentMeta> =>
    ApiClient.get<LegalDocumentMeta>(`/legal/${key}`, lang ? { lang } : undefined, { public: true }),
  getTos: (lang?: string): Promise<LegalDocumentMeta> => LegalApi.getDocument('tos', lang),
  getPrivacy: (lang?: string): Promise<LegalDocumentMeta> => LegalApi.getDocument('privacy', lang),
  getDpa: (lang?: string): Promise<LegalDocumentMeta> => LegalApi.getDocument('dpa', lang),
  getSubprocessors: (): Promise<SubprocessorsDocument> =>
    ApiClient.get<SubprocessorsDocument>('/legal/subprocessors', undefined, { public: true }),
  getMetaDataDeletion: (code: string): Promise<MetaDataDeletionStatus> =>
    ApiClient.get<MetaDataDeletionStatus>(`/public/meta/data-deletion/${encodeURIComponent(code)}`, undefined, { public: true }),
};
