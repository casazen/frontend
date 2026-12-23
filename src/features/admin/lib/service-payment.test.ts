import { describe, expect, it } from 'vitest';
import type { AdminServicePayment, AdminServicePaymentRefund } from '@/api/admin-service-payments.api';
import { failedRefund, paymentSplit, paymentStatusView, refundableCents, stripePaymentUrl } from './service-payment';

const payment = (values: Partial<AdminServicePayment> = {}): AdminServicePayment => ({
  id: 'p1', serviceRequestId: 'r1', supplierOrgId: 's1', supplierName: 'TEST Pulizie', payerOrgId: 'o1', payerName: 'TEST Agenzia', serviceName: 'Pulizia', category: 'cleaning', status: 'Held', paidVia: 'Stripe',
  amountCents: 11000, currency: 'EUR', commissionPercent: 10, commissionCents: 1000, netCents: 10000, refundedCents: 0, commissionRefundedCents: 0,
  requestedAt: '2026-12-14T09:00:00Z', lateAt: null, paidAt: '2026-12-15T09:00:00Z', failureCode: null, stripePaymentIntentId: 'pi_TEST1', stripeChargeId: 'ch_TEST1', connectedAccountId: 'acct_TEST1',
  createdAt: '2026-12-14T09:00:00Z', fundsModel: 'PlatformHeld', capturedAt: '2026-12-15T09:00:00Z', releaseAt: null, releasedAt: null, stripeTransferId: null, transferGroup: null, refundFailed: false,
  transferAttempts: 0, transferFailureCode: null, transferNextAttemptAt: null, cardDisputeId: null, cardDisputeStatus: null, cardDisputeAt: null, ...values,
});
const refund = (values: Partial<AdminServicePaymentRefund> = {}): AdminServicePaymentRefund => ({
  id: 'f1', sequence: 1, amountCents: 4000, status: 'Succeeded', origin: 'Admin', stripeRefundId: 're_TEST1', failureCode: null, reason: null, commissionRefundedCents: 0,
  createdAt: '2026-12-16T09:00:00Z', completedAt: null, ...values,
});

describe('paymentSplit', () => {
  it.each<[string, Partial<AdminServicePayment>, [number, number, number]]>([
    ['held', {}, [0, 0, 11000]],
    ['released', { status: 'Released', stripeTransferId: 'tr_TEST1' }, [0, 10000, 1000]],
    ['released after a part went back', { status: 'Released', stripeTransferId: 'tr_TEST1', refundedCents: 4000 }, [4000, 6000, 1000]],
    ['all but the guarantee went back', { status: 'PartiallyRefunded', refundedCents: 10000 }, [10000, 0, 1000]],
    ['direct charge, half back with its commission', { fundsModel: 'DirectCharge', status: 'PartiallyRefunded', refundedCents: 5500, commissionRefundedCents: 500 }, [5500, 5000, 500]],
  ])('%s: the parts add up to what was paid', (_, values, [refunded, supplier, casazen]) => {
    expect(paymentSplit(payment(values))).toEqual({ paid: 11000, refunded, supplier, casazen });
  });

  it('shows no money while the card is only authorized', () => {
    expect(paymentSplit(payment({ status: 'Authorized', paidAt: null, capturedAt: null }))).toEqual({ paid: 0, refunded: 0, supplier: 0, casazen: 0 });
  });
});

describe('refunds', () => {
  it('never offers the guarantee, what is refunded or what is on its way', () => {
    expect(refundableCents({ payment: payment(), refunds: [refund(), refund({ id: 'f2', sequence: 2, amountCents: 1000, status: 'Pending' }), refund({ id: 'f3', sequence: 3, status: 'Failed' })] })).toBe(5000);
  });

  it('refuses a payment that was transferred, and gives back all of a direct charge', () => {
    expect(refundableCents({ payment: payment({ status: 'Released', stripeTransferId: 'tr_TEST1' }), refunds: [] })).toBe(0);
    expect(refundableCents({ payment: payment({ status: 'Paid', fundsModel: 'DirectCharge' }), refunds: [] })).toBe(11000);
  });

  it('shows a refused refund only while it is the last word', () => {
    const failed = refund({ status: 'Failed' });
    expect(failedRefund([failed])).toBe(failed);
    expect(failedRefund([failed, refund({ id: 'f2', sequence: 2 })])).toBeUndefined();
    expect(paymentStatusView(payment({ status: 'Disputed' }), [failed]).key).toBe('RefundFailed');
  });
});

it('links to Stripe only for a payment on the account of CasaZen', () => {
  expect(stripePaymentUrl(payment())).toMatch(/^https:\/\/dashboard\.stripe\.com\/(test\/)?payments\/pi_TEST1$/);
  expect(stripePaymentUrl(payment({ stripeTestMode: true }))).toBe('https://dashboard.stripe.com/test/payments/pi_TEST1');
  expect(stripePaymentUrl(payment({ stripeTestMode: false }))).toBe('https://dashboard.stripe.com/payments/pi_TEST1');
  expect(stripePaymentUrl(payment({ fundsModel: 'DirectCharge' }))).toBeNull();
  expect(stripePaymentUrl(payment({ stripePaymentIntentId: null }))).toBeNull();
});
