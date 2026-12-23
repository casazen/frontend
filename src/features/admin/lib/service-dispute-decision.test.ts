import { describe, expect, it } from 'vitest';
import { decisionSplit, draftBody } from './service-dispute-decision';

const guaranteed = { amountCents: 17600, netCents: 16000, commissionCents: 1600, refundedCents: 0, refundableCents: 16000 };

describe('decisionSplit', () => {
  it.each([
    [6000, { paid: 17600, refunded: 6000, supplier: 10000, casazen: 1600 }],
    [16000, { paid: 17600, refunded: 16000, supplier: 0, casazen: 1600 }],
    [0, { paid: 17600, refunded: 0, supplier: 16000, casazen: 1600 }],
  ])('takes a refund of %i out of the supplier price and leaves the guarantee to CasaZen', (refund, split) => {
    expect(decisionSplit(guaranteed, refund)).toEqual(split);
  });

  it('counts what was already refunded', () => {
    expect(decisionSplit({ ...guaranteed, refundedCents: 4000, refundableCents: 12000 }, 2000)).toEqual({ paid: 17600, refunded: 6000, supplier: 10000, casazen: 1600 });
  });

  it('gives the commission back in proportion when the whole payment can be refunded', () => {
    const old = { ...guaranteed, amountCents: 11000, netCents: 10000, commissionCents: 1000, refundableCents: 11000 };
    expect(decisionSplit(old, 5500)).toEqual({ paid: 11000, refunded: 5500, supplier: 5000, casazen: 500 });
    expect(decisionSplit(old, 11000)).toEqual({ paid: 11000, refunded: 11000, supplier: 0, casazen: 0 });
  });
});

describe('draftBody', () => {
  const draft = { choice: 'partial' as const, amount: '60', note: '  Foto chiare. ' };
  it('sends cents and a trimmed note, and nothing the server would refuse', () => {
    expect(draftBody(draft, 16000)).toEqual({ outcome: 'for_customer', refundCents: 6000, note: 'Foto chiare.' });
    expect(draftBody({ ...draft, amount: '161' }, 16000)).toBeNull();
    expect(draftBody({ ...draft, amount: '' }, 16000)).toBeNull();
    expect(draftBody({ choice: 'none', amount: '60', note: '' }, 16000)).toEqual({ outcome: 'for_supplier', refundCents: null, note: null });
  });
});
