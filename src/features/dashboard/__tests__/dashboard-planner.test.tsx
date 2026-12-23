import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { createElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { DashboardPage } from '../dashboard-page';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { DEFAULT_FEATURE_FLAGS, type FeatureFlags } from '@/config/feature-flags';
import { calendarApi } from '@/api/calendar.api';
import { dashboardApi } from '@/api/dashboard.api';
import { stayJourneyApi } from '@/api/stay-journey.api';
import i18n from '@/i18n/config';
import type { DashboardOverview, DashboardToday, DashboardTodayStay } from '@/types/dashboard.types';
import type { HostCalendarResponse } from '@/types/host-calendar.types';
import type { StayTask, StayTaskList } from '@/types/stay-journey.types';

vi.mock('@/api/dashboard.api', () => ({
  dashboardApi: { getToday: vi.fn(), getOverview: vi.fn(), getIcalFeeds: vi.fn().mockResolvedValue([]) },
}));
vi.mock('@/api/stay-journey.api', () => ({ stayJourneyApi: { tasks: vi.fn(), journey: vi.fn(), remindCheckIn: vi.fn() } }));
vi.mock('@/features/stay-journey/task-panel/task-bodies', () => ({
  TaskBody: ({ type }: { type: string }) => createElement('p', { 'data-testid': 'task-body' }, `body ${type}`),
}));
vi.mock('@/api/calendar.api', () => ({ calendarApi: { getHostCalendar: vi.fn() } }));
vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: () => ({ hasPermission: () => true }) }));
vi.mock('@/hooks/use-commercial-profile', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/hooks/use-commercial-profile')>()),
  useCommercialRouteAccess: () => () => true,
}));
const screenSize = vi.hoisted(() => ({ phone: false }));
vi.mock('@/hooks/use-media-query', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/hooks/use-media-query')>();
  return { ...actual, useMediaQuery: (query: string) => (query === actual.PHONE_QUERY ? screenSize.phone : !screenSize.phone) };
});
vi.mock('@/queries/use-users', () => ({ useCurrentUser: () => ({ user: { firstName: 'Marta' } }) }));
vi.mock('@/queries/use-properties', () => ({ useProperties: () => ({ data: [], isSuccess: true }) }));
vi.mock('@/queries/use-message-hub', () => ({ useMessageHubThreads: () => ({ data: { items: [] }, isLoading: false, isError: false }) }));
vi.mock('@/components/layout/app-shell', () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => createElement('div', null, children),
}));

const TODAY = '2026-12-18';

function stay(id: string, extra: Partial<DashboardTodayStay> = {}): DashboardTodayStay {
  return {
    bookingId: id, bookingCode: `TEST-${id}`, propertyId: 'p1', propertyName: 'Villa Test', guestName: `Ospite ${id}`, numberOfGuests: 2,
    checkInDate: TODAY, checkOutDate: '2026-12-21', status: 'Confirmed', checkIn: null, cleaning: null, ...extra,
  };
}

const today: DashboardToday = {
  today: TODAY,
  arrivals: { count: 1, items: [stay('arr')] },
  departures: { count: 0, items: [] },
  approvals: { count: 0, items: [] },
  todo: {
    count: 2,
    items: [
      { action: 'CompleteGuestCheckIn', priority: 2, dueAt: '2026-12-18T16:30:00Z', label: 'Ospite arr', propertyId: 'p1', propertyName: 'Villa Test', bookingId: 'arr', serviceRequestId: null, missing: [] },
      { action: 'SendAlloggiati', priority: 3, dueAt: '2026-12-21T09:00:00Z', label: 'Moreau Test', propertyId: 'p2', propertyName: 'Torre Test', bookingId: 'tor', serviceRequestId: null, missing: [] },
    ],
  },
  services: { count: 0, items: [] },
};

const overview = {
  period: { kind: 'Month', from: '2026-12-01', to: '2026-12-31', nights: 31 }, today: TODAY, propertyCount: 3,
  occupancy: { occupiedNights: 1, availableNights: 2, closedNights: 0, rate: 0.5, deltaPoints: 0 },
  revenue: { amount: 1, currency: 'EUR', stayCount: 1, deltaPercent: null }, upcoming: { count: 0, previousCount: 0, pendingApproval: 0 },
  nextArrivals: [], series: { unit: 'week', buckets: [] }, currency: 'EUR', currencies: ['EUR'],
} as DashboardOverview;

const property = (id: string, name: string, shortCode: string) => ({
  id, name, shortCode, city: 'Como', rentalMode: 'Short', status: 'Active' as const, minNights: null, baseRateCents: 0, weekendSurchargePercent: 0, cleaningFeeCents: 0,
});

const calendar: HostCalendarResponse = {
  today: TODAY, from: TODAY, to: '2026-12-24', timezone: 'Europe/Rome', utcOffsetMinutes: 60, propertiesTotal: 3,
  properties: [property('p1', 'Villa Test', 'VTS'), property('p2', 'Torre Test', 'TTS'), property('p3', 'Baita Vuota', 'BVT')],
  items: [
    { type: 'Booking', id: 'arr', propertyId: 'p1', from: TODAY, to: '2026-12-21', status: 'Confirmed', guestName: 'Ospite arr', bookingCode: 'TEST-arr', channel: 'Airbnb', paymentState: 'Paid' },
    { type: 'Booking', id: 'tor', propertyId: 'p2', from: '2026-12-20', to: '2026-12-23', status: 'Confirmed', guestName: 'Moreau Test', bookingCode: 'TEST-tor' },
    { type: 'Booking', id: 'old', propertyId: 'p2', from: '2026-12-15', to: '2026-12-19', status: 'CheckedIn', guestName: 'Brandt Test', bookingCode: 'TEST-old' },
  ],
};

const stayTask = (overrides: Partial<StayTask>): StayTask => ({
  id: 'checkin:arr', type: 'checkin', bookingId: 'arr', bookingCode: 'TEST-arr', guestName: 'Ospite arr', propertyId: 'p1', propertyName: 'Villa Test',
  propertyShortCode: 'VTS', arrival: TODAY, dueAt: null, actor: 'Host', arrivalBlocked: false, text: 'Il check-in online non è ancora compilato', refId: null, canDecide: true,
  ...overrides,
});

const stayTasks: StayTaskList = {
  from: TODAY, to: '2026-12-31', counts: { all: 2, me: 2, guest: 0, byType: { checkin: 1, cleaning: 1 } },
  days: [{ day: TODAY, tasks: [stayTask({}), stayTask({ id: 'cleaning:arr', type: 'cleaning', text: 'Nessuno pulisce dopo la partenza' })] }],
};

function renderHome(flags: Partial<FeatureFlags>) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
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

describe('Cruscotto with dashboardPlanner', () => {
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-18T08:00:00Z'));
    await i18n.changeLanguage('it');
    vi.mocked(dashboardApi.getToday).mockResolvedValue(today);
    vi.mocked(dashboardApi.getOverview).mockResolvedValue(overview);
    vi.mocked(calendarApi.getHostCalendar).mockClear().mockResolvedValue(calendar);
  });
  afterEach(() => {
    vi.useRealTimers();
    screenSize.phone = false;
  });

  it('puts «Su cosa lavorare» first, grouped, with what each work is about and why now', async () => {
    renderHome({ dashboardQueues: true, dashboardPlanner: true });

    const dueToday = await screen.findByTestId('home-work-today');
    expect(await within(dueToday).findByText('VTS Villa Test · Ospite arr · TEST-arr · arriva oggi')).toBeInTheDocument();
    expect(within(dueToday).getByTestId('home-work-reason')).toHaveTextContent("Servono i dati dell'ospite per la schedina Alloggiati. Entro oggi alle 17:30");
    expect(within(screen.getByTestId('home-work-later')).getByText(/Alloggiati Web da inviare: Moreau Test/)).toBeInTheDocument();
    const agenda = screen.getByTestId('home-today');
    const week = screen.getByTestId('home-week');
    expect(screen.getByTestId('home-work').compareDocumentPosition(agenda)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(agenda.compareDocumentPosition(week)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(within(week).queryByTestId('home-week-legend')).not.toBeInTheDocument();
    expect(screen.queryByTestId('stay-today-card')).not.toBeInTheDocument();
  });

  it('opens «Di cosa si tratta» beside the list and lights the row and the bar in the week', async () => {
    renderHome({ dashboardQueues: true, dashboardPlanner: true });

    fireEvent.click(await screen.findByRole('button', { name: /Completa i dati dell'ospite Ospite arr/ }));

    const panel = await screen.findByTestId('home-work-context');
    expect(within(panel).getByTestId('home-work-why')).toHaveTextContent('Dettagli');
    expect(panel).toHaveTextContent('TEST-arr · Airbnb');
    expect(panel).toHaveTextContent('Ospite arr · 2 ospiti');
    expect(within(panel).getByTestId('home-work-status')).toHaveTextContent('Pagata');
    expect(within(panel).getByTestId('home-work-open-planner')).toHaveAttribute('href', '/app/short-rent/bookings/calendar?view=timeline&from=2026-12-18&focus=arr');
    const week = screen.getByTestId('home-week');
    expect(within(week).getAllByTestId('timeline-row').find((row) => row.dataset.propertyId === 'p1')).toHaveAttribute('data-highlight', 'true');
    expect(within(week).getAllByTestId('timeline-bar').find((bar) => bar.dataset.itemId === 'arr')).toHaveAttribute('data-focus', 'true');
  });

  it('shows the Planner read-only: only the properties with something this week, and a bar narrows the work to its booking', async () => {
    renderHome({ dashboardQueues: true, dashboardPlanner: true });

    const week = await screen.findByTestId('home-week');
    const rows = await within(week).findAllByTestId('timeline-row');
    expect(rows.map((row) => row.dataset.propertyId)).toEqual(['p1', 'p2']);
    expect(within(week).queryAllByTestId('timeline-cell').every((cell) => !cell.hasAttribute('tabindex'))).toBe(true);
    expect(within(week).getAllByTestId('timeline-bar').find((bar) => bar.dataset.itemId === 'old')).toHaveAttribute('data-clipped-start', 'true');

    fireEvent.click(within(week).getByRole('checkbox', { name: 'Mostra tutti gli immobili' }));
    expect(within(week).getAllByTestId('timeline-row')).toHaveLength(3);

    fireEvent.click(within(week).getAllByTestId('timeline-bar').find((bar) => bar.dataset.itemId === 'tor')!);
    expect(screen.getByTestId('home-work-filter-booking')).toHaveTextContent('Selezionata: Moreau Test · TEST-tor');
    expect(screen.getAllByTestId('home-work-item')).toHaveLength(1);

    fireEvent.click(within(screen.getByTestId('home-work-filter-booking')).getByRole('button', { name: 'Togli la selezione' }));
    expect(screen.getAllByTestId('home-work-item')).toHaveLength(2);
  });

  it('opens the same facts in a bottom sheet on the phone', async () => {
    screenSize.phone = true;
    renderHome({ dashboardQueues: true, dashboardPlanner: true });

    expect(screen.queryByTestId('home-work-panel')).not.toBeInTheDocument();
    fireEvent.click(await screen.findByRole('button', { name: /Completa i dati dell'ospite Ospite arr/ }));

    const sheet = await screen.findByTestId('home-work-sheet');
    expect(within(sheet).getByRole('heading', { name: 'Di cosa si tratta' })).toBeInTheDocument();
    expect(within(sheet).getByTestId('home-work-open-planner')).toHaveTextContent('Apri nel planner');
  });

  it('keeps the Cruscotto of before with the flag off', async () => {
    renderHome({ dashboardQueues: true });

    expect(await screen.findByTestId('home-today')).toBeInTheDocument();
    expect(screen.queryByTestId('home-work')).not.toBeInTheDocument();
    expect(screen.queryByTestId('home-week')).not.toBeInTheDocument();
    expect(calendarApi.getHostCalendar).not.toHaveBeenCalled();
  });

  it('lists the balances to collect of the stays of today with the action of the old card', async () => {
    vi.mocked(dashboardApi.getToday).mockResolvedValue({
      ...today,
      departures: { count: 1, items: [stay('dep', { checkInDate: '2026-12-15', checkOutDate: TODAY, status: 'CheckedIn', payment: { toCollect: 120, currency: 'EUR', overdue: true } })] },
    });
    renderHome({ dashboardQueues: true, dashboardPlanner: true });

    const now = await screen.findByTestId('home-work-now');
    const list = screen.getByTestId('home-work');
    expect(within(list).getAllByTestId('home-work-item')).toHaveLength(2);
    expect(screen.queryByTestId('home-work-later')).not.toBeInTheDocument();
    const toggle = within(list).getByRole('button', { name: 'Vedi tutte (3)' });
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByTestId('home-work-later')).toBeInTheDocument();
    fireEvent.click(within(list).getByRole('button', { name: 'Mostra meno' }));
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(within(list).getAllByTestId('home-work-item')).toHaveLength(2);
    const balance = within(now).getAllByTestId('home-work-item').find((item) => item.textContent?.includes('Saldo da incassare'))!;
    expect(within(balance).getByTestId('home-work-reason')).toHaveTextContent(/Il soggiorno non è ancora saldato\. Da incassare: 120,00\s€/);
    expect(within(balance).getByRole('link', { name: /Registra incasso/ })).toHaveAttribute('href', '/app/short-rent/bookings/dep?tab=payment');
  });

  it('with the stay journey lists its tasks once, opens their task panel and assigns the cleaning from «Di cosa si tratta»', async () => {
    vi.mocked(stayJourneyApi.tasks).mockResolvedValue(stayTasks);
    renderHome({ dashboardQueues: true, dashboardPlanner: true, stayJourney: true });

    const dueToday = await screen.findByTestId('home-work-today');
    await within(dueToday).findByText('Check-in online');
    expect(screen.queryByRole('button', { name: /Completa i dati dell'ospite Ospite arr/ })).not.toBeInTheDocument();
    expect(screen.queryByTestId('stay-today-card')).not.toBeInTheDocument();

    fireEvent.click(within(dueToday).getByRole('button', { name: /Pulizie/ }));
    const context = await screen.findByTestId('home-work-context');
    expect(within(context).getByTestId('home-work-why')).toHaveTextContent('Nessuno pulisce dopo la partenza');
    expect(within(context).getByRole('link', { name: /Assegna/ })).toHaveAttribute('href', '/app/short-rent/interventions?bookingId=arr');

    fireEvent.click(within(dueToday).getByRole('button', { name: /Sollecita/ }));
    const panel = await screen.findByTestId('stay-task-panel');
    expect(within(panel).getByTestId('task-body')).toHaveTextContent('body checkin');
  });

  it('says the time of the arrival when the booking has one', async () => {
    vi.mocked(calendarApi.getHostCalendar).mockResolvedValue({
      ...calendar,
      items: calendar.items.map((item) => (item.id === 'arr' ? { ...item, expectedArrivalTime: '15:30:00' } : item)),
    });
    renderHome({ dashboardQueues: true, dashboardPlanner: true });

    expect(await screen.findByText('VTS Villa Test · Ospite arr · TEST-arr · arriva oggi alle 15:30')).toBeInTheDocument();
  });

  it('narrows «Su cosa lavorare» to the check-ins from «Oggi» until the chip is removed', async () => {
    renderHome({ dashboardQueues: true, dashboardPlanner: true, checkInFollowUp: true });

    fireEvent.click(await screen.findByRole('button', { name: i18n.t('checkInFollowUp.find') }));

    const chip = await screen.findByTestId('home-work-filter-checkin');
    expect(chip).toHaveTextContent('Solo i check-in da completare');
    expect(screen.getAllByTestId('home-work-item')).toHaveLength(1);
    expect(screen.getByTestId('home-work-item')).toHaveTextContent('Ospite arr');

    fireEvent.click(within(chip).getByRole('button', { name: 'Mostra tutto il lavoro' }));
    expect(screen.queryByTestId('home-work-filter-checkin')).not.toBeInTheDocument();
    expect(screen.getAllByTestId('home-work-item')).toHaveLength(2);
  });
});
