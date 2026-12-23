import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ApiClient } from '@/api/client';
import { dashboardApi } from '@/api/dashboard.api';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { WorkspaceContext, type WorkspaceContextValue } from '@/contexts/workspace-context';
import type { DashboardToday } from '@/types/dashboard.types';
import { useCalendarActivities } from '../use-calendar-activities';

vi.mock('@/api/dashboard.api', () => ({ dashboardApi: { getToday: vi.fn() } }));

const today: DashboardToday = {
  today: '2026-12-18',
  arrivals: { count: 0, items: [] },
  departures: { count: 0, items: [] },
  approvals: { count: 0, items: [] },
  todo: { count: 1, items: [{ action: 'ReviewFailedPayment', priority: 1, dueAt: '2026-12-19T09:00:00Z', label: 'Brandt Test', propertyId: 'p', propertyName: 'Casa Test', bookingId: 'b1', serviceRequestId: null, missing: [] }] },
  services: { count: 0, items: [] },
};

const workspace = { hasPermission: () => true } as unknown as WorkspaceContextValue;

function wrapperWith(dashboardPlanner: boolean) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, dashboardPlanner }, isLoading: false }}>
        <WorkspaceContext.Provider value={workspace}>{children}</WorkspaceContext.Provider>
      </FeatureFlagsContext.Provider>
    </QueryClientProvider>
  );
}

const range = { from: '2026-12-18', to: '2026-12-24', properties: [{ id: 'p', name: 'Casa Test' }] };

describe('the work icons of the Planner', () => {
  beforeEach(() => {
    vi.spyOn(ApiClient, 'get').mockResolvedValue({ total: 0, pageSize: 100, items: [] });
    vi.mocked(dashboardApi.getToday).mockClear().mockResolvedValue(today);
  });
  afterEach(() => vi.restoreAllMocks());

  it('useCalendarActivities_WithDashboardPlanner_AddsTheWorkOfTheBookings', async () => {
    const { result } = renderHook(() => useCalendarActivities(range), { wrapper: wrapperWith(true) });

    await waitFor(() => expect(result.current.activities).toHaveLength(1));
    expect(result.current.activities[0]).toMatchObject({ kind: 'payment', date: '2026-12-19', bookingId: 'b1' });
  });

  it('useCalendarActivities_WithTheFlagOff_ReadsNoWorkAndShowsWhatItShowedBefore', async () => {
    const { result } = renderHook(() => useCalendarActivities(range), { wrapper: wrapperWith(false) });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.activities).toEqual([]);
    expect(dashboardApi.getToday).not.toHaveBeenCalled();
  });
});
