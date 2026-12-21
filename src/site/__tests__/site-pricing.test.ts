import { describe, expect, it } from 'vitest';
import { formatEuro, LOWEST_MONTHLY_PRICE, SITE_PLANS } from '../site-pricing';

describe('site pricing', () => {
  it.each([
    [29, 'it', '€\u00a029'],
    [9.9, 'it', '€\u00a09,90'],
    [8.8, 'en', '€8.80'],
    [199, 'en', '€199'],
  ])('formatEuro_%s_%s_is_%s', (amount, language, expected) => {
    expect(formatEuro(amount, language)).toBe(expected);
  });

  it('uses the two public starting prices', () => {
    expect(SITE_PLANS).toEqual([{ id: 'agency', monthly: 14 }, { id: 'host', monthly: 12 }]);
    expect(LOWEST_MONTHLY_PRICE).toBe(12);
  });
});
