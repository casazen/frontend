import { beforeEach, describe, expect, it } from 'vitest';
import i18n from '@/i18n/config';
import { isWithoutProperty, noPropertyLabel, requestPlaceName, supplierPlaceLabel } from '../place';

const t = (key: string) => i18n.t(key);

describe('the place of a request', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
  });

  it('requestPlaceName_WithAProperty_IsItsName', () => {
    expect(isWithoutProperty({ propertyId: 'p-1' })).toBe(false);
    expect(requestPlaceName({ propertyId: 'p-1', propertyName: ' Casa Mare ', location: 'ignored' }, t)).toBe('Casa Mare');
    expect(requestPlaceName({ propertyId: 'p-1', propertyName: null }, t)).toBeNull();
  });

  it('requestPlaceName_WithoutAProperty_SaysSoWithTheLocationWhenThereIsOne', () => {
    expect(isWithoutProperty({ propertyId: null })).toBe(true);
    expect(requestPlaceName({ propertyId: null, location: ' Darsena, pontile B ' }, t)).toBe('Senza immobile · Darsena, pontile B');
    expect(noPropertyLabel({ location: '  ' }, t)).toBe('Senza immobile');
  });

  it('supplierPlaceLabel_IsTheComune_ElseTheLocation_ElseNoProperty', async () => {
    expect(supplierPlaceLabel({ city: 'Rimini', postalCode: '47921', location: 'x' }, t)).toBe('Rimini (47921)');
    expect(supplierPlaceLabel({ city: 'Rimini' }, t)).toBe('Rimini');
    expect(supplierPlaceLabel({ city: '', location: 'Darsena' }, t)).toBe('Darsena');
    expect(supplierPlaceLabel({ city: '', location: null }, t)).toBe('Senza immobile');

    await i18n.changeLanguage('en');
    expect(supplierPlaceLabel({ city: '' }, t)).toBe(i18n.t('serviceRequest.place.none'));
  });
});
