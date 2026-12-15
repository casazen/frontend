import { ApiClient } from '@/api/client';
import { UnexpectedApiResponseError } from '@/lib/api-errors';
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
  OrgAddonQuote,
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

  getOrgAddons: async (): Promise<OrgAddon[]> => {
    const data = await ApiClient.get<unknown>('/billing/addons');
    if (!Array.isArray(data)) throw new UnexpectedApiResponseError('/billing/addons');
    return data as OrgAddon[];
  },

  changeBaseProperties: (quote: {
    quantity: number; previousQuantity: number; planTier: BillingSubscription['planTier']; unitPriceMonthly: number;
  }): Promise<OrgAddonPurchase> => ApiClient.post<OrgAddonPurchase>('/billing/base31/properties', quote),

  buyOrgAddon: (code: string, quote: OrgAddonQuote): Promise<OrgAddonPurchase> =>
    ApiClient.post<OrgAddonPurchase>(`/billing/addons/${encodeURIComponent(code)}`, quote),

  getAddonUsage: (): Promise<AddonUsage> => ApiClient.get<AddonUsage>('/billing/addon-usage'),

  buyAiCreditTopUp: (returnPath?: string): Promise<CheckoutSessionResponse> =>
    ApiClient.post<CheckoutSessionResponse>('/billing/ai-credit/top-up', returnPath ? { returnPath } : undefined),

  buySdiCreditTopUp: (vatNumber: string, returnPath?: string): Promise<CheckoutSessionResponse> =>
    ApiClient.post<CheckoutSessionResponse>('/billing/sdi-credit/top-up', { vatNumber, returnPath }),
};
