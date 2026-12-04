import { describe, expect, it } from 'vitest';
import { countryLabel } from '../crm-labels';

describe('countryLabel: the name of the country of a guest, in the words of the language', () => {
  it.each([
    ['IT', 'it', 'Italia'],
    ['de', 'it', 'Germania'],
    ['FR', 'en', 'France'],
  ])('%s in %s is "%s"', (code, language, name) => {
    expect(countryLabel(code, language)).toBe(name);
  });

  it('keeps what is not a country code as it was written', () => {
    expect(countryLabel('Svizzera', 'it')).toBe('Svizzera');
  });
});
