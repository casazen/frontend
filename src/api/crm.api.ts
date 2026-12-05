import { ApiClient } from './client';
import type {
  CrmProfileDetail,
  CrmProfileList,
  CrmProfileListParams,
  ImportedConfirmationsResult,
  SendConfirmationResult,
  SetCrmTagsRequest,
} from '@/types/crm.types';

export const CrmApi = {
  // The search can be an e-mail address or a phone number: the filters go in the body, never in a URL that proxies and access logs keep.
  getGuests: (params: CrmProfileListParams = {}) =>
    ApiClient.post<CrmProfileList>('/crm/guests/search', params, { read: true }),

  getGuest: (id: string) => ApiClient.get<CrmProfileDetail>(`/crm/guests/${id}`),

  setTags: (id: string, tags: string[]) => ApiClient.put<void>(`/crm/guests/${id}/tags`, { tags } satisfies SetCrmTagsRequest),

  sendConfirmation: (contactId: string) =>
    ApiClient.post<SendConfirmationResult>(`/crm/contacts/${contactId}/send-confirmation`),

  sendImportedConfirmations: (propertyId: string | null) =>
    ApiClient.post<ImportedConfirmationsResult>('/crm/contacts/imported/send-confirmations', { propertyId }),
};
