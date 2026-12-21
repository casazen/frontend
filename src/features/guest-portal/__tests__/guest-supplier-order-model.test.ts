import { describe, expect, it } from 'vitest';
import { orderOwner, orderedServices, type GuestSupplierOrder } from '../guest-supplier-order-model';

function order(state: string): GuestSupplierOrder {
  return {
    id: state, state, requestedFor: '2026-12-18T10:00:00Z', completedAt: null, serviceName: 'Transfer', supplierName: 'Test',
    supplierPriceCents: 2000, commissionCents: 0, totalCents: 2000, refundCents: 0, hostOrigin: false,
    requestNote: null, complaint: null, supplierReply: null, decision: null,
  };
}

describe('guest service orders', () => {
  it('prioritises the next decision for each participant without changing the source', () => {
    const orders = ['Released', 'Accepted', 'Quoted', 'PendingQuote'].map(order);
    expect(orderedServices(orders, 'supplier')[0].state).toBe('PendingQuote');
    expect(orderedServices(orders, 'guest')[0].state).toBe('Quoted');
    expect(orders[0].state).toBe('Released');
  });

  it('distinguishes supplier replies from host and platform reviews', () => {
    const disputed = order('Disputed');
    expect(orderOwner(disputed)).toBe('supplierReply');
    expect(orderOwner({ ...disputed, supplierReply: 'ok' })).toBe('platformReview');
    expect(orderOwner({ ...disputed, supplierReply: 'ok', hostOrigin: true })).toBe('hostReview');
    expect(orderOwner({ ...disputed, decision: 'ok' })).toBeNull();
    expect(orderOwner(order('unknown'))).toBeNull();
  });
});
