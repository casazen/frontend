import { describe, expect, it } from 'vitest';
import { QueryClient } from '@tanstack/react-query';
import { refreshWork } from '../work-queries';

describe('work refresh', () => {
  it.each(['write', 'reconnect', 'alert', 'notification'] as const)('refreshes dependent lists after %s without dismissing anything', source => {
    const client = new QueryClient();
    const entries = [
      [['notifications', 'unread-count'], source !== 'notification'],
      [['alerts', 'pending'], source !== 'alert'],
      [['dashboard', 'today'], true],
      [['internal-activities', 'list', 'open'], true],
      [['internal-activities', 'count'], true],
      [['dashboard', 'overview'], false],
    ] as const;
    for (const [key] of entries) client.setQueryData(key, 2);
    refreshWork(client, source);
    for (const [key, stale] of entries) {
      expect(client.getQueryState(key)?.isInvalidated).toBe(stale);
      expect(client.getQueryData(key)).toBe(2);
    }
    client.clear();
  });
});
