import { AGENCY_BANDS, AGENCY_MINIMUM_MONTHLY, AGENCY_QUOTE_FROM, SITE_ADDON_RATES, SITE_PLANS, type SitePlanId } from './site-pricing';

export const ADDONS = ['identification', 'booking', 'channels', 'compliance', 'operations', 'ai', 'fiscal', 'sdi', 'revenue', 'crm'] as const;
export type AddonId = typeof ADDONS[number];
type Access = 'included' | 'extra' | 'unavailable';

export const MAX_APARTMENTS = 100_000;
export const EXAMPLE_ACTIVITY = { staysPerApartment: 6, minutesPerStay: 15, hourlyValue: 24 } as const;

export function validUnits(units: number) {
  return Number.isInteger(units) && units >= 1 && units <= MAX_APARTMENTS;
}

const money = (x: number) => Math.round(x * 100) / 100;

export function access(plan: SitePlanId, id: AddonId): Access {
  if (id === 'identification') return 'included';
  if (plan === 'starter') return id === 'fiscal' || id === 'sdi' ? 'extra' : 'unavailable';
  if (id === 'booking' || id === 'operations' || id === 'compliance') return 'included';
  if (plan === 'agency' && (id === 'channels' || id === 'fiscal')) return 'included';
  if (plan === 'scale' && (id === 'ai' || id === 'channels')) return 'included';
  return 'extra';
}

export function addonCost(plan: SitePlanId, properties: number, id: AddonId) {
  const status = access(plan, id);
  if (status === 'included') return 0;
  if (status === 'unavailable' || !validUnits(properties) || !(id in SITE_ADDON_RATES)) return null;
  const tariff = SITE_ADDON_RATES[id as keyof typeof SITE_ADDON_RATES];
  if (plan === 'agency') {
    return properties < AGENCY_QUOTE_FROM && 'agencyPerProperty' in tariff ? money(properties * tariff.agencyPerProperty) : null;
  }
  return money(tariff.monthly + ('perProperty' in tariff ? properties * tariff.perProperty : 0));
}

export function baseCost(id: SitePlanId, units: number) {
  if (!validUnits(units)) return null;
  const plan = SITE_PLANS.find(item => item.id === id)!;
  if (plan.properties !== null && units > plan.properties) return null;
  if (id !== 'agency') return plan.monthly;
  const band = AGENCY_BANDS.find(item => units <= item.to);
  return band ? money(Math.max(AGENCY_MINIMUM_MONTHLY, band.monthly * units)) : null;
}

export function estimate(units: number) {
  if (!validUnits(units)) return null;
  // Owner mandates cannot be inferred from portfolio size. Quote Agency separately.
  const plan = SITE_PLANS.filter(p => p.id !== 'agency' && baseCost(p.id, units) !== null)
    .sort((a, b) => a.monthly - b.monthly)[0];
  const { staysPerApartment, minutesPerStay, hourlyValue } = EXAMPLE_ACTIVITY;
  const stays = units * staysPerApartment;
  const hours = stays * minutesPerStay / 60;
  const value = money(hours * hourlyValue);
  return {
    plan, stays, hours, value, savings: money(value - plan.monthly),
    agency: baseCost('agency', units),
  };
}

export function fullCost(plan: SitePlanId, units: number) {
  let total = baseCost(plan, units);
  if (total === null) return null;
  for (const item of ADDONS) {
    if (access(plan, item) !== 'extra') continue;
    const cost = addonCost(plan, units, item);
    if (cost === null) return null;
    total += cost;
  }
  return money(total);
}
