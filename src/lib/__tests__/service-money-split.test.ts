import { describe, expect, it } from 'vitest';
import type { TFunction } from 'i18next';
import { paymentOutcomeOf } from '@/features/service-requests/payment-outcome';
import { heldMoneyParts } from '../service-money-split';

const t = ((key: string) => key) as unknown as TFunction;
const base = { amountCents: 17600, guaranteeCents: 1600, refundedCents: 0 };
const cents = (payment: Parameters<typeof heldMoneyParts>[0]) => Object.fromEntries((heldMoneyParts(payment, 'host', t) ?? []).map((part) => [part.tone, part.cents]));

describe('heldMoneyParts', () => {
  it.each([
    ['blocked on the card', { ...base, status: 'Authorized' }, { blocked: 17600 }],
    ['held until the window ends', { ...base, status: 'Held' }, { held: 17600 }],
    ['completed correctly', { ...base, status: 'Released' }, { supplier: 16000, guarantee: 1600 }],
    ['partial refund', { ...base, status: 'Released', refundedCents: 6000 }, { refunded: 6000, supplier: 10000, guarantee: 1600 }],
    ['full refund: CasaZen keeps the guarantee', { ...base, status: 'PartiallyRefunded', refundedCents: 16000 }, { refunded: 16000, supplier: 0, guarantee: 1600 }],
    ['an old refund that gave back the guarantee too', { ...base, status: 'Refunded', refundedCents: 17600 }, { refunded: 17600, supplier: 0, guarantee: 0 }],
  ])('%s: every cent is somewhere', (_, payment, expected) => {
    const parts = cents(payment);
    expect(parts).toEqual(expected);
    expect(Object.values(parts).reduce((sum, value) => sum + value, 0)).toBe(base.amountCents);
  });

  it('has nothing to say before the card is reached', () => {
    expect(heldMoneyParts({ ...base, status: 'Requested' }, 'host', t)).toBeNull();
  });
});

describe('paymentOutcomeOf', () => {
  const request = { status: 'Completato' as const, paymentAmountCents: 17600, paymentGuaranteeCents: 1600 };
  it.each([
    [{ ...request, status: 'Pagato' as const, paymentStatus: 'Released', paymentRefundedCents: 0 }, 'paid'],
    [{ ...request, status: 'Pagato' as const, paymentStatus: 'Released', paymentRefundedCents: 6000 }, 'partlyRefunded'],
    [{ ...request, paymentStatus: 'PartiallyRefunded', paymentRefundedCents: 16000 }, 'refunded'],
    [{ ...request, paymentStatus: 'Held', paymentRefundedCents: 0 }, null],
    [{ ...request, paymentStatus: null }, null],
  ])('reads the end of the money, not the state of the job', (value, expected) => {
    expect(paymentOutcomeOf(value)).toBe(expected);
  });
});
