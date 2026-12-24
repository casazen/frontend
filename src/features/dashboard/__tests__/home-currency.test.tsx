import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { DashboardPage } from '../dashboard-page';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { dashboardApi } from '@/api/dashboard.api';
import type { DashboardOverview } from '@/types/dashboard.types';

vi.mock('@/api/dashboard.api', () => ({
  dashboardApi: {
    getToday: vi.fn(() => new Promise(() => {})),
    getOverview: vi.fn(),
    getIcalFeeds: vi.fn().mockResolvedValue([]),
  },
}));
const commercial = vi.hoisted(() => ({ opensEverything: false }));
vi.mock('@/hooks/use-commercial-profile', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/hooks/use-commercial-profile')>();
  return {
    ...actual,
    useCommercialRouteAccess: () => {
      const canOpen = actual.useCommercialRouteAccess();
      return (path: string) => commercial.opensEverything || canOpen(path);
    },
  };
});
vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: () => ({ hasPermission: () => true }) }));
vi.mock('@/queries/use-users', () => ({ useCurrentUser: () => ({ user: null }) }));
vi.mock('@/queries/use-properties', () => ({ useProperties: () => ({ data: [], isSuccess: true }) }));
vi.mock('@/components/layout/app-shell', () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => createElement('div', null, children),
}));

function overview(currency: string, currencies: string[]): DashboardOverview {
  return {
    period: { kind: 'Month', from: '2026-10-01', to: '2026-10-31', nights: 31 },
    today: '2026-10-09',
    propertyCount: 3,
    occupancy: { occupiedNights: 10, availableNights: 93, closedNights: 0, rate: 0.11 },
    revenue: { amount: 1234, currency, stayCount: 2, deltaPercent: null },
    upcoming: { count: 1, previousCount: 0, pendingApproval: 0 },
    nextArrivals: [],
    currency,
    currencies,
  };
}

function renderHome(unifiedNavigation = false) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, otaPartnerApi: false, unifiedNavigation }, isLoading: false }}>
        <MemoryRouter initialEntries={['/app/short-rent?view=analytics']}>
          <DashboardPage />
        </MemoryRouter>
      </FeatureFlagsContext.Provider>
    </QueryClientProvider>,
  );
}

describe('Home numbers in the currency of the homes', () => {
  beforeEach(() => {
    vi.mocked(dashboardApi.getOverview).mockReset();
    commercial.opensEverything = false;
  });

  it('writes the revenue of a Swiss-only org in francs, with no currency to choose', async () => {
    vi.mocked(dashboardApi.getOverview).mockResolvedValue(overview('CHF', ['CHF']));
    renderHome();

    const numbers = await screen.findByTestId('home-numbers');
    expect(numbers).toHaveTextContent(/CHF/);
    expect(numbers).not.toHaveTextContent(/€/);
    fireEvent.click(await screen.findByTestId('numbers-filters-button'));
    expect(screen.queryByTestId('dashboard-currency')).not.toBeInTheDocument();
    expect(screen.queryByTestId('home-currency-note')).not.toBeInTheDocument();
  });

  it('keeps an Italian-only org in euros, with no currency to choose', async () => {
    vi.mocked(dashboardApi.getOverview).mockResolvedValue(overview('EUR', ['EUR']));
    renderHome();

    expect(await screen.findByTestId('home-numbers')).toHaveTextContent(/€/);
    fireEvent.click(await screen.findByTestId('numbers-filters-button'));
    expect(screen.queryByTestId('dashboard-currency')).not.toBeInTheDocument();
  });

  it('lets a mixed org choose the currency, says what the figures cover and asks the server in it', async () => {
    vi.mocked(dashboardApi.getOverview).mockImplementation(async (query) =>
      query.currency === 'CHF' ? overview('CHF', ['CHF', 'EUR']) : overview('EUR', ['CHF', 'EUR']),
    );
    renderHome();

    fireEvent.click(await screen.findByTestId('numbers-filters-button'));
    const choice = await screen.findByTestId('dashboard-currency');
    expect(choice).toHaveValue('EUR');
    expect(within(choice).getAllByRole('option').map((option) => option.textContent)).toEqual(['CHF', 'EUR']);
    expect(screen.getByTestId('home-currency-note')).toHaveTextContent('EUR');

    fireEvent.change(choice, { target: { value: 'CHF' } });

    await waitFor(() => expect(dashboardApi.getOverview).toHaveBeenLastCalledWith(expect.objectContaining({ currency: 'CHF' })));
    await waitFor(() => expect(screen.getByTestId('home-numbers')).toHaveTextContent(/CHF/));
    expect(screen.getByTestId('home-currency-note')).toHaveTextContent('CHF');
  });

  it('leaves the numbers to Report with the unified menu, so the Cruscotto is about the work of the day', async () => {
    vi.mocked(dashboardApi.getOverview).mockResolvedValue(overview('EUR', ['EUR']));
    commercial.opensEverything = true;
    renderHome(true);

    await screen.findByRole('heading', { level: 1 });
    await act(() => new Promise((resolve) => setTimeout(resolve, 100)));
    expect(screen.queryByTestId('home-numbers')).not.toBeInTheDocument();
    expect(screen.queryByTestId('numbers-filters-button')).not.toBeInTheDocument();
  });

  it('keeps the numbers on the Cruscotto for who may not open Report', async () => {
    vi.mocked(dashboardApi.getOverview).mockResolvedValue(overview('EUR', ['EUR']));
    renderHome(true);

    expect(await screen.findByTestId('home-numbers')).toHaveTextContent(/€/);
  });
});
