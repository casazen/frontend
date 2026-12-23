import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { AxiosError, AxiosHeaders } from 'axios';
import { DashboardPage } from '../dashboard-page';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { DEFAULT_FEATURE_FLAGS, type FeatureFlags } from '@/config/feature-flags';
import { bookingCleaningApi } from '@/api/booking-cleaning.api';
import { calendarApi } from '@/api/calendar.api';
import { dashboardApi } from '@/api/dashboard.api';
import { stayJourneyApi } from '@/api/stay-journey.api';
import i18n from '@/i18n/config';
import type { BookingCleaningOptions } from '@/types/booking-cleaning.types';
import type { DashboardOverview, DashboardToday } from '@/types/dashboard.types';
import type { StayTask, StayTaskList } from '@/types/stay-journey.types';

vi.mock('@/api/dashboard.api', () => ({
  dashboardApi: { getToday: vi.fn(), getOverview: vi.fn(), getIcalFeeds: vi.fn().mockResolvedValue([]) },
}));
vi.mock('@/api/stay-journey.api', () => ({ stayJourneyApi: { tasks: vi.fn(), journey: vi.fn(), remindCheckIn: vi.fn() } }));
vi.mock('@/hooks/use-nav-counts', () => ({ useNavCounts: () => ({}) }));
vi.mock('@/queries/internalActivities', () => ({ useActivities: () => ({ data: [], isLoading: false, isError: false }) }));
vi.mock('@/api/booking-cleaning.api', () => ({ bookingCleaningApi: { options: vi.fn(), assign: vi.fn() } }));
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

const today: DashboardToday = {
  today: TODAY,
  arrivals: { count: 0, items: [] },
  departures: { count: 0, items: [] },
  approvals: { count: 0, items: [] },
  todo: { count: 0, items: [] },
  services: { count: 0, items: [] },
};

const overview = {
  period: { kind: 'Month', from: '2026-12-01', to: '2026-12-31', nights: 31 }, today: TODAY, propertyCount: 1,
  occupancy: { occupiedNights: 1, availableNights: 2, closedNights: 0, rate: 0.5, deltaPoints: 0 },
  revenue: { amount: 1, currency: 'EUR', stayCount: 1, deltaPercent: null }, upcoming: { count: 0, previousCount: 0, pendingApproval: 0 },
  nextArrivals: [], series: { unit: 'week', buckets: [] }, currency: 'EUR', currencies: ['EUR'],
} as DashboardOverview;

const cleaningTask: StayTask = {
  id: 'cleaning:dep', type: 'cleaning', bookingId: 'dep', bookingCode: 'TEST-dep', guestName: 'Jonas Test', propertyId: 'p1', propertyName: 'Villa Test',
  propertyShortCode: 'VTS', arrival: TODAY, dueAt: null, actor: 'Host', arrivalBlocked: false, text: 'Partenza, pulizia da assegnare', refId: null, canDecide: true,
};

const stayTasks: StayTaskList = {
  from: TODAY, to: '2026-12-31', counts: { all: 1, me: 1, guest: 0, byType: { cleaning: 1 } },
  days: [{ day: TODAY, tasks: [cleaningTask] }],
};

const options: BookingCleaningOptions = {
  bookingId: 'dep', propertyId: 'p1', checkOutDate: TODAY, cleaning: null,
  candidates: [
    { supplierOrgId: 's-default', name: 'Pulizie Lario Test', own: true, isDefault: true },
    { supplierOrgId: 's-own', name: 'Pulizie Rapide Test', own: true, isDefault: false },
    { supplierOrgId: 's-market', name: 'Servizi Casa Test', own: false, isDefault: false },
  ],
};

function problem(status: number, code: string) {
  return new AxiosError('failed', String(status), undefined, undefined, {
    status, statusText: '', headers: {}, config: { headers: new AxiosHeaders() }, data: { status, code },
  });
}

function renderHome(flags: Partial<FeatureFlags>) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, dashboardQueues: true, dashboardPlanner: true, stayJourney: true, ...flags }, isLoading: false }}>
        <MemoryRouter initialEntries={['/app/short-rent']}>
          <DashboardPage />
        </MemoryRouter>
      </FeatureFlagsContext.Provider>
    </QueryClientProvider>,
  );
}

async function assignButton() {
  const list = await screen.findByTestId('home-work');
  const item = (await within(list).findAllByTestId('home-work-item')).find((row) => row.textContent?.includes('Assegna la pulizia dopo Jonas Test'))!;
  return within(item).getByRole('button', { name: /^Assegna:/ });
}

describe('«Assegna» of a cleaning on the Cruscotto', () => {
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-18T08:00:00Z'));
    await i18n.changeLanguage('it');
    vi.mocked(dashboardApi.getToday).mockReset().mockResolvedValue(today);
    vi.mocked(dashboardApi.getOverview).mockResolvedValue(overview);
    vi.mocked(calendarApi.getHostCalendar).mockResolvedValue({
      today: TODAY, from: TODAY, to: '2026-12-24', timezone: 'Europe/Rome', utcOffsetMinutes: 60, propertiesTotal: 0, properties: [], items: [],
    });
    vi.mocked(stayJourneyApi.tasks).mockReset().mockResolvedValue(stayTasks);
    vi.mocked(bookingCleaningApi.options).mockReset().mockResolvedValue(options);
    vi.mocked(bookingCleaningApi.assign).mockReset();
  });
  afterEach(() => {
    vi.useRealTimers();
    screenSize.phone = false;
  });

  it('with the flag off opens the request of the cleaning filled in with the stay', async () => {
    renderHome({ dashboardCleaningAssign: false });

    const list = await screen.findByTestId('home-work');
    const link = await within(list).findByRole('link', { name: /^Assegna:/ });
    expect(link).toHaveAttribute('href', '/app/short-rent/interventions/request?propertyId=p1&bookingId=dep&type=cleaning&guide=cleaningAssign');
    expect(bookingCleaningApi.options).not.toHaveBeenCalled();
  });

  it('lists the cleaners in order with the default chosen, assigns with one click, says the outcome and reads the work again', async () => {
    vi.mocked(bookingCleaningApi.assign).mockResolvedValue({
      outcome: 'created', cleaning: { serviceRequestId: 'sr1', status: 'Inviato', supplierOrgId: 's-default', supplierName: 'Pulizie Lario Test' },
    });
    renderHome({ dashboardCleaningAssign: true });

    const trigger = await assignButton();
    expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');
    fireEvent.click(trigger);
    const dialog = await screen.findByRole('dialog', { name: 'Chi pulisce dopo la partenza' });
    const candidates = await within(dialog).findAllByTestId('cleaning-assign-candidate');
    expect(candidates.map((candidate) => candidate.textContent)).toEqual([
      'Pulizie Lario TestPredefinitoTuo fornitore', 'Pulizie Rapide TestTuo fornitore', 'Servizi Casa Test',
    ]);
    expect(within(candidates[0]).getByRole('radio')).toBeChecked();
    expect(bookingCleaningApi.options).toHaveBeenCalledWith('dep');

    const todayCalls = vi.mocked(dashboardApi.getToday).mock.calls.length;
    const taskCalls = vi.mocked(stayJourneyApi.tasks).mock.calls.length;
    fireEvent.click(within(dialog).getByRole('button', { name: 'Assegna a Pulizie Lario Test' }));

    expect(await within(dialog).findByTestId('cleaning-assign-outcome')).toHaveTextContent('Pulizia assegnata a Pulizie Lario Test.');
    expect(bookingCleaningApi.assign).toHaveBeenCalledWith('dep', 's-default');
    await waitFor(() => expect(vi.mocked(dashboardApi.getToday).mock.calls.length).toBeGreaterThan(todayCalls));
    await waitFor(() => expect(vi.mocked(stayJourneyApi.tasks).mock.calls.length).toBeGreaterThan(taskCalls));
  });

  it('assigns another cleaner when chosen', async () => {
    vi.mocked(bookingCleaningApi.assign).mockResolvedValue({
      outcome: 'reassigned', cleaning: { serviceRequestId: 'sr1', status: 'Inviato', supplierOrgId: 's-own', supplierName: 'Pulizie Rapide Test' },
    });
    renderHome({ dashboardCleaningAssign: true });

    fireEvent.click(await assignButton());
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(await within(dialog).findByRole('radio', { name: /Pulizie Rapide Test/ }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Assegna a Pulizie Rapide Test' }));

    expect(await within(dialog).findByTestId('cleaning-assign-outcome')).toHaveTextContent('Pulizia passata a Pulizie Rapide Test.');
    expect(bookingCleaningApi.assign).toHaveBeenCalledWith('dep', 's-own');
  });

  it.each([
    [409, 'booking_cleaning_already_assigned', 'La pulizia è già assegnata a un altro fornitore'],
    [422, 'booking_cleaning_stay_not_due', 'Questo soggiorno non ha ancora una pulizia da assegnare.'],
    [404, 'supplier_not_found', 'Questo fornitore non è più disponibile'],
  ])('shows a %i %s inline and keeps the dialog open', async (status, code, text) => {
    vi.mocked(bookingCleaningApi.assign).mockRejectedValue(problem(status, code));
    renderHome({ dashboardCleaningAssign: true });

    fireEvent.click(await assignButton());
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(await within(dialog).findByRole('button', { name: 'Assegna a Pulizie Lario Test' }));

    expect(await within(dialog).findByTestId('cleaning-assign-error')).toHaveTextContent(text);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('without cleaners leads to the interventions page', async () => {
    vi.mocked(bookingCleaningApi.options).mockResolvedValue({ ...options, candidates: [] });
    renderHome({ dashboardCleaningAssign: true });

    fireEvent.click(await assignButton());
    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByTestId('cleaning-assign-empty')).toHaveTextContent('Nessun fornitore di pulizia per questo immobile.');
    expect(within(dialog).getByRole('link', { name: /Apri Interventi/ })).toHaveAttribute('href', '/app/short-rent/interventions?bookingId=dep&guide=cleaningAssign');
  });

  it('closes with Esc and gives the focus back to «Assegna»', async () => {
    renderHome({ dashboardCleaningAssign: true });

    const trigger = await assignButton();
    fireEvent.click(trigger);
    const dialog = await screen.findByRole('dialog');
    await within(dialog).findAllByTestId('cleaning-assign-candidate');
    fireEvent.keyDown(dialog, { key: 'Escape' });

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it('on a phone opens a sheet from the bottom with the same choice', async () => {
    screenSize.phone = true;
    vi.mocked(bookingCleaningApi.assign).mockResolvedValue({
      outcome: 'unchanged', cleaning: { serviceRequestId: 'sr1', status: 'Inviato', supplierOrgId: 's-default', supplierName: 'Pulizie Lario Test' },
    });
    renderHome({ dashboardCleaningAssign: true });

    fireEvent.click(await assignButton());
    const sheet = await screen.findByRole('dialog', { name: 'Chi pulisce dopo la partenza' });
    fireEvent.click(await within(sheet).findByRole('button', { name: 'Assegna a Pulizie Lario Test' }));

    expect(await within(sheet).findByTestId('cleaning-assign-outcome')).toHaveTextContent('La pulizia era già assegnata a Pulizie Lario Test.');
  });
});
