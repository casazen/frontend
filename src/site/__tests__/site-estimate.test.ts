import { describe, expect, it } from 'vitest';
import { access, ADDONS, addonCost, baseCost, estimate } from '../site-estimate';
import { SITE_PLANS } from '../site-pricing';

describe('Apartment count and new CasaZen contracts', () => {
  it.each([[1, 110], [9, 110], [10, 110], [49, 539], [50, 495], [149, 1475.1], [150, 1320], [399, 3511.2], [400, null]])(
    'bills the whole Agency portfolio of %i at the correct volume rate', (n, expected) => {
      expect(baseCost('agency', n!)).toBe(expected);
      expect(estimate(n!)?.agency).toBe(expected);
    },
  );

  it.each([0, -1, 1.5, NaN, Infinity, 100001])('never quotes invalid apartment counts (%i)', n => {
    expect(estimate(n)).toBeNull();
    expect(baseCost('scale', n)).toBeNull();
  });

  it.each([[1, 'starter', 29], [3, 'starter', 29], [4, 'pro', 79], [50, 'pro', 79], [51, 'scale', 199], [400, 'scale', 199]] as const)(
    'chooses the lowest compatible base price for %i own apartments', (units, id, monthly) => {
      expect(estimate(units)?.plan).toMatchObject({ id, monthly });
    },
  );

  it('scales the workload as well as the quote and never adds paid extras automatically', () => {
    expect(estimate(260)).toMatchObject({ plan: { id: 'scale', monthly: 199 }, agency: 2288, stays: 1560, hours: 390, value: 9360, savings: 9161 });
    expect(estimate(5)).toMatchObject({ stays: 30, hours: 7.5, value: 180, savings: 101 });
  });

  it('includes identification on every plan and only uses the 10-apartment minimum for Agency base', () => {
    for (const plan of SITE_PLANS) {
      expect(access(plan.id, 'identification')).toBe('included');
      expect(addonCost(plan.id, 1, 'identification')).toBe(0);
    }
    expect(addonCost('agency', 3, 'ai')).toBe(9.9);
    expect(addonCost('agency', 400, 'crm')).toBeNull();
  });

  it('shows optional modules separately and prices channels only on Pro', () => {
    expect(ADDONS.filter(i => access('starter', i) === 'extra')).toEqual(['fiscal', 'sdi']);
    expect(addonCost('starter', 1, 'channels')).toBeNull();
    expect(addonCost('pro', 8, 'channels')).toBe(51);
    expect(addonCost('scale', 260, 'channels')).toBe(0);
    expect(addonCost('agency', 260, 'channels')).toBe(0);
    expect(addonCost('scale', 260, 'ai')).toBe(0);
    expect(addonCost('pro', 8, 'ai')).toBe(29);
    expect(addonCost('starter', 2, 'sdi')).toBe(12);
  });
});
