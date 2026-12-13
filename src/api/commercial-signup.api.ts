import { ApiClient } from '@/api/client';
import type { CommercialAddon } from '@/features/onboarding/commercial-model';
export const CommercialSignupApi = {
  getSubscriptionCatalog: (catalog: number) => ApiClient.get<CommercialAddon[]>(`/billing/commercial-catalog?catalog=${catalog}`),
  getCatalog: () => ApiClient.get<CommercialAddon[]>('/billing/commercial-catalog'),
};
