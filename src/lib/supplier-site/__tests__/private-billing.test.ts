import { describe, expect, it } from 'vitest';
import { billingErrors, billingValid, normalizeBilling } from '../private-billing';

describe('private invoice details', () => {
  const valid = { fiscalCode: 'rssmra85t10a562s', address: 'Via Lago 1', city: 'Como', postalCode: '22100', province: 'co', countryCode: 'IT' };

  it('requires invoice details and checks Italian tax codes, provinces and postal codes', () => {
    expect(billingValid()).toBe(false);
    expect(billingValid(valid)).toBe(true);
    expect(billingErrors({ ...valid, fiscalCode: 'RSSMRA85T10A562X', province: '', postalCode: '10' }))
      .toEqual({ fiscalCode: true, province: true, postalCode: true });
  });

  it('accepts a foreign billing address separately from the service address', () => {
    const foreign = { fiscalCode: 'ab12345', countryCode: 'GB', city: 'London', address: '12 Pump Lane', postalCode: 'sw1a 2aa' };
    expect(billingValid(foreign)).toBe(true);
    expect(normalizeBilling(foreign)).toMatchObject({ fiscalCode: 'AB12345', postalCode: 'SW1A 2AA' });
    expect(billingValid({ ...foreign, countryCode: 'ZZ' })).toBe(false);
  });
});
