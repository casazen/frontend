import { addonCost, baseCost } from '@/site/site-estimate';
import { describe, expect, it } from 'vitest';
import { addonsForTier, agencyBaseEstimate, applicableAddons, commercialUnitPrice, signupRentalType, withoutDependents, withoutMissingRequirements, withRequiredAddons, type CommercialSelection, type CommercialAddon } from '../commercial-model';
import type { BillingPlan } from '@/types';
const plan: BillingPlan = { tier: 'Agency', displayName: 'Agency', priceMonthly: 12, currency: 'EUR', unitAllowance: -1, features: [], purchasable: true };
const addons = [{ code: 'channels', context: 'short-rent' as const, priceMonthly: 3, currency: 'EUR', purchasable: true }];
const agency: CommercialSelection = { profile: 'agency', planTier: 'Agency', rooms: 3, addons: ['channels'] };
describe('commercial onboarding pricing', () => {
  it.each([[0, 100], [9, 100], [10, 110], [49, 539], [50, 495], [149, 1475.1], [150, 1320], [399, 3511.2], [400, null]])('quotes the monthly base for %s active units', (units, total) => {
    const tariff = { purchasable: true, minimum: 100, quoteFrom: 400, bands: [{ upTo: 49, unitPrice: 11 }, { upTo: 149, unitPrice: 9.9 }, { upTo: 399, unitPrice: 8.8 }] };
    const quote = agencyBaseEstimate(tariff, units!);
    if (total === null) expect(quote).toBeNull();
    else expect(quote).toBeCloseTo(total);
  });
  it('quotes one room including its selected add-on independently of the saved room count', () => {
    expect(commercialUnitPrice(plan, addons, agency)).toBe(15);
  });
  it('bills private owners the plan tariff once', () => {
    expect(commercialUnitPrice(plan, addons, { ...agency, profile: 'owner', rooms: 1 })).toBe(15);
  });
  it('does not present an unavailable price as free', () => {
    expect(commercialUnitPrice({ ...plan, priceMonthly: 0 }, addons, agency)).toBeNull();
    expect(commercialUnitPrice(plan, [{ ...addons[0], priceMonthly: null }], agency)).toBeNull();
    expect(commercialUnitPrice(plan, [], agency)).toBeNull();
  });
  it('starts long-rent alone and hides short-rent add-ons', () => {
    expect(signupRentalType({ ...agency, profile: 'long-rent' })).toBe('LongTerm');
    expect(signupRentalType(agency)).toBe('ShortTerm');
    expect(applicableAddons(addons, 'LongTerm')).toEqual([]);
    expect(applicableAddons(addons, 'Both')).toEqual(addons);
  });
});

describe('add-ons of the offer of 2026-12', () => {
  const tariff = { purchasable: true, minimum: 100, minimumUnits: 10, quoteFrom: 400, bands: [{ upTo: 49, unitPrice: 11 }, { upTo: 149, unitPrice: 9.9 }, { upTo: 399, unitPrice: 8.8 }] };
  it.each([[0, 110], [3, 110], [10, 110], [12, 132]])('bills an Agency for at least ten properties (%s active)', (units, total) => {
    expect(agencyBaseEstimate(tariff, units)).toBeCloseTo(total);
  });

  const catalog = [
    { code: 'fiscal', context: 'all' as const, priceMonthly: 5, currency: 'EUR', purchasable: true },
    { code: 'sdi', context: 'all' as const, priceMonthly: 4, currency: 'EUR', purchasable: true, requires: ['fiscal'] },
    { code: 'channels', context: 'short-rent' as const, priceMonthly: 50, pricePerPropertyMonthly: 3, currency: 'EUR', purchasable: true },
  ];
  it('adds the fiscal documents with the SDI sends, and drops the SDI sends with them', () => {
    expect(withRequiredAddons(['sdi'], catalog)).toEqual(['sdi', 'fiscal']);
    expect(withoutDependents(['fiscal', 'sdi', 'channels'], 'fiscal', catalog)).toEqual(['channels']);
    expect(withoutMissingRequirements(['sdi', 'channels'], catalog, 'Pro')).toEqual(['channels']);
    expect(withoutMissingRequirements(['sdi', 'fiscal', 'channels'], catalog, 'Pro')).toEqual(['sdi', 'fiscal', 'channels']);
  });
  it('keeps SDI when fiscal documents are included in the agency plan without a separate purchase', () => {
    const agencyOffers = addonsForTier([
      { ...catalog[0], agencyIncluded: true, agencyPurchasable: true },
      { ...catalog[1], agencyPurchasable: true, agencyPriceMonthly: 4 },
    ], 'Agency');
    expect(withoutMissingRequirements(['sdi'], applicableAddons(agencyOffers, 'LongTerm'), 'Agency')).toEqual(['sdi']);
  });
  it('does not charge a property supplement for a channel manager already included in the purchased plan', () => {
    const owner: CommercialSelection = { profile: 'owner', planTier: 'Pro', rooms: 1, addons: ['channels'] };
    const legacy = addonsForTier([{ ...catalog[2], includedInPlans: ['Pro'] }], 'Pro');
    expect(commercialUnitPrice({ ...plan, tier: 'Pro' }, legacy, owner)).toBe(plan.priceMonthly);
  });
  it('respects the selected catalog for included channels and never unlocks optional modules on Starter', () => {
    const channels = { ...catalog[2], includedInPlans: ['Scale' as const] };
    const quote = (tier: 'Pro' | 'Scale', included = [channels]) =>
      commercialUnitPrice({ ...plan, tier }, addonsForTier(included, tier), { profile: 'owner', planTier: tier, rooms: 1, addons: ['channels'] });
    expect(quote('Scale')).toBe(plan.priceMonthly);
    expect(quote('Pro')).toBe(plan.priceMonthly + 53);
    expect(quote('Scale', [{ ...channels, includedInPlans: [] }])).toBe(plan.priceMonthly + 53);
    const starter: CommercialSelection = { profile: 'owner', planTier: 'Starter', rooms: 1, addons: ['identification'] };
    const identification = { ...catalog[2], code: 'identification' };
    expect(commercialUnitPrice({ ...plan, tier: 'Starter' }, [identification], starter)).toBeNull();
    expect(commercialUnitPrice({ ...plan, tier: 'Starter' }, [], starter)).toBeNull();
  });
  it('prices the channel manager with its fee and one property to start', () => {
    const pro: BillingPlan = { ...plan, tier: 'Pro', priceMonthly: 30 };
    expect(commercialUnitPrice(pro, catalog, { profile: 'owner', planTier: 'Pro', rooms: 1, addons: ['channels'] })).toBe(83);
  });
});

describe('published monthly prices for new customers', () => {
  it('uses the effective minimum and applies volume bands to all units', () => {
    const tariff = { purchasable: true, minimum: 100, minimumUnits: 10, quoteFrom: 400,
      bands: [{ upTo: 49, unitPrice: 11 }, { upTo: 149, unitPrice: 9.9 }, { upTo: 399, unitPrice: 8.8 }] };
    for (const n of [1, 9, 10, 49, 50, 149, 150, 260, 399, 400]) {
      const price = agencyBaseEstimate(tariff, n);
      expect(price === null ? null : Math.round(price * 100) / 100).toBe(baseCost('agency', n));
    }
  });
  it('matches the advertised Pro price with Channel Manager for ten properties', () => {
    const channels: CommercialAddon = { code: 'channels', context: 'short-rent', priceMonthly: 19, pricePerPropertyMonthly: 4, currency: 'EUR', purchasable: true };
    const amount = commercialUnitPrice({ ...plan, tier: 'Pro', priceMonthly: 79 }, [channels],
      { profile: 'owner', planTier: 'Pro', rooms: 1, addons: ['channels'] }, 10);
    expect(amount).toBe(baseCost('pro', 10)! + addonCost('pro', 10, 'channels')!);
  });
});
