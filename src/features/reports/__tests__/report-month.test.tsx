import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import { dashboardApi } from '@/api/dashboard.api';
import type { DashboardOverview } from '@/types/dashboard.types';
import { ReportMonth } from '../overview/report-month';

vi.mock('@/api/dashboard.api', () => ({ dashboardApi: { getOverview: vi.fn() } }));
const workspace = vi.hoisted(() => ({ readsBookings: true }));
vi.mock('@/hooks/use-workspace', () => ({
  useWorkspace: () => ({ hasPermission: (_context: string, permission: string) => permission !== 'booking.read' || workspace.readsBookings }),
}));

const overview: DashboardOverview = {
  period: { kind: 'Month', from: '2026-12-01', to: '2026-12-31', nights: 31 },
  today: '2026-12-19',
  propertyCount: 2,
  occupancy: { occupiedNights: 20, availableNights: 62, closedNights: 0, rate: 0.32 },
  revenue: { amount: 980, currency: 'EUR', stayCount: 3, deltaPercent: null },
  upcoming: { count: 1, previousCount: 0, pendingApproval: 0 },
  nextArrivals: [],
  currency: 'EUR',
  currencies: ['EUR'],
};

function renderMonth() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/app/short-rent/reports']}>
        <ReportMonth />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('ReportMonth, the first view of Report', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
    vi.clearAllMocks();
    workspace.readsBookings = true;
    vi.mocked(dashboardApi.getOverview).mockResolvedValue(overview);
  });
  afterEach(() => cleanup());

  it('shows the cards of the month and «I numeri essenziali» that were on the Cruscotto', async () => {
    renderMonth();

    expect(await screen.findByRole('heading', { name: 'Il mese' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'I numeri essenziali' })).toBeInTheDocument();
    expect(await screen.findByTestId('home-numbers')).toHaveTextContent(/€/);
  });

  it('shows nothing to who may not read the bookings', () => {
    workspace.readsBookings = false;
    const { container } = renderMonth();

    expect(container).toBeEmptyDOMElement();
    expect(dashboardApi.getOverview).not.toHaveBeenCalled();
  });
});
