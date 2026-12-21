import type { BillingPlan, PlanTier, RentalType } from '@/types';

export type SignupProfile = 'agency' | 'owner' | 'supplier' | 'long-rent';
export interface CommercialSelection {
  catalog?: number;
  vatCount?: number;
  profile: Exclude<SignupProfile, 'supplier'>;
  planTier: PlanTier;
  rentalArea?: RentalType;
  rooms: number;
  agencyName?: string;
  addons: string[];
  partnerCode?: string;
}
export interface CommercialAddon {
  code: string;
  context: 'short-rent' | 'long-rent' | 'all';
  priceMonthly: number | null;
  currency: string;
  purchasable: boolean;
  agencyIncluded?: boolean;
  agencyPurchasable?: boolean;
  agencyPriceMonthly?: number | null;
  includedInPlans?: PlanTier[];
  ownerOffer?: { priceMonthly: number | null; purchasable: boolean; pricePerPropertyMonthly?: number | null };
  pricePerPropertyMonthly?: number | null;
  requires?: string[];
  includedMonthlySends?: number | null;
}

/** Add-ons that cannot be bought alone: the SDI sends need the fiscal documents they send. */
export function withRequiredAddons(addons: string[], catalog: CommercialAddon[]): string[] {
  const required = addons.flatMap(code => catalog.find(addon => addon.code === code)?.requires ?? []);
  return [...new Set([...addons, ...required])];
}

export function withoutDependents(addons: string[], removed: string, catalog: CommercialAddon[]): string[] {
  return addons.filter(code => code !== removed && !(catalog.find(addon => addon.code === code)?.requires ?? []).includes(removed));
}

/** A plan or area change can drop a module another add-on still needs: SDI sends do not stay without fiscal documents. */
export function withoutMissingRequirements(addons: string[], catalog: CommercialAddon[], tier: PlanTier): string[] {
  const included = catalog.filter(addon => addon.includedInPlans?.includes(tier)).map(addon => addon.code);
  const selected = new Set([...addons, ...included]);
  const kept = addons.filter(code => (catalog.find(addon => addon.code === code)?.requires ?? []).every(required => selected.has(required)));
  return kept.length === addons.length ? addons : withoutMissingRequirements(kept, catalog, tier);
}
export function addonsForTier(catalog: CommercialAddon[], tier: PlanTier, meteredAgency = true): CommercialAddon[] {
  if (tier === 'Agency') return catalog.map(addon => ({
    ...addon,
    purchasable: !addon.agencyIncluded && !meteredAgency ? addon.purchasable : addon.agencyPurchasable === true,
    priceMonthly: addon.agencyIncluded ? 0 : meteredAgency ? addon.agencyPriceMonthly ?? null : addon.priceMonthly,
    pricePerPropertyMonthly: null,
    includedInPlans: addon.agencyIncluded && addon.agencyPurchasable ? ['Agency'] : [],
  }));
  return catalog.map(addon => addon.includedInPlans?.includes(tier)
    ? { ...addon, priceMonthly: 0, pricePerPropertyMonthly: null, purchasable: true }
    : (tier === 'Pro' || tier === 'Scale') && addon.ownerOffer ? { ...addon, ...addon.ownerOffer } : addon);
}
export const signupRentalType = (selection: CommercialSelection): RentalType => selection.rentalArea ?? (selection.profile === 'long-rent' ? 'LongTerm' : 'ShortTerm');
export const allowsExtras = (tier: PlanTier, code?: string) => tier !== 'Starter' || code === 'fiscal' || code === 'sdi';
export function applicableAddons(addons: CommercialAddon[], area: RentalType) {
  const context = area === 'LongTerm' ? 'long-rent' : 'short-rent';
  return addons.filter(addon => area === 'Both' || addon.context === 'all' || addon.context === context);
}
/** Unknown display prices never become a zero euro promise. Stripe remains authoritative. */
export function commercialUnitPrice(plan: BillingPlan | undefined, addons: CommercialAddon[], selection: CommercialSelection, properties = 1): number | null {
  if (!plan || !plan.purchasable || plan.priceMonthly <= 0) return null;
  if (withoutMissingRequirements(selection.addons, addons, selection.planTier).length !== selection.addons.length) return null;
  let total = plan.priceMonthly;
  for (const code of selection.addons) {
    const addon = addons.find(item => item.code === code);
    if (addon?.includedInPlans?.includes(selection.planTier)) continue;
    if (!allowsExtras(selection.planTier, code) || !addon?.purchasable || addon.priceMonthly === null || addon.currency !== plan.currency) return null;
    total += addon.priceMonthly + (addon.pricePerPropertyMonthly ?? 0) * properties;
  }
  return total;
}

export function agencyBaseEstimate(tariff: BillingPlan['agencyTariff'], units: number): number | null {
  if (!tariff || !Number.isSafeInteger(units) || units < 0 || units >= tariff.quoteFrom) return null;
  const billed = Math.max(units, tariff.minimumUnits ?? 0);
  const band = tariff.bands.find(band => billed <= band.upTo);
  return band ? Math.max(tariff.minimum, billed * band.unitPrice) : null;
}

export function availableForCheckout(selection: CommercialSelection, available: string[] = []) {
  const agency = selection.profile === 'agency';
  return selection.catalog === 4 && selection.rooms > 0 && selection.rooms <= 10000 &&
    available.includes(agency ? 'agency' : 'host') && (agency || selection.rooms === 1 || available.includes('extra-home')) &&
    selection.addons.every(code => available.includes(code) && (!selection.partnerCode || available.includes(`${code}-partner`))) &&
    (selection.vatCount ?? 0) <= 10000;
}
