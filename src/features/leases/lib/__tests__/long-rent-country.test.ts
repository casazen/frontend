import { describe, expect, it } from 'vitest';
import { allowsLongRent } from '../long-rent-country';

describe('allowsLongRent', () => {
  it('allows a property in Italy, and an old one without a country, never a property in Switzerland', () => {
    expect(allowsLongRent({ country: 'IT' })).toBe(true);
    expect(allowsLongRent({})).toBe(true);
    expect(allowsLongRent({ country: null })).toBe(true);
    expect(allowsLongRent({ country: 'CH' })).toBe(false);
  });
});
