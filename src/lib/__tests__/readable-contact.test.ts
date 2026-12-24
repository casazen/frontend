import { describe, expect, it } from 'vitest';
import { countryName } from '../country-name';
import { formatPhone } from '../phone-format';

describe('formatPhone', () => {
  it.each([
    ['+46700000000', '+46 70 000 00 00'], ['+39 333 1234567', '+39 333 123 4567'], ['+12025550123', '+1 202 555 0123'], ['333 1234567', '333 1234567'], ['interno 4', 'interno 4'],
  ])('writes %s as %s', (phone, expected) => {
    expect(formatPhone(phone)).toBe(expected);
  });
});

describe('countryName', () => {
  it.each([['SE', 'Svezia'], ['SVEZIA', 'Svezia'], ['STATI UNITI', 'Stati Uniti'], ['Francia', 'Francia']])('names %s as %s', (value, expected) => {
    expect(countryName(value, 'it')).toBe(expected);
  });
});
