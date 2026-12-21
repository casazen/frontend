import { describe, expect, it } from 'vitest';
import type { MarketplaceFunctionBulkRequest } from '@/types';
import { costTextOf, licensedWizardId, requestOutcome } from '../licensed-request-model';

const CASA = { id: 'prop-1', name: 'Casa Rosa' };

function result(overrides: Partial<MarketplaceFunctionBulkRequest> = {}): MarketplaceFunctionBulkRequest {
  return { code: 'chat', name: 'Chat con gli ospiti', requested: [], alreadyActive: [], notLinked: [], notDone: [], ...overrides };
}

describe('the wizard of a function of the license', () => {
  it('licensedWizardId_TwoModules_KeepTheirDraftsApart', () => {
    expect(licensedWizardId('chat')).not.toBe(licensedWizardId('invoice'));
  });

  it('requestOutcome_SomethingWasRequested_IsRequestedEvenIfSomeOthersWereOnAlready', () => {
    expect(requestOutcome(result({ requested: [CASA], alreadyActive: [{ id: 'prop-2', name: 'Casa Azzurra' }] }))).toBe('requested');
  });

  it('requestOutcome_OnlyPropertiesThatHaveItOn_IsAlreadyActive', () => {
    expect(requestOutcome(result({ alreadyActive: [CASA] }))).toBe('alreadyActive');
  });

  it('requestOutcome_NothingAskedAndNoAnswer_IsNothingToAsk', () => {
    expect(requestOutcome(result({ notLinked: [CASA] }))).toBe('nothingToAsk');
    expect(requestOutcome(undefined)).toBe('nothingToAsk');
  });
});

describe('the cost', () => {
  it('costTextOf_NoCostSent_IsNotSpecifiedAndAPriceIsNeverMadeUp', () => {
    expect(costTextOf(undefined)).toBeNull();
    expect(costTextOf({ text: '  ' })).toBeNull();
    expect(costTextOf({ text: ' 9 euro al mese ' })).toBe('9 euro al mese');
  });
});
