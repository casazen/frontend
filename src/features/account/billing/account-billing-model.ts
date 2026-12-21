import { isLiveSubscription, needsPaymentAction } from '@/features/billing/billing-utils';
import type { BillingPlan, BillingSubscription, BillingSubscriptionStatus, Entitlement, PlanTier } from '@/types';

const UNLIMITED_FROM = 1_000_000;

export interface Meter {
  used: number;
  max: number | null;
}

export interface PlanUsage {
  properties: Meter | null;
  seats: Meter | null;
}

function meterOf(used: unknown, max: unknown): Meter | null {
  if (typeof used !== 'number' || typeof max !== 'number') return null;
  return { used, max: max < 0 || max >= UNLIMITED_FROM ? null : max };
}

export function readPlanUsage(entitlement: Entitlement | undefined): PlanUsage {
  return {
    properties: meterOf(entitlement?.usage?.properties, entitlement?.limits?.maxProperties),
    seats: meterOf(entitlement?.usage?.seats, entitlement?.limits?.maxSeats),
  };
}

export function pickShownTier(openAccess: boolean, subscription: BillingSubscription, effective: PlanTier | null): PlanTier {
  return openAccess ? subscription.planTier : (effective ?? subscription.planTier);
}

export function nextChargeAt(subscription: BillingSubscription): string | null {
  const { status, currentPeriodEnd } = subscription;
  return currentPeriodEnd && status !== 'canceled' && status !== 'none' ? currentPeriodEnd : null;
}

export function arePricesPending(plans: readonly BillingPlan[] | undefined, status: BillingSubscriptionStatus): boolean {
  return plans !== undefined && !isLiveSubscription(status) && !plans.some((plan) => plan.purchasable);
}

export type PlanNotice = 'openAccess' | 'openAccessPricesPending' | 'pricesPending';

export function pickPlanNotice(openAccess: boolean, pricesPending: boolean): PlanNotice | null {
  if (openAccess) return pricesPending ? 'openAccessPricesPending' : 'openAccess';
  return pricesPending ? 'pricesPending' : null;
}

export type PlanPrimary = 'fixPayment' | 'view' | 'choose' | 'change';

export function pickPlanPrimary(status: BillingSubscriptionStatus, pricesPending: boolean): PlanPrimary {
  if (needsPaymentAction(status)) return 'fixPayment';
  if (pricesPending) return 'view';
  return status === 'none' || status === 'canceled' ? 'choose' : 'change';
}

export type PlanAction = 'current' | 'portal' | 'unavailable' | 'checkout';

export function pickPlanAction(plan: BillingPlan, shownTier: PlanTier, status: BillingSubscriptionStatus): PlanAction {
  if (isLiveSubscription(status)) return plan.tier === shownTier ? 'current' : 'portal';
  return plan.purchasable ? 'checkout' : 'unavailable';
}

/** The monthly price of a plan that can be bought, or `null`: an amount that is zero because nobody set it is never shown. */
export function planPrice(plan: BillingPlan): number | null {
  return plan.purchasable && plan.priceMonthly > 0 ? plan.priceMonthly : null;
}

/** Only compare published flat fees in the same currency and tax regime. */
export function monthlyBaseDifference(current: BillingPlan | undefined, candidate: BillingPlan, properties: number | undefined) {
  if (!current || properties === undefined || current.currency !== candidate.currency ||
      current.pricesIncludeVat !== candidate.pricesIncludeVat ||
      [current, candidate].some(plan => plan.billingUnit === 'room' || plan.agencyTariff ||
        planPrice(plan) === null || propertiesOverAllowance(plan, properties) !== null)) return null;
  return Math.round((candidate.priceMonthly - current.priceMonthly) * 100) / 100;
}

export function formatPlanPrice(price: number, currency: string, locale: string): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: currency || 'EUR',
    minimumFractionDigits: Number.isInteger(price) ? 0 : 2,
  }).format(price);
}

export type BaseOfferPrice = { kind: 'host'; first: string; extra: string } | { kind: 'agency'; perApartment: string };

/** The price phrase of a price list 3.8 offer from the amounts the server gives; an earlier offer, or a missing amount, has none. */
export function baseOfferPrice(plan: BillingPlan, locale: string): BaseOfferPrice | null {
  const offer = plan.baseOffer;
  if (!offer || offer.legacy) return null;
  const money = (amount: number) => formatPlanPrice(amount, offer.currency, locale);
  if (offer.audience === 'host' && offer.firstPropertyPriceMonthly != null && offer.extraPropertyPriceMonthly != null) {
    return { kind: 'host', first: money(offer.firstPropertyPriceMonthly), extra: money(offer.extraPropertyPriceMonthly) };
  }
  if (offer.audience === 'agency' && offer.activeApartmentPriceMonthly != null) {
    return { kind: 'agency', perApartment: money(offer.activeApartmentPriceMonthly) };
  }
  return null;
}

// Price list 3.8: Host Base and Agency Base are priced per property and have no maximum, so a cap is never presented as part of them.
const UNCAPPED_TIERS: readonly PlanTier[] = ['Starter', 'Agency'];

export type PropertyAllowance = { kind: 'unlimited' } | { kind: 'upTo'; count: number } | null;

export function propertyAllowance(plan: BillingPlan): PropertyAllowance {
  if (plan.unitAllowance < 0 || plan.unitAllowance >= UNLIMITED_FROM) return { kind: 'unlimited' };
  return UNCAPPED_TIERS.includes(plan.tier) ? null : { kind: 'upTo', count: plan.unitAllowance };
}

export function propertiesOverAllowance(plan: BillingPlan, used: number | undefined): number | null {
  if (used === undefined || plan.unitAllowance < 0 || used <= plan.unitAllowance) return null;
  return used;
}

export interface PortalHandle {
  open: () => void;
  pending: boolean;
}
