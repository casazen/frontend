import { describe, expect, it } from 'vitest';
import { cardSpans, inOrder, levelOf, levelOrder } from '../lib/card-model';
import type { WorkItem } from '../lib/work-model';

const TODAY = '2026-12-18';
const item = (id: string, row: Partial<WorkItem['row']>, checkIn?: string): WorkItem => ({
  row: { id, title: id, to: '/', ...row }, group: 'today', index: 0, propertyId: null, bookingId: null,
  ...(checkIn ? { stay: { bookingId: id, propertyId: 'p', checkIn, checkOut: '2026-12-22' } } : {}),
});

describe('the order of the Cruscotto', () => {
  it('puts first what can leave a guest of today at the door, whichever work it is', () => {
    expect(levelOf(item('a', { stayTask: 'cleaning' }, TODAY), TODAY)).toBe('arrivals');
    expect(levelOf(item('b', { stayTask: 'cleaning' }, '2026-12-20'), TODAY)).toBe('homes');
    expect(levelOf(item('c', { stayTask: 'payment', arrivalBlocked: true }, '2026-12-20'), TODAY)).toBe('arrivals');
    expect(levelOf(item('d', { stayTask: 'alloggiati' }, TODAY), TODAY)).toBe('law');
  });

  it('follows the order of the person and keeps the deadline inside a group', () => {
    const items = [item('money', { taskType: 'CollectBalance' }), item('answer', { taskType: 'RespondToRequest' }), item('istat', { activityType: 'IstatDeadline' }), item('money2', { taskType: 'CollectBalance' })];
    const ids = (chosen?: string[]) => inOrder(items, levelOrder(chosen), TODAY).map(({ row }) => row.id);
    expect(ids()).toEqual(['istat', 'answer', 'money', 'money2']);
    expect(ids(['arrivals', 'law', 'money'])).toEqual(['istat', 'money', 'money2', 'answer']);
  });

  it('never lets a saved order move the first two groups or lose one', () => {
    expect(levelOrder(['money', 'law', 'gone', 'arrivals'])).toEqual(['arrivals', 'law', 'money', 'answers', 'homes', 'rest']);
  });

  it('fills every row of the grid', () => {
    for (let count = 1; count <= 40; count += 1) {
      const spans = cardSpans(count);
      expect(spans).toHaveLength(count);
      let row = 0;
      for (const span of spans) {
        row += span;
        expect(row).toBeLessThanOrEqual(12);
        if (row === 12) row = 0;
      }
      expect(row, `${count} cards`).toBe(0);
    }
  });
});
