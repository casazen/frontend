import { isAxiosError } from 'axios';
import { ApiClient } from './client';
import { getProblemCode } from '@/lib/api-errors';

export interface WhatsAppNumberSetting {
  id: string;
  displayNumber: string;
  businessAccountId: string;
  openingTemplate: string;
  languageCode: string;
  connected: boolean;
  verifiedAt: string | null;
  revision: string | null;
}

export type NumberForm = Pick<WhatsAppNumberSetting, 'businessAccountId' | 'openingTemplate' | 'languageCode' | 'revision'> & { accessToken: string | null };

const base = '/settings/whatsapp/numbers';
const path = (id: string) => base + '/' + encodeURIComponent(id);

// Axios errors retain the request body. Expose only the stable error code to the UI.
async function safe(request: Promise<void>) {
  try { await request; }
  catch (error) {
    const code = isAxiosError(error) && getProblemCode(error.response?.data);
    throw new Error(code || 'whatsapp_setup_unavailable');
  }
}

export const whatsAppSettingsApi = {
  list: () => ApiClient.get<{ ready: boolean; numbers: WhatsAppNumberSetting[] }>(base),
  save: (id: string, form: NumberForm) => safe(ApiClient.put<void>(path(id), form, { timeout: 90000 })),
  verify: (id: string) => safe(ApiClient.post<void>(path(id) + '/verify', {}, { timeout: 90000 })),
  disconnect: (n: WhatsAppNumberSetting) => safe(ApiClient.delete<void>(path(n.id) + (n.revision ? '?revision=' + encodeURIComponent(n.revision) : ''))),
};
