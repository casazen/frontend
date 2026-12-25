// Commercial list 3.8. Amounts exclude VAT. No Stripe identifiers belong in the public bundle.
export const SITE_PLANS = [
  { id: 'agency', monthly: 14 },
  { id: 'host', monthly: 12 },
] as const;
export type SitePlanId = typeof SITE_PLANS[number]['id'];
export const LOWEST_MONTHLY_PRICE = SITE_PLANS[1].monthly;
export const EXTRA_HOME = 4;
export const MODULES = {
  ai: { monthly: 9, included: 2, refill: 3 },
  sdi: { monthly: 16.9, included: 50, refill: 12.9 },
} as const;

export const SUPPLIER_PLANS = [
  { id: 'free', monthly: 0, invoices: 0 },
  { id: 'smart', monthly: 6.9, invoices: 0 },
  { id: 'business', monthly: 12.9, invoices: 20 },
  { id: 'pro', monthly: 18.9, invoices: 50 },
] as const;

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

export const MODULE_IDS = ['ai', 'sdi'] as const;
export function benefits(plan: SitePlanId) {
  const standard = ['channels', 'prices', 'guest', 'operations', 'tax'];
  return plan === 'agency' ? [...standard, 'owners'] : standard;
}
