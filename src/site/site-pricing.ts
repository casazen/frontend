/**
 * The prices of CasaZen shown by the public site: the public monthly amounts the product owner chose to publish on
 * 2026-12-09, excluding VAT, with the limits of the plans that the app enforces (`PlanCatalog` of the backend).
 * The app reads the amounts it charges from Stripe and from the billing configuration: when the price list changes, this file
 * changes with it. Pure module: the prerender, the JSON-LD of the head and the tests read it.
 */

export type SitePlanId = 'starter' | 'pro' | 'scale' | 'agency';

export interface SitePlan {
  id: SitePlanId;
  /** Monthly price excluding VAT; for the agency plan, the price of each unit in the first band. */
  monthly: number;
  properties: number | null;
  seats: number | null;
  aiIncluded: boolean;
  featured?: boolean;
}

export const SITE_PLANS: readonly SitePlan[] = [
  { id: 'starter', monthly: 29, properties: 3, seats: 2, aiIncluded: false },
  { id: 'pro', monthly: 79, properties: 50, seats: 10, aiIncluded: false, featured: true },
  { id: 'scale', monthly: 199, properties: null, seats: null, aiIncluded: true },
  { id: 'agency', monthly: 11, properties: null, seats: null, aiIncluded: false },
];

/** Bands of the agency plan, monthly price of each unit excluding VAT (`AgencyUsagePricing` of the backend). */
export const AGENCY_BANDS: readonly { from: number; to: number; monthly: number }[] = [
  { from: 10, to: 49, monthly: 11 },
  { from: 50, to: 149, monthly: 9.9 },
  { from: 150, to: 399, monthly: 8.8 },
];

/** Up to 9 homes the agency plan bills this flat monthly amount (the first tier of `AgencyUsagePricing.Minimum`). */
export const AGENCY_MINIMUM_MONTHLY = 100;

export const AGENCY_QUOTE_FROM = 400;

export const PRICE_CURRENCY = 'EUR';

/**
 * "€ 29" and "€ 9,90" in Italian (with a no-break space, so the amount never wraps), "€29" and "€9.90" in English: written out by hand rather than with `Intl`, so that the static HTML of
 * the build and the page hydrated in the browser read the same (the ICU data of Node and of a browser may differ in the spaces).
 */
export function formatEuro(amount: number, language: string): string {
  const english = language.startsWith('en');
  const whole = Number.isInteger(amount);
  const digits = whole ? String(amount) : amount.toFixed(2);
  const number = english ? digits : digits.replace('.', ',');
  return english ? `€${number}` : `€\u00a0${number}`;
}

export const LOWEST_MONTHLY_PRICE = Math.min(...SITE_PLANS.filter((plan) => plan.id !== 'agency').map((plan) => plan.monthly));
