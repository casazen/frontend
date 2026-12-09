import { describe, expect, it } from 'vitest';
import { NEW_PROPERTY_DEFAULTS, pricesStepSchema, pricesUpdatePayload } from '../property-wizard-model';
import { childBandDraftsFromServer, childBandProblem, childRateBands, parseSupplement, type ChildBandDraft } from '../stay-supplements-model';

const band = (fromAge: string, toAge: string, amount: string): ChildBandDraft => ({ fromAge, toAge, amount });

describe('the children and pet supplements of the prices step', () => {
  it('parseSupplement_EmptyIsFree_UpToAThousandWithTwoDecimals', () => {
    expect(parseSupplement('')).toBe(0);
    expect(parseSupplement(' 15 ')).toBe(15);
    expect(parseSupplement('12,50')).toBe(12.5);
    expect(parseSupplement('1000')).toBe(1000);
    expect(parseSupplement('1000,01')).toBeNull();
    expect(parseSupplement('-5')).toBeNull();
    expect(parseSupplement('5,555')).toBeNull();
    expect(parseSupplement('dieci')).toBeNull();
  });

  it('childRateBands_OnlyCompleteRows_InOrderOfAge_EmptyAmountIsFree', () => {
    const bands = childRateBands([band('13', '17', '25'), band('0', '2', ''), band('', '', ''), band('3', '12', '15,5')]);

    expect(bands).toEqual([
      { fromAge: 0, toAge: 2, amountPerNight: 0 },
      { fromAge: 3, toAge: 12, amountPerNight: 15.5 },
      { fromAge: 13, toAge: 17, amountPerNight: 25 },
    ]);
  });

  it('childBandDraftsFromServer_ThenBack_IsTheSameBands', () => {
    const bands = [
      { fromAge: 0, toAge: 2, amountPerNight: 0 },
      { fromAge: 3, toAge: 17, amountPerNight: 20 },
    ];

    const drafts = childBandDraftsFromServer(bands);

    expect(drafts[0]!.amount).toBe('');
    expect(childRateBands(drafts)).toEqual(bands);
  });

  it('childBandProblem_NamesTheFieldToFix', () => {
    expect(childBandProblem([band('', '', '')], 0)).toBeNull();
    expect(childBandProblem([band('', '5', '10')], 0)).toEqual({ field: 'fromAge', message: 'propertyWizard.validation.childBands.age' });
    expect(childBandProblem([band('3', '18', '10')], 0)).toEqual({ field: 'toAge', message: 'propertyWizard.validation.childBands.age' });
    expect(childBandProblem([band('10', '3', '10')], 0)).toEqual({ field: 'toAge', message: 'propertyWizard.validation.childBands.order' });
    expect(childBandProblem([band('3', '12', '1001')], 0)).toEqual({ field: 'amount', message: 'propertyWizard.validation.childBands.amount' });
    expect(childBandProblem([band('0', '5', ''), band('5', '12', '10')], 1)).toEqual({
      field: 'fromAge',
      message: 'propertyWizard.validation.childBands.overlap',
    });
    expect(childBandProblem([band('0', '4', ''), band('5', '12', '10')], 1)).toBeNull();
  });

  it('pricesStepSchema_FourBandsOrAPetFeeAboveAThousand_IsRefused', () => {
    const base = { ...NEW_PROPERTY_DEFAULTS, nightlyRate: '100' };

    expect(pricesStepSchema.safeParse({ ...base, childBands: [band('0', '2', ''), band('3', '12', '15'), band('13', '17', '25')] }).success).toBe(true);
    expect(
      pricesStepSchema.safeParse({ ...base, childBands: [band('0', '2', ''), band('3', '5', '5'), band('6', '12', '15'), band('13', '17', '25')] }).success,
    ).toBe(false);
    expect(pricesStepSchema.safeParse({ ...base, petFee: '1000,50' }).success).toBe(false);
  });

  it('pricesUpdatePayload_SendsTheBandsThePetFeeAndItsUnit', () => {
    const payload = pricesUpdatePayload({
      ...NEW_PROPERTY_DEFAULTS,
      nightlyRate: '100',
      childBands: [band('3', '12', '15')],
      petFee: '30',
      petFeeUnit: 'PerNight',
    });

    expect(payload).toMatchObject({
      childRateBands: [{ fromAge: 3, toAge: 12, amountPerNight: 15 }],
      petFee: 30,
      petFeeUnit: 'PerNight',
    });
  });

  it('pricesUpdatePayload_NoPetFee_ClearsIt', () => {
    expect(pricesUpdatePayload({ ...NEW_PROPERTY_DEFAULTS, nightlyRate: '100' })).toMatchObject({ childRateBands: [], petFee: null });
  });
});
