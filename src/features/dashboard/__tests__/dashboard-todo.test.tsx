import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { createElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { DashboardPage } from '../dashboard-page';

vi.mock('@/api/dashboard.api', () => ({
  dashboardApi: {
    getToday: vi.fn().mockResolvedValue({
      today: '2026-11-25',
      arrivals: { count: 0, items: [] }, departures: { count: 0, items: [] },
      services: { count: 0, items: [] }, approvals: { count: 0, items: [] }, todo: { count: 0, items: [] },
    }),
    getOverview: vi.fn(() => new Promise(() => {})),
    getIcalFeeds: vi.fn().mockResolvedValue([]),
  },
}));
const reads = vi.hoisted(() => ({ canReadBookings: true, denied: '', route: true }));
vi.mock('@/hooks/use-workspace', () => ({
  useWorkspace: () => ({ hasPermission: (_context: string, permission: string) => permission !== reads.denied && (permission !== 'booking.read' || reads.canReadBookings) }),
}));
const routinesOfHost = vi.hoisted(() => ({ list: [] as Array<{ active: boolean; testMode: boolean }> }));
const routineQuery = vi.hoisted(() => vi.fn());
vi.mock('@/queries/routines', () => ({ useRoutines: (enabled: boolean) => {
  routineQuery(enabled);
  return { isSuccess: true, data: routinesOfHost.list };
} }));
vi.mock('@/hooks/use-commercial-profile', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/hooks/use-commercial-profile')>()),
  useCommercialRouteAccess: () => () => reads.route,
}));
vi.mock('@/queries/use-users', () => ({ useCurrentUser: () => ({ user: null }) }));
vi.mock('@/queries/use-properties', () => {
  const properties = [{ id: 'p-1', name: 'Casa Mare' }];
  return { useProperties: () => ({ data: properties, isSuccess: true }) };
});
vi.mock('@/queries/use-message-hub', () => ({ useMessageHubThreads: () => ({ data: { items: [] } }) }));
vi.mock('@/components/layout/app-shell', () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => createElement('div', null, children),
}));

function renderDashboard(url = '/app/short-rent', routines = true) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, routines }, isLoading: false }}>
        <MemoryRouter initialEntries={[url]}>
          <DashboardPage />
        </MemoryRouter>
      </FeatureFlagsContext.Provider>
    </QueryClientProvider>,
  );
}

describe('daily workspace', () => {
  beforeEach(async () => {
    reads.canReadBookings = true;
    reads.denied = '';
    reads.route = true;
    routineQuery.mockClear();
    await i18n.changeLanguage('it');
  });
  afterEach(cleanup);

  it('hides empty priorities and keeps the daily agenda', async () => {
    renderDashboard();
    expect(await screen.findByTestId('home-today')).toBeInTheDocument();
    expect(screen.queryByTestId('home-todo')).not.toBeInTheDocument();
    expect(screen.queryByTestId('home-todo-path')).not.toBeInTheDocument();
    expect(screen.queryByTestId('home-compliance-line')).not.toBeInTheDocument();
    expect(screen.queryByTestId('dashboard-period')).not.toBeInTheDocument();
    expect(screen.queryByTestId('home-filter')).not.toBeInTheDocument();
  });

  it('keeps the way to the routines in the menu of the header, not next to the main button', async () => {
    routinesOfHost.list = [{ active: true, testMode: false }, { active: true, testMode: true }, { active: false, testMode: false }];
    renderDashboard();
    await screen.findByTestId('home-today');

    expect(screen.queryByRole('link', { name: /routine/i })).not.toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('button', { name: 'Altre azioni' }), { key: 'Enter' });
    const item = within(await screen.findByRole('menu')).getByRole('menuitem', { name: '1 routine AI attiva' });
    expect(item).toHaveAttribute('href', '/app/short-rent/automations');
    expect(item).toHaveAttribute('data-testid', 'home-routines');
  });

  it.each([
    ['org.billing.admin', true, true], ['property.write', true, true], ['', false, true], ['', true, false],
  ] as const)('does not request or expose cached routines when permission %s, route %s or flag %s is missing', async (denied, route, flag) => {
    reads.denied = denied;
    reads.route = route;
    routinesOfHost.list = [{ active: true, testMode: false }];
    renderDashboard(undefined, flag);
    await screen.findByTestId('home-today');
    fireEvent.keyDown(screen.getByRole('button', { name: 'Altre azioni' }), { key: 'Enter' });
    await screen.findByRole('menu');
    expect(routineQuery).toHaveBeenCalledWith(false);
    expect(routineQuery).not.toHaveBeenCalledWith(true);
    expect(screen.queryByTestId('home-routines')).toBeNull();
  });

  it('says in the menu how to start with the routines when the host has none', async () => {
    routinesOfHost.list = [];
    renderDashboard();
    await screen.findByTestId('home-today');

    fireEvent.keyDown(screen.getByRole('button', { name: 'Altre azioni' }), { key: 'Enter' });
    const item = within(await screen.findByRole('menu')).getByRole('menuitem', { name: 'Prova una routine AI' });
    expect(item).toHaveAttribute('href', '/app/short-rent/automations?view=library');
  });

  it('shows the period selector only in analytics and keeps the daily queue off that view', () => {
    renderDashboard('/app/short-rent?view=analytics');
    fireEvent.click(screen.getByTestId('numbers-filters-button'));
    expect(screen.getByTestId('dashboard-period')).toBeInTheDocument();
    expect(screen.queryByTestId('home-todo')).not.toBeInTheDocument();
  });

  it('keeps booking data out of the home for roles without read access', () => {
    reads.canReadBookings = false;
    renderDashboard();
    expect(screen.queryByTestId('home-today')).not.toBeInTheDocument();
    expect(screen.queryByTestId('home-todo')).not.toBeInTheDocument();
  });
});
