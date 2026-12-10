import { ApiClient } from '@/api/client';
import type {
  AddonUsage,
  BillingPlan,
  BillingProfile,
  BillingProfileRequest,
  BillingSubscription,
  CheckoutSessionRequest,
  CheckoutSessionResponse,
  OrgAddon,
  OrgAddonPurchase,
  PortalSessionResponse,
} from '@/types';

export const BillingApi = {
  getPlans: (): Promise<BillingPlan[]> => ApiClient.get<BillingPlan[]>('/billing/plans'),

  getSubscription: (): Promise<BillingSubscription> => ApiClient.get<BillingSubscription>('/billing/subscription'),

  createCheckoutSession: (request: CheckoutSessionRequest): Promise<CheckoutSessionResponse> =>
    ApiClient.post<CheckoutSessionResponse>('/billing/checkout-session', request),

  createPortalSession: (returnPath?: string): Promise<PortalSessionResponse> =>
    ApiClient.post<PortalSessionResponse>('/billing/portal-session', returnPath ? { returnPath } : undefined),

  updateProfile: (request: BillingProfileRequest): Promise<BillingProfile> =>
    ApiClient.put<BillingProfile>('/billing/profile', request),

  getOrgAddons: (): Promise<OrgAddon[]> => ApiClient.get<OrgAddon[]>('/billing/addons'),

  buyOrgAddon: (code: string): Promise<OrgAddonPurchase> => ApiClient.post<OrgAddonPurchase>(`/billing/addons/${encodeURIComponent(code)}`),

  getAddonUsage: (): Promise<AddonUsage> => ApiClient.get<AddonUsage>('/billing/addon-usage'),

  buyAiCreditTopUp: (returnPath?: string): Promise<CheckoutSessionResponse> =>
    ApiClient.post<CheckoutSessionResponse>('/billing/ai-credit/top-up', returnPath ? { returnPath } : undefined),
};
