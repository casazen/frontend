import { describe, expect, it } from 'vitest';
import { toDraft, toPayload } from '../weekly-hours';

describe('weekly capacity', () => {
  it('keeps individual limits when editing the week', () => {
    const bands = [{ startMinute: 540, endMinute: 780, capacity: 4 }, { startMinute: 840, endMinute: 1080, capacity: 1 }];
    const draft = toDraft([{ weekday: 'Monday', bands }]);
    expect(toPayload(draft).days[0].bands).toEqual(bands);
  });

  it.each([0, -1, 1.5, 11])('rejects invalid capacity %s', (capacity) => {
    const draft = toDraft([{ weekday: 'Monday', bands: [{ startMinute: 540, endMinute: 780, capacity }] }]);
    expect(toPayload(draft).problems.Monday).toBe('capacity');
  });
});
