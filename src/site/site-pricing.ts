// Prerendering needs VAT-exclusive list prices without access to Stripe. Keep these aligned with billing and PlanCatalog.

export type SitePlanId = 'starter' | 'pro' | 'scale' | 'agency';

export interface SitePlan {
  id: SitePlanId;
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

// The agency bands, minimum and quote threshold must match `AgencyUsagePricing` of the backend: the site cannot read them from there.
export const AGENCY_BANDS: readonly { from: number; to: number; monthly: number }[] = [
  { from: 10, to: 49, monthly: 11 },
  { from: 50, to: 149, monthly: 9.9 },
  { from: 150, to: 399, monthly: 8.8 },
];

export const AGENCY_MINIMUM_MONTHLY = AGENCY_BANDS[0].from * AGENCY_BANDS[0].monthly;

export const AGENCY_QUOTE_FROM = 400;

export const PRICE_CURRENCY = 'EUR';

/**
 * "€ 29" and "€ 9,90" in Italian (with a no-break space, so the amount never wraps), "€29" and "€9.90" in English: written out by hand rather than with `Intl`, so that the static HTML of
 * the build and the page hydrated in the browser read the same (the ICU data of Node and of a browser may differ in the spaces).
 */
export function formatEuro(amount: number, language: string): string {
  if (amount < 0) return '−' + formatEuro(-amount, language);
  const english = language.startsWith('en');
  const whole = Number.isInteger(amount);
  const digits = whole ? String(amount) : amount.toFixed(2);
  const [integer, fraction] = digits.split('.');
  const grouped = integer.replace(/\B(?=(\d{3})+(?!\d))/g, english ? ',' : '.');
  const number = fraction ? grouped + (english ? '.' : ',') + fraction : grouped;
  return english ? `€${number}` : `€\u00a0${number}`;
}

export const LOWEST_MONTHLY_PRICE = Math.min(...SITE_PLANS.filter((plan) => plan.id !== 'agency').map((plan) => plan.monthly));

export const SITE_ADDON_RATES = {
  ai: { monthly: 29, agencyPerProperty: 3.3 },
  channels: { monthly: 19, perProperty: 4 },
  fiscal: { monthly: 9 },
  sdi: { monthly: 12, agencyPerProperty: 1.1 },
  revenue: { monthly: 19, agencyPerProperty: 2.2 },
  crm: { monthly: 15, agencyPerProperty: 1.1 },
} as const;
