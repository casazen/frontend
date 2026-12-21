import type { QueryClient } from '@tanstack/react-query';

export const INTERNAL_ACTIVITIES_KEY = 'internal-activities';
export const DASHBOARD_KEY = 'dashboard';
export const NOTIFICATIONS_QUERY = 'notifications';
export const PENDING_ALERTS_KEY = ['alerts', 'pending'] as const;

export function refreshWork(client: QueryClient, source: 'notification' | 'alert' | 'write' | 'reconnect') {
  const keys: (readonly string[])[] = [[INTERNAL_ACTIVITIES_KEY], [DASHBOARD_KEY, 'today']];
  if (source !== 'notification') keys.push([NOTIFICATIONS_QUERY]);
  if (source !== 'alert') keys.push(PENDING_ALERTS_KEY);
  for (const queryKey of keys) void client.invalidateQueries({ queryKey });
}
