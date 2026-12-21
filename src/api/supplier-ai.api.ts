import { ApiClient } from './client';

export type DraftTask = 'site' | 'service' | 'translate' | 'reply' | 'quote';
export interface DraftSource {
  task: DraftTask;
  text: string;
  language: string;
  serviceId?: string;
  requestId?: string;
}
export interface SupplierAiUsage {
  balance: { includedTokens: number; topUpTokens: number; usedTokens: number; remainingTokens: number };
  canTopUp: boolean;
  services: { id: string; name: string }[];
  requests: { id: string; name: string; createdAt: string }[];
}
export const supplierAiApi = {
  read: () => ApiClient.get<SupplierAiUsage>('/supplier/ai'),
  topUp: () => ApiClient.post<{ url: string }>('/supplier/ai/top-up'),
  draft: (source: DraftSource) => ApiClient.post<{ draft: string }>('/supplier/ai/draft', source, { timeout: 45000 }),
};
