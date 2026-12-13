import { AGENCY_BANDS, AGENCY_MINIMUM_MONTHLY, AGENCY_QUOTE_FROM, SITE_ADDON_RATES, SITE_PLANS, type SitePlanId } from './site-pricing';

export const ADDONS = ['ai', 'channels', 'booking', 'compliance', 'operations', 'identification', 'fiscal', 'sdi', 'revenue', 'crm'] as const;
export type AddonId = typeof ADDONS[number];
export type Access = 'included' | 'extra' | 'unavailable';
export interface Scenario {
  plan: SitePlanId;
  properties: number;
  bookings: number;
  minutes: number;
  hourly: number;
  tools: number;
  modules: AddonId[];
  checks: number;
  nfc: boolean;
}

export const EXAMPLE: Scenario = {
  plan: 'scale', properties: 5, bookings: 30, minutes: 15, hourly: 24, tools: 240, modules: [], checks: 30, nfc: false,
};

export const LIMITS = {
  checks: [0, 1000000], properties: [1, 100000], bookings: [0, 1000000], minutes: [0, 1440], hourly: [0, 100000], tools: [0, 10000000],
} as const;

export function validField(field: keyof typeof LIMITS, value: number) {
  const [min, max] = LIMITS[field];
  return value >= min && value <= max &&
    (field === 'hourly' || field === 'tools' ? Math.abs(value * 100 - Math.round(value * 100)) < 0.000001 : Number.isInteger(value));
}

const money = (x: number) => Math.round(x * 100) / 100;
export function access(plan: SitePlanId, id: AddonId): Access {
  if (plan === 'starter') return id === 'fiscal' || id === 'sdi' ? 'extra' : 'unavailable';
  if (id === 'booking' || id === 'operations' || id === 'compliance') return 'included';
  if (plan === 'agency' && (id === 'channels' || id === 'fiscal')) return 'included';
  if (plan === 'scale' && id === 'ai') return 'included';
  return 'extra';
}

export function addonCost(s: Scenario, id: AddonId) {
  const { plan, properties, checks, nfc } = s;
  const status = access(plan, id);
  if (status === 'included') return 0;
  if (status === 'unavailable' || !validField('properties', properties)) return null;
  if (plan === 'agency' && properties >= AGENCY_QUOTE_FROM) return null;
  if (id === 'identification') {
    const { perCheck, nfcSupplement } = SITE_ADDON_RATES.identification;
    return validField('checks', checks) ? money(checks * (perCheck + (nfc ? nfcSupplement : 0))) : null;
  }
  if (!(id in SITE_ADDON_RATES)) return null;
  const tariff = SITE_ADDON_RATES[id as keyof typeof SITE_ADDON_RATES];
  if (plan === 'agency') {
    return 'agencyPerProperty' in tariff ? money(properties * tariff.agencyPerProperty) : null;
  }
  if (!('monthly' in tariff)) return null;
  return money(tariff.monthly + ('perProperty' in tariff ? properties * tariff.perProperty : 0));
}

export function baseCost(id: SitePlanId, units: number) {
  if (!validField('properties', units)) return null;
  const plan = SITE_PLANS.find(item => item.id === id)!;
  if (plan.properties !== null && units > plan.properties) return null;
  if (id !== 'agency') return plan.monthly;
  const band = AGENCY_BANDS.find(item => units <= item.to);
  return band ? money(Math.max(AGENCY_MINIMUM_MONTHLY, band.monthly * units)) : null;
}

export function withRequired(modules: AddonId[]): AddonId[] {
  return ADDONS.filter(id => modules.includes(id) || (id === 'fiscal' && modules.includes('sdi')));
}

export function toggleAddon(modules: AddonId[], id: AddonId, selected: boolean) {
  return selected ? withRequired([...modules, id])
    : modules.filter(item => item !== id && !(id === 'fiscal' && item === 'sdi'));
}

export function changePlan(s: Scenario, plan: SitePlanId): Scenario {
  const kept = s.modules.filter(id => access(s.plan, id) === 'extra' && access(plan, id) === 'extra');
  return { ...s, plan, modules: withRequired(kept) };
}

export function estimate(s: Scenario) {
  const { plan, properties } = s;
  const base = baseCost(plan, properties);
  const modules = withRequired(s.modules);
  const ai = access(plan, 'ai') === 'included' || (access(plan, 'ai') === 'extra' && modules.includes('ai'));
  const extras = modules.filter(id => access(plan, id) !== 'included').map(id => ({ id, price: addonCost(s, id) }));
  const monthly = base === null || extras.some(e => e.price === null)
    ? null : money(base + extras.reduce((sum, item) => sum + item.price!, 0));
  const hours = !ai ? 0 : validField('bookings', s.bookings) && validField('minutes', s.minutes)
    ? s.bookings * s.minutes / 60 : null;
  const timeValue = !ai ? 0 : hours !== null && validField('hourly', s.hourly) ? money(hours * s.hourly) : null;
  const cash = monthly === null || !validField('tools', s.tools) ? null : money(s.tools - monthly);
  const benefit = cash === null || timeValue === null ? null : money(cash + timeValue);
  return { ai, base, extras, monthly, hours, timeValue, cash, benefit };
}

export function suggestPlan(properties: number, modules: AddonId[], owners: boolean, seats = 1): SitePlanId {
  if (owners) return 'agency';
  const options = SITE_PLANS.filter(p => p.id !== 'agency' && baseCost(p.id, properties) !== null &&
    (p.seats === null || p.seats >= seats) && modules.every(id => access(p.id, id) !== 'unavailable'));
  const ranked = options.map(({ id }) => ({
    id, monthly: estimate({ ...EXAMPLE, properties, modules, plan: id }).monthly,
  }));
  return ranked.sort((a, b) => (a.monthly ?? Infinity) - (b.monthly ?? Infinity))[0]?.id ?? 'scale';
}
