import { describe, expect, it } from 'vitest';
import { normalizePartnerCode, partnerQuote } from '../design-partner';

describe('design partner quote', () => {
  it('normalizes codes and rejects malformed ones', () => {
    expect(normalizePartnerCode(' test-partner ')).toBe('TEST-PARTNER');
    for (const value of ['', 'abc', '-ABCD', 'AB CD', 'A'.repeat(33)]) expect(normalizePartnerCode(value)).toBeNull();
  });

  it('applies the agreed 30% to the plan, the modules and the partner packages', () => {
    expect(partnerQuote(42, true, 1, 30)).toEqual({ aiPackage: 24, sdiPackage: 64.5, list: 156.4, discount: 46.92, total: 109.48 });
  });

  it('adds packages only for the modules bought and scales SDI by VAT number', () => {
    expect(partnerQuote(14, false, 0, 30)).toEqual({ aiPackage: 0, sdiPackage: 0, list: 14, discount: 4.2, total: 9.8 });
    expect(partnerQuote(14, false, 2, 30).sdiPackage).toBe(129);
  });
});
