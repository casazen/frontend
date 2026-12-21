import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { createElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { DashboardPage } from '../dashboard-page';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { DEFAULT_FEATURE_FLAGS, type FeatureFlags } from '@/config/feature-flags';
import { dashboardApi } from '@/api/dashboard.api';
import i18n from '@/i18n/config';
import type { DashboardOverview, DashboardToday } from '@/types/dashboard.types';

vi.mock('@/api/dashboard.api', () => ({
  dashboardApi: { getToday: vi.fn(), getOverview: vi.fn(), getIcalFeeds: vi.fn().mockResolvedValue([]) },
}));
vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: () => ({ hasPermission: () => true }) }));
vi.mock('@/queries/use-users', () => ({ useCurrentUser: () => ({ user: { firstName: 'Marta' } }) }));
vi.mock('@/queries/use-properties', () => ({ useProperties: () => ({ data: [], isSuccess: true }) }));
vi.mock('@/queries/use-message-hub', () => ({ useMessageHubThreads: () => ({ data: { items: [] }, isLoading: false, isError: false }) }));
vi.mock('@/components/layout/app-shell', () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => createElement('div', null, children),
}));

const TODAY = '2026-12-18';

const today: DashboardToday = {
  today: TODAY,
  arrivals: { count: 0, items: [] },
  departures: { count: 0, items: [] },
  approvals: { count: 0, items: [] },
  todo: { count: 0, items: [] },
  services: { count: 0, items: [] },
};

const overview: DashboardOverview = {
  period: { kind: 'Month', from: '2026-12-01', to: '2026-12-31', nights: 31 },
  today: TODAY,
  propertyCount: 2,
  occupancy: { occupiedNights: 10, availableNights: 16, closedNights: 0, rate: 0.62, deltaPoints: 8 },
  revenue: { amount: 1840, currency: 'EUR', stayCount: 3, deltaPercent: null },
  upcoming: { count: 1, previousCount: 0, pendingApproval: 0 },
  nextArrivals: [],
  series: { unit: 'week', buckets: [{ label: 'w1', from: '2026-12-01', to: '2026-12-07', amount: 100, previousAmount: 50, isFuture: false }] },
  currency: 'EUR',
  currencies: ['EUR'],
};

function renderHome(flags: Partial<FeatureFlags>, addons: string[]) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  queryClient.setQueryData(['me'], { workspaceSubscriptionActive: true, commercialEnabledAddons: addons });
  return render(
    <QueryClientProvider client={queryClient}>
      <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, ...flags }, isLoading: false }}>
        <MemoryRouter initialEntries={['/app/short-rent']}>
          <DashboardPage />
        </MemoryRouter>
      </FeatureFlagsContext.Provider>
    </QueryClientProvider>,
  );
}

describe('the numbers of the month live in Report', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
    vi.mocked(dashboardApi.getToday).mockResolvedValue(today);
    vi.mocked(dashboardApi.getOverview).mockResolvedValue(overview);
  });

  it('DashboardPage_OnABasePlanWithTheUnifiedNavigation_KeepsOnlyTheWorkOfTheDay', async () => {
    renderHome({ dashboardQueues: true, unifiedNavigation: true }, []);

    await screen.findByTestId('home-today');
    await expect(screen.findByTestId('home-kpis', {}, { timeout: 300 })).rejects.toThrow();
    expect(screen.queryByTestId('home-performance')).not.toBeInTheDocument();
    expect(screen.queryByTestId('home-chart')).not.toBeInTheDocument();
  });

  it('DashboardPage_WithoutTheUnifiedNavigation_KeepsTheNumbers', async () => {
    renderHome({ dashboardQueues: true }, []);

    expect(await screen.findByTestId('home-kpis')).toBeInTheDocument();
  });
});
