import { beforeAll, describe, expect, it } from 'vitest';
import i18n from '@/i18n/config';
import { formatCurrency } from '@/lib/utils';
import type { DirectBookingQuote } from '@/types';
import { quoteTouristTaxLabel, quoteTouristTaxText } from './quote-tourist-tax';

type Tax = DirectBookingQuote['touristTax'];

const t = i18n.t.bind(i18n);
const francs = (value: number) => formatCurrency(value, 'CHF');

function tax(overrides: Partial<Tax> = {}): Tax {
  return { status: 'Calculated', amount: 12, taxableNights: 3, ageRulesApply: false, categories: [], ...overrides };
}

function notQuoted(switzerland: Tax['switzerland']): Tax {
  return tax({ status: 'RateUnavailable', amount: null, taxableNights: 0, switzerland });
}

beforeAll(async () => {
  await i18n.changeLanguage('it');
});

describe('the tourist tax of a host quote', () => {
  it('quoteTouristTax_SwissCalculated_NamesTheCantonAndShowsFrancs', () => {
    const swiss = tax({ switzerland: { canton: 'TI', gap: 'None' } });

    expect(quoteTouristTaxLabel(swiss, t)).toBe('Tassa di soggiorno (cantone TI)');
    expect(quoteTouristTaxText(swiss, t, francs)).toContain('CHF');
  });

  it('quoteTouristTax_SwissNotQuoted_GivesTheCantonalReasonAndNeverTheComune', () => {
    const reasons = [
      quoteTouristTaxText(notQuoted({ canton: null, gap: 'MunicipalityUnknown' }), t, francs),
      quoteTouristTaxText(notQuoted({ canton: 'GR', gap: 'CantonRateUnknown' }), t, francs),
      quoteTouristTaxText(notQuoted({ canton: 'TI', gap: 'TicinoLongStay' }), t, francs),
    ];

    expect(reasons).toEqual([
      i18n.t('booking.form.price.swissMunicipalityUnknown'),
      i18n.t('booking.form.price.swissNoRule', { canton: 'GR' }),
      i18n.t('booking.form.price.swissLongStay'),
    ]);
    expect(reasons.join(' ')).not.toContain(i18n.t('booking.form.price.taxNotCalculated'));
    expect(quoteTouristTaxLabel(notQuoted({ canton: null, gap: 'MunicipalityUnknown' }), t)).toBe(i18n.t('booking.form.price.touristTax'));
  });

  it('quoteTouristTax_Italian_KeepsTheComuneWording', () => {
    expect(quoteTouristTaxLabel(tax(), t)).toBe(i18n.t('booking.form.price.touristTax'));
    expect(quoteTouristTaxText(tax({ status: 'RateUnavailable', amount: null }), t, francs)).toBe(i18n.t('booking.form.price.taxNotCalculated'));
    expect(quoteTouristTaxText(tax({ status: 'ChildAgesRequired', amount: null }), t, francs)).toBe(i18n.t('booking.form.price.taxNeedsAges'));
  });
});
