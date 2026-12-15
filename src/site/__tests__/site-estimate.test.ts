import { describe, expect, it } from 'vitest';
import { baseCost, estimate, quote } from '../site-estimate';

describe('Commercial list 3.6', () => {
  it.each([1, 2, 3, 4, 10, 25, 49, 50, 51, 149, 150, 260, 399, 400, 100000])('has no legacy bands at %i units', n => {
    expect(baseCost('agency', n)).toBe(n * 14);
    expect(baseCost('host', n)).toBe(12 + (n - 1) * 4);
    expect(estimate(n)?.value).toBe(n * 36);
  });
  it.each([-1, 0, 1.2, 100001, NaN, Infinity])('rejects invalid quantity %s', n => {
    expect(quote('host', n)).toBeNull();
    expect(estimate(n)).toBeNull();
  });
  it('bills AI per organisation and SDI per VAT number', () => {
    expect(quote('host', 1)).toEqual({ base: 12, ai: 9, sdi: 16.9, total: 37.9 });
    expect(quote('agency', 10, true, 2)?.total).toBe(182.8);
    expect(quote('agency', 25, false, 0)?.total).toBe(350);
    expect(quote('agency', 25, true, 1, 2, 1)?.total).toBe(394.8);
    expect(quote('agency', 260, true, 1, 8, 5)?.total).toBe(3754.4);
    expect(quote('agency', 260, true, 1, -1)).toBeNull();
  });
});
