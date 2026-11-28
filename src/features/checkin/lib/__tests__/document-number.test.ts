import { describe, expect, it } from 'vitest';
import { ITALY_STATE_CODE, isPlausibleDocumentNumber } from '../document-number';

const FRANCE = '100000217';

describe('isPlausibleDocumentNumber', () => {
  it.each([
    ['CA12345AB', 'IdentityCard'],
    ['AU1234567', 'IdentityCard'],
    ['YA1234567', 'Passport'],
  ])('ItalianDocument_%s_%s_IsPlausible', (number, kind) => {
    expect(isPlausibleDocumentNumber(number, kind, ITALY_STATE_CODE)).toBe(true);
  });

  it.each([
    ['CA12345ABPINO', 'IdentityCard'],
    ['AB123CD', 'IdentityCard'],
    ['CA12345AB', 'Passport'],
  ])('ItalianDocumentWrongForItsKind_%s_%s_IsRefused', (number, kind) => {
    expect(isPlausibleDocumentNumber(number, kind, ITALY_STATE_CODE)).toBe(false);
  });

  it('ForeignDocument_OnlyTheCommonShapeCounts', () => {
    expect(isPlausibleDocumentNumber('X9Y8Z7W6V5', 'Passport', FRANCE)).toBe(true);
    expect(isPlausibleDocumentNumber('ABCDEF', 'Passport', FRANCE)).toBe(false);
  });

  it('UnknownCitizenship_UsesTheCommonShape', () => {
    expect(isPlausibleDocumentNumber('AB123CD1', 'IdentityCard', null)).toBe(true);
  });
});
