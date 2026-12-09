import { describe, expect, it } from 'vitest';
import { currenciesOf, offersCurrencyChoice, shownCurrency } from '../currency-scope';

describe('currency scope', () => {
  it('offers a choice only when the homes have more than one currency', () => {
    expect(offersCurrencyChoice(undefined)).toBe(false);
    expect(offersCurrencyChoice([])).toBe(false);
    expect(offersCurrencyChoice(['CHF'])).toBe(false);
    expect(offersCurrencyChoice(['CHF', 'EUR'])).toBe(true);
  });

  it('shows the asked currency while the scope has it, otherwise the one the server answered with', () => {
    expect(shownCurrency('EUR', ['CHF', 'EUR'], 'CHF')).toBe('EUR');
    expect(shownCurrency('CHF', ['EUR'], 'EUR')).toBe('EUR');
    expect(shownCurrency('', ['CHF', 'EUR'], 'CHF')).toBe('CHF');
    expect(shownCurrency(null, undefined, 'EUR')).toBe('EUR');
  });

  it('prefers the currency of most homes, the euro on a tie, like the server', () => {
    expect(currenciesOf([{ currency: 'CHF' }, { currency: 'CHF' }, { currency: 'EUR' }])).toEqual({ currencies: ['CHF', 'EUR'], preferred: 'CHF' });
    expect(currenciesOf([{ currency: 'CHF' }, { currency: 'EUR' }])).toEqual({ currencies: ['CHF', 'EUR'], preferred: 'EUR' });
    expect(currenciesOf([{ currency: 'CHF' }])).toEqual({ currencies: ['CHF'], preferred: 'CHF' });
    expect(currenciesOf([])).toEqual({ currencies: [], preferred: 'EUR' });
  });
});
