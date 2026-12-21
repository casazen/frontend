import { beforeAll, describe, expect, it } from 'vitest';
import i18n from '@/i18n/config';
import { formatGuidedContractPrice } from '../guided-contract-price';

const t = i18n.t.bind(i18n);
const euro = (language: string, amount: number) => new Intl.NumberFormat(language, { style: 'currency', currency: 'EUR' }).format(amount);

describe('formatGuidedContractPrice', () => {
  beforeAll(async () => {
    await i18n.changeLanguage('it');
  });

  it.each([[null], [undefined]])('FormatGuidedContractPrice_NoPrice_%s_ReturnsNull', (offerPrice) => {
    expect(formatGuidedContractPrice(offerPrice, 'it', t)).toBeNull();
  });

  it('FormatGuidedContractPrice_Inclusive_SaysVatIncluded', () => {
    const written = formatGuidedContractPrice({ amountCents: 11900, currency: 'eur', taxBehavior: 'inclusive' }, 'it', t);

    expect(written).toBe(`${euro('it', 119)} IVA inclusa`);
  });

  it('FormatGuidedContractPrice_Exclusive_SaysVatExcluded', () => {
    const written = formatGuidedContractPrice({ amountCents: 9754, currency: 'EUR', taxBehavior: 'exclusive' }, 'it', t);

    expect(written).toBe(`${euro('it', 97.54)} IVA esclusa`);
  });

  it.each([['unspecified'], [null]])('FormatGuidedContractPrice_TaxBehavior_%s_SaysNothingAboutVat', (taxBehavior) => {
    const written = formatGuidedContractPrice({ amountCents: 11900, currency: 'EUR', taxBehavior }, 'it', t);

    expect(written).toBe(euro('it', 119));
  });

  it('FormatGuidedContractPrice_English_FollowsTheLanguage', async () => {
    await i18n.changeLanguage('en');
    const written = formatGuidedContractPrice({ amountCents: 11900, currency: 'EUR', taxBehavior: 'inclusive' }, 'en', t);
    await i18n.changeLanguage('it');

    expect(written).toBe(`${euro('en', 119)} VAT included`);
  });
});
