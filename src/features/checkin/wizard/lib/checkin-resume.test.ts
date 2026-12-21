import { describe, expect, it } from 'vitest';
import type { CheckInWizardState, StayTouristTax } from '@/types/checkin-wizard.types';
import { initialStepOf, settledTaxLabel } from './checkin-wizard-model';

function resume(status: string, balance = 0, refundDue = 0, overrides: Partial<StayTouristTax> = {}) {
  const tax = {
    total: 12, status: 'Calculated', collector: 'Host', collectorNeeded: false, stale: false,
    collection: { status, toCollect: balance, refundDue, reason: 'NothingDue' },
    ...overrides,
  } as unknown as StayTouristTax;
  return initialStepOf({ suggestedStep: 'tax', issues: [], tax, booking: { source: 'Expedia' } } as unknown as CheckInWizardState, true);
}

describe('resuming a stay', () => {
  it.each(['PaidAtProperty', 'PaidOnline', 'IncludedInBookingPayment', 'CollectedByChannel', 'NotDue'])(
    'skips a settled tax (%s)', (status) => expect(resume(status)).toBe('send'),
  );

  it('keeps the tax step for an OTA balance, unknown collector, refund or outdated quote', () => {
    expect(resume('ToCollect', 12)).toBe('tax');
    expect(resume('PaidOnline', 4)).toBe('tax');
    expect(resume('PaidOnline', 0, 3)).toBe('tax');
    expect(resume('NotDue', 0, 0, { collectorNeeded: true })).toBe('tax');
    expect(resume('PaidAtProperty', 0, 0, { stale: true })).toBe('tax');
    expect(settledTaxLabel(null)).toBeNull();
  });

  it('keeps a document correction when an issue blocks submission', () => {
    expect(initialStepOf({
      suggestedStep: 'documents', alloggiati: { dataComplete: true }, issues: [{ blocking: true }],
    } as CheckInWizardState, true)).toBe('documents');
  });
});
