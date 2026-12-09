import { describe, expect, it } from 'vitest';
import { AGENCY_BANDS, formatEuro, LOWEST_MONTHLY_PRICE, SITE_PLANS } from '../site-pricing';

describe('site pricing', () => {
  it.each([
    [29, 'it', '€\u00a029'],
    [9.9, 'it', '€\u00a09,90'],
    [8.8, 'en', '€8.80'],
    [199, 'en', '€199'],
  ])('formatEuro_%s_%s_is_%s', (amount, language, expected) => {
    expect(formatEuro(amount, language)).toBe(expected);
  });

  it('plans_areThePublishedOnesWithAgencyPricedPerHomeInFallingBands', () => {
    expect(SITE_PLANS.map((plan) => [plan.id, plan.monthly])).toEqual([
      ['starter', 29],
      ['pro', 79],
      ['scale', 199],
      ['agency', 11],
    ]);
    expect(AGENCY_BANDS.map((band) => band.monthly)).toEqual([11, 9.9, 8.8]);
    expect(SITE_PLANS.find((plan) => plan.id === 'agency')?.monthly).toBe(AGENCY_BANDS[0].monthly);
    expect(SITE_PLANS.filter((plan) => plan.featured).map((plan) => plan.id)).toEqual(['pro']);
    expect(SITE_PLANS.filter((plan) => plan.aiIncluded).map((plan) => plan.id)).toEqual(['scale']);
    expect(LOWEST_MONTHLY_PRICE).toBe(29);
  });
});
