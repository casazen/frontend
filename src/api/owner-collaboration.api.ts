import type { OwnerConversation, OwnerDocument, StartOwnerConversationBody } from '@/types';
import axios from '@/lib/axios';
import { ApiClient } from './client';

/** A document the agency shares with an owner, as the agency sees it. */
export interface SharedOwnerDocument {
  document: OwnerDocument;
  ownerName: string;
  visible: boolean;
  revokedAt?: string | null;
  downloads: number;
  lastDownloadAt?: string | null;
}

export interface NewDocumentVersion {
  documentId: string;
  file: File;
  effectiveFrom?: string;
  expiresOn?: string;
}

export type AskOwnerBody = Omit<StartOwnerConversationBody, 'agencyId'> & { ownerId: string };

export interface OwnerAskResult {
  /** The same question left a short time ago: nothing was sent now. */
  alreadyAsked: boolean;
  /** 0 when nobody can be told by e-mail: the words wait in the portal. */
  emailsQueued: number;
  conversation: OwnerConversation;
}

const BASE = '/owner-collaboration';

export const ownerCollaborationApi = {
  listDocuments: (ownerId?: string) => ApiClient.get<SharedOwnerDocument[]>(`${BASE}/documents`, ownerId ? { ownerId } : undefined),

  addVersion: async ({ documentId, file, effectiveFrom, expiresOn }: NewDocumentVersion): Promise<SharedOwnerDocument> => {
    const data = new FormData();
    data.append('file', file);
    if (effectiveFrom) data.append('effectiveFrom', effectiveFrom);
    if (expiresOn) data.append('expiresOn', expiresOn);
    const response = await axios.post<SharedOwnerDocument>(`${BASE}/documents/${encodeURIComponent(documentId)}/versions`, data, { headers: { 'Content-Type': 'multipart/form-data' } });
    return response.data;
  },

  withdraw: (documentId: string) => ApiClient.post<SharedOwnerDocument>(`${BASE}/documents/${encodeURIComponent(documentId)}/revoke`),

  ask: (body: AskOwnerBody) => ApiClient.post<OwnerAskResult>(`${BASE}/ask`, body),
};
