import { describe, expect, it } from 'vitest';
import type { CalendarChange } from '@/types/calendar-changes.types';
import { channelAlertsOf } from '../channel-alerts';

const change = (changes: Partial<CalendarChange>): CalendarChange => ({
  id: 'c1', kind: 'DayRules', state: 'Queued', requestedAt: '2026-12-18T10:00:00Z', propertyCount: 1, dayCount: 1, quotaUnitsEstimated: 1,
  properties: [{ propertyId: 'p1', state: 'Pending', chunkCount: 1, from: '2026-12-20', to: '2026-12-20' }], ...changes,
});
const nameOf = (id: string) => (id === 'p1' ? 'Pontile 5' : 'Casa Lago');

describe('channelAlertsOf', () => {
  it('leaves out a change that is only on its way and one that was received', () => {
    expect(channelAlertsOf([change({}), change({ state: 'Sent', nextAttemptAt: '2026-12-18T10:05:00Z' })], nameOf)).toEqual([]);
  });

  it('tells a change that waits for another attempt, with its property and its day', () => {
    expect(channelAlertsOf([change({ nextAttemptAt: '2026-12-18T10:05:00Z' })], nameOf)).toEqual([
      { kind: 'waiting', count: 1, change: 'DayRules', propertyName: 'Pontile 5', from: '2026-12-20', to: '2026-12-20' },
    ]);
  });

  it('puts the failed changes first and names the property that failed', () => {
    const failed = change({
      id: 'c2', kind: 'Bulk', state: 'PartiallySent', from: '2026-12-21', to: '2026-12-24',
      properties: [{ propertyId: 'p1', state: 'Accepted', chunkCount: 1 }, { propertyId: 'p2', state: 'Failed', chunkCount: 1 }],
    });
    const alerts = channelAlertsOf([change({ nextAttemptAt: '2026-12-18T10:05:00Z' }), failed, change({ id: 'c3', state: 'Failed' })], nameOf);
    expect(alerts.map((alert) => [alert.kind, alert.count, alert.propertyName])).toEqual([['failed', 2, 'Casa Lago'], ['waiting', 1, 'Pontile 5']]);
    expect(alerts[0]).toMatchObject({ from: '2026-12-21', to: '2026-12-24' });
  });
});
