import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { DashboardPage } from '../dashboard-page';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { DEFAULT_FEATURE_FLAGS, type FeatureFlags } from '@/config/feature-flags';
import { calendarApi } from '@/api/calendar.api';
import { dashboardApi } from '@/api/dashboard.api';
import { hostAutomationsApi } from '@/api/host-automations.api';
import { stayJourneyApi } from '@/api/stay-journey.api';
import { AppShellContext } from '@/components/layout/app-shell-context';
import { useAutomationStore } from '@/features/automation/automation-store';
import i18n from '@/i18n/config';
import { useUiStore } from '@/store/ui-store';
import type { DashboardOverview, DashboardToday, DashboardTodayStay } from '@/types/dashboard.types';
import type { HostCalendarResponse } from '@/types/host-calendar.types';
import type { StayTask, StayTaskList } from '@/types/stay-journey.types';

vi.mock('@/api/dashboard.api', () => ({
  dashboardApi: { getToday: vi.fn(), getOverview: vi.fn(), getIcalFeeds: vi.fn().mockResolvedValue([]) },
}));
vi.mock('@/api/host-automations.api', () => ({
  hostAutomationsApi: { list: vi.fn(), following: vi.fn(), proposals: vi.fn(), workLog: vi.fn(), todayOrder: vi.fn(), saveTodayOrder: vi.fn() },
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
vi.mock('@/queries/use-properties', () => ({ useProperties: () => ({ data: [{ id: 'p1', name: 'Villa Test' }], isSuccess: true }) }));
const threads = vi.hoisted(() => ({ value: { data: { items: [] }, isLoading: false, isError: false } }));
vi.mock('@/queries/use-message-hub', () => ({ useMessageHubThreads: () => threads.value }));
const navCounts = vi.hoisted(() => ({ value: {} as Record<string, number> }));
vi.mock('@/hooks/use-nav-counts', () => ({ useNavCounts: () => navCounts.value }));
const activities = vi.hoisted(() => ({ items: [] as object[] }));
vi.mock('@/queries/internalActivities', () => ({ useActivities: () => ({ data: activities.items, isLoading: false, isError: false }) }));
const approvals = vi.hoisted(() => ({ items: [] as { id: string }[] }));
vi.mock('@/queries/approvalQueue', () => ({ usePendingApprovals: () => ({ data: approvals.items }) }));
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
          {flags.dashboardTodayCards
            ? <AppShellContext.Provider value={{ contextKey: 'short-rent', viewKey: 'test' }}><DashboardPage /></AppShellContext.Provider>
            : <DashboardPage />}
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
    vi.mocked(hostAutomationsApi.list).mockResolvedValue([]);
    vi.mocked(hostAutomationsApi.following).mockResolvedValue([]);
    vi.mocked(hostAutomationsApi.workLog).mockResolvedValue({ today: { people: 0, casaZen: 0 }, lastMonth: [] });
    vi.mocked(hostAutomationsApi.todayOrder).mockResolvedValue({ order: null });
    vi.mocked(hostAutomationsApi.saveTodayOrder).mockReset().mockImplementation(async (order) => ({ order }));
    vi.mocked(dashboardApi.getOverview).mockResolvedValue(overview);
    vi.mocked(calendarApi.getHostCalendar).mockClear().mockResolvedValue(calendar);
  });
  afterEach(() => {
    vi.useRealTimers();
    screenSize.phone = false;
    approvals.items = [];
    activities.items = [];
    navCounts.value = {};
    threads.value = { data: { items: [] }, isLoading: false, isError: false };
  });

  const PLANNER = { dashboardQueues: true, dashboardPlanner: true } as const;

  it('shows only what is due today, and the rest after one tap', async () => {
    renderHome(PLANNER);

    const item = await screen.findByTestId('home-work-item');
    expect(await within(item).findByText('VTS Villa Test · 2 ospiti · TEST-arr, Airbnb · 18–21 dic · arriva oggi')).toBeInTheDocument();
    expect(within(item).getByTestId('home-work-note')).toHaveTextContent('Entro oggi alle 17:30');
    expect(screen.getByRole('heading', { name: /Da fare oggi/ })).toBeInTheDocument();
    expect(screen.queryByText(/Moreau Test/)).not.toBeInTheDocument();

    const later = screen.getByRole('button', { name: "Un'altra attività più avanti" });
    fireEvent.click(later);
    expect(later).toHaveAttribute('aria-expanded', 'true');
    expect(within(screen.getByTestId('home-work-later')).getByText(/Alloggiati Web da inviare: Moreau Test/)).toBeInTheDocument();
  });

  it('takes everything else off the page and keeps the actions in the menu', async () => {
    renderHome({ ...PLANNER, stayJourney: true });
    vi.mocked(stayJourneyApi.tasks).mockResolvedValue(stayTasks);

    await screen.findByTestId('home-work');
    for (const id of ['home-week', 'home-today', 'home-queues', 'home-filter', 'home-open-planner', 'home-create-booking', 'nav-section-select']) {
      expect(screen.queryByTestId(id)).not.toBeInTheDocument();
    }
    fireEvent.keyDown(screen.getByTestId('page-header-more'), { key: 'Enter' });
    const menu = await screen.findByRole('menu');
    expect(within(menu).getByRole('menuitem', { name: 'Nuova prenotazione' })).toHaveAttribute('href', '/app/short-rent/bookings/create');
    expect(within(menu).getByRole('menuitem', { name: 'Apri il planner' })).toHaveAttribute('href', '/app/short-rent/bookings/calendar');
    expect(within(menu).getByRole('menuitem', { name: 'Da fare' })).toHaveAttribute('href', '/app/short-rent/activities');
    expect(within(menu).getByRole('menuitem', { name: 'Da approvare' })).toHaveAttribute('href', '/app/short-rent/approval-queue');
  });

  it('links every page of the menu where something waits, and no other', async () => {
    approvals.items = [{ id: 'a' }, { id: 'b' }];
    navCounts.value = { paymentsToCollect: 3, compliance: 1, messages: 0 };
    renderHome({ ...PLANNER, unifiedNavigation: true });

    const links = within(await screen.findByTestId('home-work-links')).getAllByRole('link');
    expect(Object.fromEntries(links.map((link) => [link.textContent, link.getAttribute('href')]))).toEqual({
      'Da approvare · 2': '/app/short-rent/approval-queue',
      'Incassi · 3': '/app/short-rent/payments',
      'Adempimenti · 1': '/app/short-rent/compliance',
    });
  });

  it('lists the work of the other pages, each leading to its page, and never the same work twice', async () => {
    const activity = (id: string, activityType: string, action: string, extra: object = {}) =>
      ({ id, activityType, action, entityType: 'PropertyPeriod:2026-11', entityId: 'p1', propertyId: 'p1', dueAt: '2026-12-18T00:00:00Z', urgency: 'High', reason: null, createdAt: '2026-12-01T00:00:00Z', ...extra });
    activities.items = [
      activity('istat', 'IstatDeadline', 'UploadIstatProof'),
      activity('same', 'CheckInPending', 'StartCheckIn', { entityType: 'Booking', entityId: 'arr' }),
      activity('slow', 'OwnerDocumentExpiring', 'Unknown', { urgency: 'Low', dueAt: '2027-01-20T00:00:00Z' }),
    ];
    renderHome(PLANNER);

    await screen.findByTestId('home-work');
    await waitFor(() => expect(screen.getAllByTestId('home-work-item')).toHaveLength(2));
    const istat = screen.getAllByTestId('home-work-item').find((item) => item.textContent?.includes('novembre 2026'))!;
    expect(istat).toHaveAttribute('data-group', 'now');
    expect(within(istat).getByRole('link', { name: /Carica la prova/ })).toHaveAttribute('href', '/app/short-rent/alloggiati/reports?property=p1&period=2026-11&kind=IstatProof&upload=1&guide=istat');
    expect(screen.getByTestId('home-work-later-toggle')).toHaveTextContent('Altre 2 attività più avanti');
  });

  it('keeps apart the overlaps of two bookings and offers no button for work without a page', async () => {
    const overlap = (id: string) => ({ id: `overlap-${id}`, activityType: 'BookingOverlap', action: 'ReviewBooking', entityType: 'Booking', entityId: id, propertyId: 'p1', dueAt: '2026-12-18T09:00:00Z', urgency: 'High', reason: null, createdAt: '2026-12-01T00:00:00Z' });
    vi.mocked(dashboardApi.getToday).mockResolvedValue({
      ...today,
      todo: { count: 1, items: [{ action: 'ResolveCalendarConflict', priority: 1, dueAt: '2026-12-18T09:00:00Z', label: 'Ospite arr', propertyId: 'p1', propertyName: 'Villa Test', bookingId: 'arr', serviceRequestId: null, missing: [] }] },
    });
    activities.items = [overlap('arr'), overlap('other'), { ...overlap('rate'), id: 'rate', activityType: 'OwnerDocumentExpiring', action: 'RenewOwnerDocument', entityType: 'OwnerDocument', entityId: 'd1' }];
    renderHome(PLANNER);

    await screen.findByTestId('home-work');
    await waitFor(() => expect(screen.getAllByTestId('home-work-item')).toHaveLength(3));
    const links = screen.getAllByTestId('home-work-item').map((item) => within(item).queryByRole('link')?.getAttribute('href') ?? null);
    expect(links.filter((href) => href?.includes('focus=other'))).toHaveLength(1);
    expect(links.filter((href) => href === null)).toHaveLength(1);
    expect(links.some((href) => href?.startsWith('/app/short-rent/activities'))).toBe(false);
  });

  it.each([['High', '2026-12-18T14:00:00Z'], ['Low', null], ['Medium', '2026-12-23T14:00:00Z']])('lists the cleaning of an ended stay once, as work of today (urgency %s)', async (urgency, dueAt) => {
    vi.mocked(dashboardApi.getToday).mockResolvedValue({
      ...today,
      todo: { count: 1, items: [{ action: 'ConfirmPropertyReady', priority: 1, dueAt: null, label: 'Ospite arr', propertyId: 'p1', propertyName: 'Villa Test', bookingId: 'arr', serviceRequestId: null, missing: [] }] },
    });
    activities.items = [{ id: 'clean', activityType: 'CleaningDue', action: 'CompleteCheckOut', entityType: 'Booking', entityId: 'arr', propertyId: 'p1', dueAt, urgency, reason: null, createdAt: '2026-12-01T00:00:00Z' }];
    renderHome(PLANNER);

    await screen.findByTestId('home-work');
    await waitFor(() => expect(screen.getAllByRole('link', { name: /Gestisci la pulizia/ })).toHaveLength(1));
    const rows = screen.getAllByTestId('home-work-item');
    expect(rows).toHaveLength(1);
    expect(['now', 'today']).toContain(rows[0].getAttribute('data-group'));
  });

  it('says there is nothing to do today only when everything has loaded', async () => {
    vi.mocked(dashboardApi.getToday).mockResolvedValue({ ...today, todo: { count: 0, items: [] } });
    const { unmount } = renderHome(PLANNER);
    expect(await screen.findByTestId('home-work-empty')).toHaveTextContent('Per oggi non hai niente da fare.');
    unmount();

    threads.value = { ...threads.value, isError: true };
    renderHome(PLANNER);
    expect(await screen.findByTestId('home-work-incomplete')).toBeInTheDocument();
    expect(screen.getByTestId('home-work-retry')).toBeInTheDocument();
    expect(screen.queryByTestId('home-work-empty')).not.toBeInTheDocument();
  });

  it('lists a blocked arrival of today even while the check-in is up to the guest', async () => {
    const blocked = stayTask({ id: 'checkin:guest', bookingId: 'guest', guestName: 'Ospite bloccato', actor: 'Guest', arrivalBlocked: true });
    vi.mocked(stayJourneyApi.tasks).mockImplementation((query) => Promise.resolve(query.who === 'me' ? { ...stayTasks, days: [] } : { ...stayTasks, days: [{ day: TODAY, tasks: [blocked] }] }));
    renderHome({ ...PLANNER, stayJourney: true });

    expect(await screen.findByText(/Ospite bloccato/)).toBeInTheDocument();
    expect(screen.getAllByTestId('home-work-item')[0]).toHaveAttribute('data-group', 'now');
  });

  it.each([true, false])('opens what a line is about in a sheet (phone: %s)', async (phone) => {
    screenSize.phone = phone;
    renderHome(PLANNER);

    fireEvent.click(await screen.findByRole('button', { name: /Completa i dati dell'ospite Ospite arr.*arriva oggi/ }));

    const sheet = await screen.findByTestId('home-work-sheet');
    expect(sheet).toHaveAttribute('data-sheet-side', phone ? 'bottom' : 'right');
    expect(within(sheet).getByTestId('home-work-why')).toHaveTextContent("Servono i dati dell'ospite per la schedina Alloggiati.");
    expect(sheet).toHaveTextContent('TEST-arr · Airbnb');
    expect(sheet).toHaveTextContent('Ospite arr · 2 ospiti');
    expect(within(sheet).getByTestId('home-work-status')).toHaveTextContent('Pagata');
    expect(within(sheet).getByTestId('home-work-open-planner')).toHaveAttribute('href', '/app/short-rent/bookings/calendar?view=timeline&from=2026-12-18&focus=arr');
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

    const balance = (await screen.findAllByTestId('home-work-item')).find((item) => item.textContent?.includes('Incassa 120,00'))!;
    expect(balance).toHaveAttribute('data-group', 'now');
    expect(within(balance).getByTestId('home-work-note')).toHaveTextContent('Scaduto');
    expect(within(balance).getByRole('link', { name: /Registra incasso/ })).toHaveAttribute('href', '/app/short-rent/bookings/dep?tab=payment&record=1&guide=balance');
  });

  it('with the stay journey lists its tasks once, opens their task panel and assigns the cleaning from its details', async () => {
    vi.mocked(stayJourneyApi.tasks).mockResolvedValue(stayTasks);
    renderHome({ dashboardQueues: true, dashboardPlanner: true, stayJourney: true });

    const dueToday = await screen.findByTestId('home-work');
    await within(dueToday).findByText('Sollecita il check-in di Ospite arr');
    expect(screen.queryByRole('button', { name: /Completa i dati dell'ospite Ospite arr/ })).not.toBeInTheDocument();
    expect(screen.queryByTestId('stay-today-card')).not.toBeInTheDocument();

    fireEvent.click(within(dueToday).getByRole('button', { name: /Assegna la pulizia dopo Ospite arr/ }));
    const context = await screen.findByTestId('home-work-context');
    expect(within(context).getByTestId('home-work-why')).toHaveTextContent('Nessuno pulisce dopo la partenza');
    expect(within(context).getByRole('link', { name: /Assegna/ })).toHaveAttribute('href', '/app/short-rent/interventions/request?propertyId=p1&bookingId=arr&type=cleaning&guide=cleaningAssign');

    fireEvent.keyDown(context, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByTestId('home-work-context')).not.toBeInTheDocument());

    fireEvent.click(within(dueToday).getByRole('button', { name: /^Sollecita:/ }));
    const panel = await screen.findByTestId('stay-task-panel');
    expect(within(panel).getByTestId('task-body')).toHaveTextContent('body checkin');
  });

  it('says the time of the arrival when the booking has one', async () => {
    vi.mocked(calendarApi.getHostCalendar).mockResolvedValue({
      ...calendar,
      items: calendar.items.map((item) => (item.id === 'arr' ? { ...item, expectedArrivalTime: '15:30:00' } : item)),
    });
    renderHome({ dashboardQueues: true, dashboardPlanner: true });

    expect(await screen.findByText('VTS Villa Test · 2 ospiti · TEST-arr, Airbnb · 18–21 dic · arriva oggi alle 15:30')).toBeInTheDocument();
  });

  describe('as cards', () => {
    const CARDS = { ...PLANNER, stayJourney: true, dashboardCleaningAssign: true, dashboardTodayCards: true, routines: true } as const;
    const twoTasks: StayTaskList = {
      ...stayTasks,
      days: [{ day: TODAY, tasks: [
        stayTask({ id: 'payment:tor', type: 'payment', bookingId: 'tor', guestName: 'Moreau Test', propertyId: 'p2', arrival: '2026-12-20', dueAt: '2026-12-18T09:00:00Z', text: 'Manca il saldo' }),
        stayTask({ id: 'cleaning:arr', type: 'cleaning', dueAt: '2026-12-18T20:00:00Z', text: 'Nessuno pulisce prima di questo arrivo' }),
      ] }],
    };
    beforeEach(() => {
      vi.mocked(stayJourneyApi.tasks).mockResolvedValue(twoTasks);
      useUiStore.setState({ workspaceViews: {} });
      useAutomationStore.setState({ request: null });
    });
    const titles = () => screen.getAllByTestId('home-work-item').map((card) => within(card).getByRole('heading').textContent);

    it('counts the work in the title and starts from who is at the door, before what is due earlier', async () => {
      renderHome(CARDS);
      expect(await screen.findByRole('heading', { level: 1, name: /Oggi hai \d+ cose da fare/ })).toBeInTheDocument();
      await waitFor(() => expect(titles().length).toBeGreaterThan(1));
      const cards = screen.getAllByTestId('home-work-item');
      expect(cards[0]).toHaveAttribute('data-first');
      expect(cards[0]).toHaveTextContent('Ospite arr');
      expect(cards.at(-1)).toHaveTextContent('Moreau Test');
    });

    it('moves a group with the buttons and keeps the order with the person on the server', async () => {
      renderHome(CARDS);
      fireEvent.click(await screen.findByTestId('home-order'));
      expect(within(screen.getByTestId('work-order-law')).queryByRole('button')).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Sposta su: Soldi' }));
      await waitFor(() => expect(hostAutomationsApi.saveTodayOrder).toHaveBeenLastCalledWith(['answers', 'money', 'homes', 'rest']));
      fireEvent.click(screen.getByRole('button', { name: 'Ordine consigliato' }));
      await waitFor(() => expect(hostAutomationsApi.saveTodayOrder).toHaveBeenLastCalledWith(['answers', 'homes', 'money', 'rest']));
      expect(useUiStore.getState().workspaceViews.test?.workOrder).toBeUndefined();
    });

    it('moves the order left on this device to the server once, and drops it when the server has one', async () => {
      useUiStore.getState().updateWorkspaceView('test', (view) => ({ ...view, workOrder: ['arrivals', 'law', 'money', 'answers', 'homes', 'rest'] }));
      renderHome(CARDS);
      await waitFor(() => expect(hostAutomationsApi.saveTodayOrder).toHaveBeenCalledWith(['money', 'answers', 'homes', 'rest']));
      await waitFor(() => expect(useUiStore.getState().workspaceViews.test?.workOrder).toBeUndefined());
      expect(hostAutomationsApi.saveTodayOrder).toHaveBeenCalledTimes(1);
    });

    it('counts what people closed today, apart from what CasaZen did', async () => {
      vi.mocked(hostAutomationsApi.workLog).mockResolvedValue({ today: { people: 3, casaZen: 2 }, lastMonth: [] });
      renderHome(CARDS);
      expect(await screen.findByRole('progressbar', { name: 'Avanzamento di oggi' })).toHaveAttribute('aria-valuenow', '3');
      expect(screen.getByTestId('today-progress')).toHaveTextContent(/3 di \d+ fatte oggi · Più 2 fatte da CasaZen/);
    });

    it('opens the automation of the card already filled in, and the details of the work', async () => {
      renderHome(CARDS);
      const cleaning = await waitFor(() => {
        const card = screen.getAllByTestId('home-work-item').find((candidate) => candidate.textContent?.includes('Nessuno pulisce'));
        expect(card).toBeDefined();
        return card!;
      });
      expect(within(cleaning).getByTestId('home-work-cleaning-assign')).toBeInTheDocument();
      fireEvent.click(within(cleaning).getByTestId('card-automate'));
      expect(useAutomationStore.getState().request).toMatchObject({ kind: 'cleaning', propertyId: 'p1' });
      fireEvent.click(within(cleaning).getByTestId('home-work-details'));
      expect(await screen.findByTestId('home-work-context')).toBeInTheDocument();
    });

    it('says the day is done and offers what comes next', async () => {
      vi.mocked(stayJourneyApi.tasks).mockResolvedValue({ ...stayTasks, days: [] });
      vi.mocked(dashboardApi.getToday).mockResolvedValue({ ...today, todo: { count: 1, items: [today.todo.items[1]] } });
      renderHome(CARDS);
      expect(await screen.findByRole('heading', { level: 1, name: 'Oggi hai finito.' })).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Vedi le prossime' }));
      expect(screen.getByTestId('home-work-later')).toHaveTextContent('Moreau Test');
    });
  });
});
