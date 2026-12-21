import { describe, expect, it } from 'vitest';
import type { BillingPlan } from '@/types';
import { monthlyBaseDifference, propertyAllowance } from '../billing/account-billing-model';

const plan: BillingPlan = {
  tier: 'Agency', displayName: 'Agency', currency: 'EUR', features: [], priceMonthly: 40,
  unitAllowance: 4, purchasable: true, billingUnit: 'plan',
};

describe('monthly base fee comparison', () => {
  it('compares fixed fees at the same usage, including cents and unlimited plans', () => {
    expect(monthlyBaseDifference(plan, { ...plan, priceMonthly: 32.3, unitAllowance: -1 }, 4)).toBe(-7.7);
    expect(monthlyBaseDifference(plan, { ...plan, priceMonthly: 45.5 }, 2)).toBe(5.5);
  });

  it.each<Partial<BillingPlan>>([
    { currency: 'USD' }, { pricesIncludeVat: true }, { purchasable: false },
    { unitAllowance: 2 }, { billingUnit: 'room' }, { priceMonthly: 0 },
  ])('skips an incompatible offer %o', changes => {
    expect(monthlyBaseDifference(plan, { ...plan, ...changes }, 3)).toBeNull();
  });

  it('does not invent missing usage or a baseline', () => {
    expect(monthlyBaseDifference(plan, plan, undefined)).toBeNull();
    expect(monthlyBaseDifference(undefined, plan, 4)).toBeNull();
  });
});

describe('property allowance shown with a plan', () => {
  it('never shows a cap for Host Base or Agency Base (price list 3.8)', () => {
    expect(propertyAllowance({ ...plan, tier: 'Starter', unitAllowance: 3 })).toBeNull();
    expect(propertyAllowance({ ...plan, tier: 'Agency', unitAllowance: 4 })).toBeNull();
  });

  it('shows unlimited plans and the cap of the earlier plans', () => {
    expect(propertyAllowance({ ...plan, unitAllowance: -1 })).toEqual({ kind: 'unlimited' });
    expect(propertyAllowance({ ...plan, tier: 'Pro', unitAllowance: 50 })).toEqual({ kind: 'upTo', count: 50 });
  });
});
