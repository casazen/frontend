import type { PlanTier } from './org.types';

export type BillingSubscriptionStatus =
  | 'active'
  | 'trialing'
  | 'past_due'
  | 'incomplete'
  | 'unpaid'
  | 'canceled'
  | 'none';

export interface BillingPlan {
  tier: PlanTier;
  displayName: string;
  priceMonthly: number;
  pricesIncludeVat?: boolean;
  agencyTariff?: { purchasable: boolean; minimum: number; quoteFrom: number; bands: { upTo: number; unitPrice: number }[]; minimumUnits?: number } | null;
  billingUnit?: 'room' | 'plan';
  currency: string;
  unitAllowance: number;
  features: string[];
  purchasable: boolean;
  /** Price list 3.8 offer (backend `PlanCatalogV38`): the prices are the server's, the client never writes one. */
  baseOffer?: BasePlanOffer | null;
}

export interface BasePlanOffer {
  audience: 'host' | 'agency';
  legacy: boolean;
  firstPropertyPriceMonthly?: number | null;
  extraPropertyPriceMonthly?: number | null;
  activeApartmentPriceMonthly?: number | null;
  currency: string;
  pricesIncludeVat: boolean;
}

export interface BillingSubscription {
  roomQuantity?: number;
  vatCount?: number;
  usesMeteredAgencyBilling?: boolean;
  commercialCatalog?: number;
  billablePropertyCount?: number;
  enabledAddons?: string[];
  planTier: PlanTier;
  status: BillingSubscriptionStatus;
  currentPeriodEnd: string | null;
  seats: number;
  billingCountry: string | null;
  vatId: string | null;
  sdiRecipientCode?: string | null;
  pecEmail?: string | null;
  fiscalCode?: string | null;
}

export interface CheckoutSessionRequest {
  planTier: PlanTier;
  commercialSignup?: import('@/features/onboarding/commercial-model').CommercialSelection;
  billingCountry: string;
  vatId?: string;
  returnPath?: string;
}

export interface CheckoutSessionResponse {
  checkoutUrl: string;
}

export interface PortalSessionResponse {
  portalUrl: string;
}

export interface BillingProfileRequest {
  billingCountry: string;
  vatId?: string;
}

export interface BillingProfile {
  billingCountry: string;
  vatId: string | null;
  viesValidated: boolean | null;
}

export interface AiCreditUsage {
  period: string;
  includedTokens: number;
  topUpTokens: number;
  usedTokens: number;
  remainingTokens: number;
  topUpSize: number;
  topUpAvailable: boolean;
  topUpEurCents?: number | null;
}

export interface SdiSendsUsage {
  period: string;
  sent: number;
  included: number;
  excess: number;
}

export interface SdiQuotaUsage {
  vatNumber: string;
  period: string;
  sent: number;
  received: number;
  included: number;
  topUpDocuments: number;
  remaining: number;
  topUpAvailable: boolean;
  topUpSize: number;
  topUpEurCents: number;
}

export interface AddonUsage {
  ai: AiCreditUsage | null;
  sdi: SdiSendsUsage | null;
  sdiQuotas?: SdiQuotaUsage[] | null;
}

export type OrgAddonState = 'active' | 'available' | 'unavailable';

export type OrgAddonReason = 'no_subscription' | 'plan_too_low' | 'not_self_service' | 'not_offered' | 'requires_other';

export interface OrgAddon {
  code: string;
  context: 'short-rent' | 'long-rent' | 'all';
  state: OrgAddonState;
  reason: OrgAddonReason | null;
  includedInPlan: boolean;
  priceMonthly: number | null;
  pricePerPropertyMonthly: number | null;
  currency: string;
  requires: string[];
  includedMonthlySends: number | null;
}

export interface OrgAddonQuote {
  planTier: PlanTier;
  unitPriceMonthly: number;
  quantity: number | null;
  perUnitUsage: boolean;
  propertyUnitPriceMonthly?: number;
  propertyQuantity?: number;
}

export type OrgAddonPurchase =
  | { status: 'processing' | 'already_active' }
  | { status: 'payment_required'; paymentUrl: string };
