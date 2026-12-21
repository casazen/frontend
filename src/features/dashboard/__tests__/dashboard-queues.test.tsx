import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { createElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { DashboardPage } from '../dashboard-page';
import { blockedArrivalOf } from '@/features/stay-journey/stay-journey-model';
import { buildTodayRows } from '../lib/home-model';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { DEFAULT_FEATURE_FLAGS, type FeatureFlags } from '@/config/feature-flags';
import { dashboardApi } from '@/api/dashboard.api';
import { stayJourneyApi } from '@/api/stay-journey.api';
import i18n from '@/i18n/config';
import type { DashboardOverview, DashboardToday, DashboardTodayStay } from '@/types/dashboard.types';
import type { StayTask, StayTaskList } from '@/types/stay-journey.types';

vi.mock('@/api/dashboard.api', () => ({
  dashboardApi: { getToday: vi.fn(), getOverview: vi.fn(), getIcalFeeds: vi.fn().mockResolvedValue([]) },
}));
vi.mock('@/api/stay-journey.api', () => ({ stayJourneyApi: { tasks: vi.fn(), journey: vi.fn(), remindCheckIn: vi.fn() } }));
vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: () => ({ hasPermission: () => true }) }));
vi.mock('@/hooks/use-commercial-profile', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/hooks/use-commercial-profile')>()),
  useCommercialRouteAccess: () => () => true,
}));
vi.mock('@/queries/use-users', () => ({ useCurrentUser: () => ({ user: { firstName: 'Marta' } }) }));
vi.mock('@/queries/use-properties', () => ({ useProperties: () => ({ data: [], isSuccess: true }) }));
vi.mock('@/queries/use-message-hub', () => ({ useMessageHubThreads: () => ({ data: { items: [] }, isLoading: false, isError: false }) }));
vi.mock('@/components/layout/app-shell', () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => createElement('div', null, children),
}));

const TODAY = '2026-12-18';

function stay(id: string, extra: Partial<DashboardTodayStay> = {}): DashboardTodayStay {
  return {
    bookingId: id, propertyId: 'p1', propertyName: 'Villa Ulivo', guestName: `Ospite ${id}`, numberOfGuests: 2,
    checkInDate: TODAY, checkOutDate: '2026-12-21', status: 'Confirmed', checkIn: null, cleaning: null, ...extra,
  };
}

const today: DashboardToday = {
  today: TODAY,
  arrivals: { count: 3, items: [stay('a1'), stay('a2'), stay('a3')] },
  departures: { count: 2, items: [stay('d1', { payment: { toCollect: 120, currency: 'EUR', overdue: false } }), stay('d2')] },
  approvals: { count: 0, items: [] },
  todo: { count: 0, items: [] },
  services: { count: 1, items: [{ id: 's1', category: 'cleaning', serviceName: null, scheduledStart: null, scheduledEnd: null, status: 'Richiesto', supplierName: 'Pulizie Test', propertyId: 'p1', propertyName: 'Villa Ulivo', bookingId: null }] },
};

function overview(extra: Partial<DashboardOverview> = {}): DashboardOverview {
  return {
    period: { kind: 'Month', from: '2026-12-01', to: '2026-12-31', nights: 31 },
    today: TODAY,
    propertyCount: 3,
    occupancy: { occupiedNights: 10, availableNights: 16, closedNights: 0, rate: 0.62, deltaPoints: 8 },
    revenue: { amount: 18420, currency: 'EUR', stayCount: 9, deltaPercent: null },
    upcoming: { count: 1, previousCount: 0, pendingApproval: 0 },
    nextArrivals: [],
    series: { unit: 'week', buckets: [{ label: 'w1', from: '2026-12-01', to: '2026-12-07', amount: 100, previousAmount: 50, isFuture: false }] },
    currency: 'EUR',
    currencies: ['EUR', 'CHF'],
    ...extra,
  };
}

function task(extra: Partial<StayTask>): StayTask {
  return {
    id: 'x', type: 'identity', bookingId: 'b1', bookingCode: 'TEST-24117', guestName: 'Greta Lindqvist', propertyId: 'p1', propertyName: 'Villa Ulivo',
    propertyShortCode: 'VUL', arrival: TODAY, dueAt: null, actor: 'Host', arrivalBlocked: false, text: '', refId: null, canDecide: true, ...extra,
  };
}

const tasks: StayTaskList = {
  from: TODAY,
  to: '2026-12-24',
  counts: { all: 11, me: 8, guest: 3, byType: { identity: 4, extraRequest: 1, payment: 5 } },
  days: [{ day: TODAY, tasks: [task({ type: 'checkin', arrivalBlocked: true }), task({ id: 'y', arrivalBlocked: true })] }],
};

function Location() {
  return <span data-testid="location">{useLocation().search}</span>;
}

function renderHome(flags: Partial<FeatureFlags>) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, ...flags }, isLoading: false }}>
        <MemoryRouter initialEntries={['/app/short-rent']}>
          <DashboardPage />
          <Location />
        </MemoryRouter>
      </FeatureFlagsContext.Provider>
    </QueryClientProvider>,
  );
}

describe('Cruscotto with dashboardQueues', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
    vi.mocked(dashboardApi.getToday).mockResolvedValue(today);
    vi.mocked(dashboardApi.getOverview).mockResolvedValue(overview());
    vi.mocked(stayJourneyApi.tasks).mockResolvedValue(tasks);
  });

  it('titles the page Cruscotto with the summary of the day and the two actions', async () => {
    renderHome({ dashboardQueues: true, stayJourney: true });
    expect(await screen.findByRole('heading', { level: 1, name: 'Cruscotto' })).toBeInTheDocument();
    expect(await screen.findByText('Buongiorno Marta: oggi, venerdì 18 dicembre, 3 arrivi, 2 partenze e 1 pulizia.')).toBeInTheDocument();
    expect(screen.getByTestId('home-open-planner')).toHaveTextContent('Apri il planner');
    expect(screen.getByRole('link', { name: /Nuova prenotazione/ })).toHaveAttribute('href', '/app/short-rent/bookings/create');
  });

  it('shows one alert for the blocked arrival of today, opening the identity in the panel', async () => {
    renderHome({ dashboardQueues: true, stayJourney: true });
    const alert = await screen.findByTestId('home-blocked-arrival');
    expect(alert).toHaveTextContent("Greta Lindqvist arriva oggi a Villa Ulivo e l'identità non è verificata.");
    fireEvent.click(within(alert).getByRole('button', { name: 'Apri la verifica' }));
    expect(screen.getByTestId('location').textContent).toContain('task=identity');
  });

  it('draws the queue tiles with the words of the Cruscotto and the link to Da fare', async () => {
    renderHome({ dashboardQueues: true, stayJourney: true });
    expect(await screen.findByTestId('home-queue-tile-identity')).toHaveTextContent('4 da verificare · Check-in e identità');
    expect(screen.getByTestId('home-queue-tile-extraRequest')).toHaveTextContent('1 da rispondere · Richieste ospiti');
    expect(screen.getByTestId('home-queue-tile-payment')).toHaveTextContent('5 da incassare · Incassi');
    expect(screen.getByTestId('home-queues-see-all')).toHaveTextContent('Vedi tutto in Da fare · 11');
  });

  it('keeps the numbers open and hides the cards of an API without the amounts to collect', async () => {
    renderHome({ dashboardQueues: true, stayJourney: true });
    const kpis = await screen.findByTestId('home-kpis');
    expect(within(kpis).getByTestId('home-kpi-occupancy')).toHaveTextContent('Occupazione dicembre');
    expect(within(kpis).getByTestId('home-kpi-revenue-EUR')).toHaveTextContent('Ricavi dicembre · EUR');
    expect(within(kpis).queryByTestId('home-kpi-to-collect')).not.toBeInTheDocument();
    expect(within(kpis).getByTestId('home-chart').tagName).toBe('SECTION');
    expect(screen.getByTestId('home-chart-reports')).toHaveAttribute('href', '/app/short-rent/reports');
    expect(screen.queryByTestId('home-performance')).not.toBeInTheDocument();
  });

  it('draws «Da incassare» and one revenue card per currency when the API sends them', async () => {
    vi.mocked(dashboardApi.getOverview).mockResolvedValue(overview({
      toCollect: { amount: 1935, currency: 'EUR', bookingCount: 5, overdueCount: 2 },
      revenueByCurrency: [
        { currency: 'EUR', amount: 18420, toCollect: 6310, stayCount: 9 },
        { currency: 'CHF', amount: 5180, toCollect: 0, stayCount: 2, propertyNames: ['Chalet Arolla', 'Loft Funivia'] },
      ],
    }));
    renderHome({ dashboardQueues: true, stayJourney: true });
    const toCollect = await screen.findByTestId('home-kpi-to-collect');
    expect(toCollect).toHaveTextContent('Da incassare');
    expect(toCollect).toHaveTextContent('5 prenotazioni · 2 scadute');
    expect(screen.getByTestId('home-kpi-revenue-EUR')).toHaveTextContent(/di cui 6\.?310,00\s€ da incassare/);
    expect(screen.getByTestId('home-kpi-revenue-CHF')).toHaveTextContent('Chalet Arolla, Loft Funivia');
  });

  it('says «di cui scaduto» in the currency of each card, never summing currencies', async () => {
    vi.mocked(dashboardApi.getOverview).mockResolvedValue(overview({
      toCollect: { amount: 1935, currency: 'EUR', bookingCount: 5, overdueCount: 2, overdueAmount: 730 },
      revenueByCurrency: [
        { currency: 'EUR', amount: 18420, toCollect: 1935, toCollectBookingCount: 5, toCollectOverdue: 730, toCollectOverdueCount: 2, stayCount: 9 },
        { currency: 'CHF', amount: 5180, toCollect: 640, toCollectBookingCount: 1, toCollectOverdue: 640, toCollectOverdueCount: 1, stayCount: 2 },
        { currency: 'GBP', amount: 900, toCollect: 300, toCollectBookingCount: 1, toCollectOverdue: 0, toCollectOverdueCount: 0, stayCount: 1 },
      ],
    }));
    renderHome({ dashboardQueues: true, stayJourney: true });
    expect(await screen.findByTestId('home-kpi-to-collect-overdue')).toHaveTextContent(/^di cui scaduto 730,00\s€$/);
    expect(screen.getByTestId('home-kpi-revenue-EUR-overdue')).toHaveTextContent(/di cui scaduto 730,00\s€/);
    expect(screen.getByTestId('home-kpi-revenue-CHF-overdue')).toHaveTextContent(/di cui scaduto 640,00\sCHF/);
    expect(screen.queryByTestId('home-kpi-revenue-GBP-overdue')).not.toBeInTheDocument();
    expect(screen.getByTestId('home-kpis')).not.toHaveTextContent(/1\.?370,00/);
  });

  it('turns a departure with a balance into «Saldo da incassare» with «Registra incasso»', async () => {
    renderHome({ dashboardQueues: true, stayJourney: true });
    const link = await screen.findByRole('link', { name: /Registra incasso/ });
    expect(link).toHaveAttribute('href', '/app/short-rent/bookings/d1?tab=payment');
    expect(screen.getByText('Saldo da incassare')).toBeInTheDocument();
  });

  it('says only the amount of «Da incassare» when no booking is waiting for money', async () => {
    vi.mocked(dashboardApi.getOverview).mockResolvedValue(overview({ toCollect: { amount: 0, currency: 'EUR', bookingCount: 0, overdueCount: 0 }, revenueByCurrency: [] }));
    renderHome({ dashboardQueues: true, stayJourney: true });
    const toCollect = await screen.findByTestId('home-kpi-to-collect');
    expect(toCollect).toHaveTextContent(/^Da incassare0,00\s€$/);
    expect(screen.getByTestId('home-kpi-revenue-EUR')).toHaveTextContent('Ricavi dicembre · EUR');
    expect(screen.getByRole('heading', { level: 2, name: 'Il mese' })).toBeInTheDocument();
  });

  it('keeps the page of today with the flag off', async () => {
    renderHome({ stayJourney: true });
    expect(await screen.findByRole('heading', { level: 1, name: 'Buongiorno, Marta' })).toBeInTheDocument();
    expect(screen.getByTestId('home-performance')).toBeInTheDocument();
    expect(screen.queryByTestId('home-queues')).not.toBeInTheDocument();
    expect(screen.queryByText('Registra incasso')).not.toBeInTheDocument();
  });
});

describe('payment of a departure in «Oggi»', () => {
  const rowsWith = (payment: { show: boolean; record: boolean }, item = stay('d1', { payment: { toCollect: 80, currency: 'EUR', overdue: true } })) =>
    buildTodayRows({ ...today, arrivals: { count: 0, items: [] }, services: { count: 0, items: [] }, departures: { count: 1, items: [item] } },
      { propertyId: '', canWrite: true, payment }, { t: i18n.getFixedT('it'), locale: 'it' });

  it('shows the overdue balance to whoever reads payments and offers «Registra incasso» only to whoever records them', () => {
    const [readOnly] = rowsWith({ show: true, record: false });
    expect(readOnly.note).toEqual({ text: 'Saldo da incassare', tone: 'danger' });
    expect(readOnly.action).toBeUndefined();
    expect(rowsWith({ show: true, record: true })[0].action).toMatchObject({ label: 'Registra incasso', to: '/app/short-rent/bookings/d1?tab=payment' });
  });

  it('says nothing about money without the field or with the flag off', () => {
    expect(rowsWith({ show: true, record: true }, stay('d1'))[0].note?.text).not.toBe('Saldo da incassare');
    expect(rowsWith({ show: false, record: false })[0].action).toBeUndefined();
    expect(rowsWith({ show: true, record: true }, stay('d1', { status: 'CheckedOut', payment: { toCollect: 80, currency: 'EUR', overdue: true } }))[0].note?.text).toBe('Partenza registrata');
  });
});

describe('blockedArrivalOf', () => {
  it('prefers the identity of an arrival of today and ignores the other days', () => {
    expect(blockedArrivalOf(tasks, TODAY)?.type).toBe('identity');
    expect(blockedArrivalOf(tasks, '2026-12-19')).toBeUndefined();
  });
});
