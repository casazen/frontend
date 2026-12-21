import { EXTRA_HOME, MODULES, SITE_PLANS, type SitePlanId } from './site-pricing';

export const MAX_APARTMENTS = 100_000;
export const EXAMPLE_ACTIVITY = { staysPerApartment: 6, minutesPerStay: 15, hourlyValue: 24 } as const;
export function validUnits(units: number) {
  return Number.isInteger(units) && units >= 1 && units <= MAX_APARTMENTS;
}

export function baseCost(plan: SitePlanId, units: number) {
  if (!validUnits(units)) return null;
  return plan === 'agency' ? SITE_PLANS[0].monthly * units : SITE_PLANS[1].monthly + EXTRA_HOME * (units - 1);
}

// AI refills are millions of tokens. SDI refills are blocks of 50 invoices.
export function quote(plan: SitePlanId, units: number, ai = true, vatIds = 1, aiRefills = 0, sdiRefills = 0) {
  const base = baseCost(plan, units);
  if (base === null || ![vatIds, aiRefills, sdiRefills].every(n => Number.isSafeInteger(n) && n >= 0 && n <= MAX_APARTMENTS)) return null;
  const cents = (n: number) => Math.round(n * 100);
  const aiCost = ai ? MODULES.ai.monthly + aiRefills * MODULES.ai.refill : 0;
  const sdi = vatIds ? cents(vatIds * MODULES.sdi.monthly + sdiRefills * MODULES.sdi.refill) : 0;
  return { base, ai: aiCost, sdi: sdi / 100, total: (cents(base + aiCost) + sdi) / 100 };
}

export function estimate(units: number) {
  const agency = baseCost('agency', units);
  if (agency === null) return null;
  const { staysPerApartment, minutesPerStay, hourlyValue } = EXAMPLE_ACTIVITY;
  const stays = units * staysPerApartment;
  const hours = stays * minutesPerStay / 60;
  return { agency, stays, hours, value: hours * hourlyValue };
}
