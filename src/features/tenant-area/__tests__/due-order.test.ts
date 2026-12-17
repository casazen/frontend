import { describe, expect, it } from 'vitest';
import type { TenantDue } from '@/types';
import { awaitingPaymentCheck, dueOrder } from '../lib/due-order';

const due = (id: string, extra: Partial<TenantDue> = {}): TenantDue => ({
  id, status: 'Scheduled', isOverdue: false, dueDate: '2027-01-05',
  periodStart: '2027-01-01', periodEnd: '2027-01-31',
  amount: 850, currency: 'EUR', amountPaid: 350, residual: 500,
  bank: null, components: null, declaration: null, ...extra,
});

describe('tenant payment priority', () => {
  it('orders outstanding amounts by urgency, before transfers in review and settled installments', () => {
    const rows = [
      due('paid', { amountPaid: 850, residual: 0 }),
      due('review', { status: 'Processing', isOverdue: true }),
      due('upcoming'),
      due('later', { dueDate: '2026-12-05', isOverdue: true }),
      due('first', { dueDate: '2026-11-05', isOverdue: true }),
    ];
    expect(rows.sort(dueOrder).map(row => row.id)).toEqual(['first', 'later', 'upcoming', 'review', 'paid']);
  });

  it('invites the tenant to inspect a submitted declaration before any further payment', () => {
    const transfer = { id: 'bank', amount: 500, transferDate: '2027-01-03', submittedAt: '2027-01-03T08:30:00Z', bankReference: null };
    expect(awaitingPaymentCheck(due('declared', { declaration: { ...transfer, status: 'Submitted' } }))).toBe(true);
    expect(awaitingPaymentCheck(due('retry', { declaration: { ...transfer, status: 'Rejected' } }))).toBe(false);
  });
});
