import { useQuery } from '@tanstack/react-query';
import { AdminConsoleApi } from '@/api/admin-console.api';

export const STAFF_NAV_COUNTS_KEY = ['admin', 'nav-counts'] as const;
export const STAFF_DASHBOARD_KEY = ['admin', 'dashboard'] as const;

// The failed jobs are read from Hangfire on every call: a minute between reads is enough for a menu counter.
const NAV_COUNTS_STALE_MS = 60_000;

export function useStaffNavCounts(enabled: boolean) {
  return useQuery({ queryKey: STAFF_NAV_COUNTS_KEY, queryFn: AdminConsoleApi.getNavCounts, enabled, staleTime: NAV_COUNTS_STALE_MS, retry: false });
}

export function useStaffDashboard(enabled: boolean) {
  return useQuery({ queryKey: STAFF_DASHBOARD_KEY, queryFn: AdminConsoleApi.getDashboard, enabled, retry: false });
}
