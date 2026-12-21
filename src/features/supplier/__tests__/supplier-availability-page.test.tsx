import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import { useCalendarSyncStatus, useSyncSupplierCalendarNow, useDecideFreeEvent, usePendingFreeEvents, useSupplierAgendaCalendar, useSupplierConflicts, useSupplierHours, useUpdateSupplierAvailability } from '@/queries/supplier/use-calendar';
import { LATE_EVENING_UTC, NOON_UTC, freezeClock, withBrowserTimeZone } from '@/test/clock';
import type { SupplierAgendaCalendar } from '@/types/supplier';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { SupplierAvailabilityPage } from '../supplier-availability-page';

const openDrawer = vi.fn(() => true);
vi.mock('@/components/shared/detail-drawer/use-detail-drawer', () => ({ useDetailDrawer: () => ({ open: openDrawer }) }));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/queries/supplier/use-calendar', () => ({
  useCalendarSyncStatus: vi.fn(),
  useSyncSupplierCalendarNow: vi.fn(),
  useDecideFreeEvent: vi.fn(),
  usePendingFreeEvents: vi.fn(),
  useSupplierAgendaCalendar: vi.fn(),
  useSupplierConflicts: vi.fn(),
  useSupplierHours: vi.fn(),
  useSaveSupplierHours: vi.fn(() => ({ mutateAsync: vi.fn(), isPending: false })),
  useUpdateSupplierAvailability: vi.fn()
}));

const mutateAsync = vi.fn();
const startSync = vi.fn();

function mockFreeEvents(pendingCount = 0, items: unknown[] = [], extra: Record<string, unknown> = {}) {
  vi.mocked(usePendingFreeEvents).mockReturnValue({
    data: { items, pendingCount },
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
    ...extra,
  } as unknown as ReturnType<typeof usePendingFreeEvents>);
  vi.mocked(useDecideFreeEvent).mockReturnValue({
    mutateAsync: vi.fn(),
    isPending: false,
  } as unknown as ReturnType<typeof useDecideFreeEvent>);
  vi.mocked(useCalendarSyncStatus).mockReturnValue({
    data: { calendarSyncType: 'ICalFeed', lastSyncStatus: 'Success' },
  } as unknown as ReturnType<typeof useCalendarSyncStatus>);
}

function emptyAgenda(from: string, to: string): SupplierAgendaCalendar {
  return {
    from,
    to,
    timeZone: 'Europe/Rome',
    workingHours: [
      { weekday: 'Monday', bands: [{ startMinute: 540, endMinute: 1080 }] },
      { weekday: 'Tuesday', bands: [{ startMinute: 540, endMinute: 1080 }] },
      { weekday: 'Wednesday', bands: [{ startMinute: 540, endMinute: 1080 }] },
      { weekday: 'Thursday', bands: [{ startMinute: 540, endMinute: 1080 }] },
      { weekday: 'Friday', bands: [{ startMinute: 540, endMinute: 1080 }] },
      { weekday: 'Saturday', bands: [] },
      { weekday: 'Sunday', bands: [] },
    ],
    closedDays: [],
    timeOff: [],
    blocks: [],
    requests: [],
  };
}

function mockAgenda(agenda: SupplierAgendaCalendar) {
  vi.mocked(useSupplierAgendaCalendar).mockReturnValue({
    data: agenda,
    isLoading: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
  } as unknown as ReturnType<typeof useSupplierAgendaCalendar>);
  vi.mocked(useSupplierHours).mockReturnValue({
    data: { days: agenda.workingHours, configuredAt: '2026-09-01T10:00:00Z' },
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  } as unknown as ReturnType<typeof useSupplierHours>);
}

function renderPage(search = '') {
  return render(
    <MemoryRouter initialEntries={[`/app/supplier/availability${search}`]}>
      <SupplierAvailabilityPage />
    </MemoryRouter>,
  );
}

describe('SupplierAvailabilityPage today (QA-CLOCK-FE)', () => {
  withBrowserTimeZone('America/New_York');

  beforeEach(async () => {
    vi.clearAllMocks();
    await i18n.changeLanguage('it');
    mutateAsync.mockResolvedValue({ updated: 1 });
    mockFreeEvents();
    vi.mocked(useSyncSupplierCalendarNow).mockReturnValue({
      mutateAsync: startSync,
      isPending: false,
    } as unknown as ReturnType<typeof useSyncSupplierCalendarNow>);
    vi.mocked(useSupplierConflicts).mockReturnValue({
      data: { from: '2026-09-24', to: '2026-10-24', timeZone: 'Europe/Rome', items: [], total: 0, truncated: false, limit: 200 },
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useSupplierConflicts>);
    vi.mocked(useUpdateSupplierAvailability).mockReturnValue({
      mutateAsync,
      isPending: false,
    } as unknown as ReturnType<typeof useUpdateSupplierAvailability>);
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('shows the last import in Rome time and starts a manual sync without exposing the feed', () => {
    mockAgenda(emptyAgenda('2026-09-25', '2026-09-25'));
    vi.mocked(useCalendarSyncStatus).mockReturnValue({
      data: { calendarSyncType: 'ICalFeed', lastSyncStatus: 'Success', calendarLastSyncAt: '2026-09-25T08:00:00Z', icalFeedUrl: 'https://private.test/feed' },
    } as ReturnType<typeof useCalendarSyncStatus>);
    renderPage('?vista=giorno&data=2026-09-25');
    expect(screen.getByText('Importazione completata')).toHaveTextContent('10:00');
    expect(screen.queryByText(/private.test/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Sincronizza ora' }));
    expect(startSync).toHaveBeenCalledOnce();
  });

  it.each([
    ['None', 'None', 'Importazione non configurata'],
    ['ICalFeed', 'None', 'In attesa della prima sincronizzazione'],
    ['ICalFeed', 'Syncing', 'Sincronizzazione in corso…'],
    ['ICalFeed', 'Failure', 'Errore durante la sincronizzazione'],
  ])('shows %s / %s without claiming success', (calendarSyncType, lastSyncStatus, label) => {
    mockAgenda(emptyAgenda('2026-09-25', '2026-09-25'));
    vi.mocked(useCalendarSyncStatus).mockReturnValue({
      data: { calendarSyncType, lastSyncStatus, calendarLastSyncAt: '2026-09-25T08:00:00Z' },
    } as ReturnType<typeof useCalendarSyncStatus>);
    renderPage('?vista=giorno&data=2026-09-25');
    expect(screen.getByText(label)).toBeVisible();
    expect(screen.queryByText('Importazione completata')).toBeNull();
    const button = screen.queryByRole('button', { name: 'Sincronizza ora' });
    if (calendarSyncType === 'None') {
      expect(button).toBeNull();
      expect(screen.getByRole('link', { name: 'Collega calendario' })).toHaveAttribute('href', '/app/supplier/calendar');
    } else if (lastSyncStatus === 'Syncing') {
      expect(button).toBeDisabled();
    } else {
      expect(button).toBeEnabled();
    }
  });

  it('offers a retry instead of showing cached success after a failed status check', () => {
    mockAgenda(emptyAgenda('2026-09-25', '2026-09-25'));
    const refetch = vi.fn();
    vi.mocked(useCalendarSyncStatus).mockReturnValue({
      isError: true, refetch, data: { calendarSyncType: 'ICalFeed', lastSyncStatus: 'Success' },
    } as unknown as ReturnType<typeof useCalendarSyncStatus>);
    renderPage('?vista=giorno&data=2026-09-25');
    expect(screen.queryByText('Importazione completata')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: i18n.t('supplier.retry') }));
    expect(refetch).toHaveBeenCalledOnce();
  });

  it('SupplierAvailabilityPage_At2330UtcOf24September_StartsFromTodayInRome', async () => {
    freezeClock(LATE_EVENING_UTC);
    const agenda = emptyAgenda('2026-09-25', '2026-09-25');
    agenda.closedDays = [{ date: '2026-09-25', source: 'Manual' }];
    mockAgenda(agenda);

    renderPage('?vista=giorno');

    expect(useSupplierAgendaCalendar).toHaveBeenCalledWith('2026-09-25', '2026-09-25');
    expect(screen.getByTestId('availability-2026-09-25')).toHaveTextContent(i18n.t('supplier.agenda.state.closed'));
    expect(screen.getByTestId('availability-hours-2026-09-25')).toHaveTextContent('09:00–18:00');

    fireEvent.click(screen.getByRole('button', { name: i18n.t('supplier.agenda.reopen') }));

    await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(1));
    expect(mutateAsync).toHaveBeenCalledWith([{ date: '2026-09-25', available: true }]);
  });

  it('SupplierAvailabilityPage_AtNoonUtc_ShowsTheWeekOfTheSameDate', () => {
    freezeClock(NOON_UTC);
    mockAgenda(emptyAgenda('2026-09-21', '2026-09-27'));

    renderPage();

    expect(useSupplierAgendaCalendar).toHaveBeenCalledWith('2026-09-21', '2026-09-27');
    expect(screen.getByTestId('availability-2026-09-21')).toBeInTheDocument();
    expect(screen.getByTestId('availability-2026-09-27')).toBeInTheDocument();
    expect(screen.getByTestId('availability-hours-2026-09-24')).toHaveTextContent('09:00–18:00');
  });

  it('SupplierAvailabilityPage_LoadFails_ShowsAnErrorWithRetryNotAnEmptyAgenda', () => {
    freezeClock(NOON_UTC);
    const refetch = vi.fn();
    vi.mocked(useSupplierAgendaCalendar).mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      error: new Error('boom'),
      refetch,
    } as unknown as ReturnType<typeof useSupplierAgendaCalendar>);
    vi.mocked(useSupplierHours).mockReturnValue({
      data: undefined,
      isLoading: true,
      isError: false,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof useSupplierHours>);

    renderPage();

    expect(screen.getByTestId('supplier-availability-error')).toHaveTextContent(i18n.t('supplier.availabilityLoadError'));
    expect(screen.queryByTestId('availability-2026-09-24')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: i18n.t('shared.errorState.retry') }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('SupplierAvailabilityPage_CalendarBusyDay_ShowsEventAndClosedByCalendar', () => {
    freezeClock(NOON_UTC);
    const agenda = emptyAgenda('2026-09-25', '2026-09-25');
    agenda.closedDays = [{ date: '2026-09-25', source: 'ICalFeed' }];
    agenda.blocks = [
      {
        id: 'b1',
        kind: 'External',
        source: 'ICalFeed',
        startUtc: '2026-09-24T22:00:00Z',
        endUtc: '2026-09-25T22:00:00Z',
        label: 'busy - TEST',
        createdAt: '2026-09-24T10:00:00Z',
      },
    ];
    mockAgenda(agenda);

    renderPage('?vista=giorno&data=2026-09-25');

    expect(screen.getByTestId('availability-2026-09-25')).toHaveTextContent(i18n.t('supplier.agenda.state.closedByCalendar'));
    expect(screen.getByTestId('availability-events-2026-09-25')).toHaveTextContent('busy - TEST');
    expect(screen.getByTestId('availability-event-calendar')).toHaveTextContent(i18n.t('supplier.allDay'));
  });

  it('SupplierAvailabilityPage_PendingFreeEvent_LabelsTheHeldDaysAndShowsTheBanner', () => {
    freezeClock(NOON_UTC);
    mockAgenda(emptyAgenda('2026-09-21', '2026-09-27'));
    mockFreeEvents(1, [
      {
        id: 'fe1',
        summary: 'Compleanno TEST',
        isAllDay: true,
        recurring: false,
        occurrences: 1,
        nextStartUtc: '2026-09-24T22:00:00Z',
        nextEndUtc: '2026-09-25T22:00:00Z',
        firstSeenAt: '2026-09-24T10:00:00Z',
      },
    ]);

    renderPage();

    expect(screen.getByTestId('free-events-banner')).toBeInTheDocument();
    expect(screen.getByTestId('availability-pending-2026-09-25')).toHaveTextContent(i18n.t('supplier.freeEventPendingBadge'));
    expect(screen.queryByTestId('availability-pending-2026-09-24')).not.toBeInTheDocument();
    expect(screen.queryByTestId('availability-pending-2026-09-26')).not.toBeInTheDocument();
  });

  it('SupplierAvailabilityPage_NoPendingFreeEvents_ShowsNoBannerNorLabels', () => {
    freezeClock(NOON_UTC);
    mockAgenda(emptyAgenda('2026-09-21', '2026-09-27'));

    renderPage();

    expect(screen.queryByTestId('free-events-banner')).not.toBeInTheDocument();
    expect(screen.queryByText(i18n.t('supplier.freeEventPendingBadge'))).not.toBeInTheDocument();
  });

  it('SupplierAvailabilityPage_FreeEventsLoadFails_ShowsTheErrorStateWithRetryAndKeepsTheAgenda', () => {
    freezeClock(NOON_UTC);
    mockAgenda(emptyAgenda('2026-09-21', '2026-09-27'));
    const refetch = vi.fn();
    mockFreeEvents(0, [], { data: undefined, isError: true, refetch });

    renderPage();

    // The error state of the app: announced as an alert, with what failed and the retry (not a warning with a button of its own).
    expect(screen.getByTestId('free-events-error')).toHaveTextContent(i18n.t('supplier.freeEventsLoadError'));
    expect(screen.getByTestId('free-events-error')).toHaveAttribute('role', 'alert');
    expect(screen.getByTestId('availability-2026-09-24')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: i18n.t('supplier.retry') }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });
});

describe('SupplierAvailabilityPage with the portal layout (board 61)', () => {
  withBrowserTimeZone('Europe/Rome');

  beforeEach(async () => {
    vi.clearAllMocks();
    await i18n.changeLanguage('it');
    mockFreeEvents();
    vi.mocked(useSyncSupplierCalendarNow).mockReturnValue({ mutateAsync: startSync, isPending: false } as unknown as ReturnType<typeof useSyncSupplierCalendarNow>);
    vi.mocked(useSupplierConflicts).mockReturnValue({
      data: { from: '2026-09-24', to: '2026-10-24', timeZone: 'Europe/Rome', items: [], total: 0, truncated: false, limit: 200 },
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useSupplierConflicts>);
    vi.mocked(useUpdateSupplierAvailability).mockReturnValue({ mutateAsync, isPending: false } as unknown as ReturnType<typeof useUpdateSupplierAvailability>);
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  function renderWithLayout(search = '') {
    return render(
      <MemoryRouter initialEntries={[`/app/supplier/availability${search}`]}>
        <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, supplierPortalLayout: true }, isLoading: false }}>
          <SupplierAvailabilityPage />
        </FeatureFlagsContext.Provider>
      </MemoryRouter>,
    );
  }

  function weekWithRequests() {
    const agenda = emptyAgenda('2026-09-21', '2026-09-27');
    agenda.requests = [
      { id: 'r-job', date: '2026-09-22', startUtc: '2026-09-22T07:00:00Z', endUtc: '2026-09-22T09:00:00Z', status: 'PresoInCarico', category: 'Cleaning', serviceName: 'Pulizia TEST', clientLabel: 'Agenzia Demo' },
      { id: 'r-new', date: '2026-09-23', startUtc: '2026-09-23T13:00:00Z', endUtc: '2026-09-23T14:00:00Z', status: 'Richiesto', category: 'Cleaning', serviceName: 'Biancheria TEST' },
    ];
    return agenda;
  }

  it('SupplierAvailabilityPage_Layout_ShowsTheTitleOfTheMenuAndTheHourGridWithItsLegend', () => {
    freezeClock(NOON_UTC);
    mockAgenda(weekWithRequests());

    renderWithLayout();

    expect(screen.getByRole('heading', { level: 1, name: i18n.t('nav.supplierAvailability') })).toBeInTheDocument();
    const grid = screen.getByTestId('agenda-hour-grid');
    expect(grid).toHaveTextContent('08:00');
    expect(grid).toHaveTextContent('18:00');
    expect(screen.getByTestId('agenda-grid-event-job')).toHaveTextContent('Pulizia TEST');
    expect(screen.getByTestId('agenda-grid-event-request')).toHaveTextContent('Biancheria TEST');
    expect(screen.getByTestId('agenda-grid-legend')).toHaveTextContent(i18n.t('supplier.agenda.grid.kinds.request'));
    expect(screen.getByTestId('supplier-availability-side')).toContainElement(screen.getByTestId('supplier-weekly-hours'));
  });

  it('SupplierAvailabilityPage_Layout_OpensTheJobInTheDrawerWithoutLeavingTheWeek', () => {
    freezeClock(NOON_UTC);
    mockAgenda(weekWithRequests());

    renderWithLayout();
    fireEvent.click(screen.getByTestId('agenda-grid-event-job'));

    expect(openDrawer).toHaveBeenCalledWith('supplier-request', 'r-job');
    expect(screen.getByTestId('agenda-hour-grid')).toBeInTheDocument();
  });

  it('SupplierAvailabilityPage_Layout_EditsTheHoursInThePanelAndCountsTheChanges', async () => {
    freezeClock(NOON_UTC);
    mockAgenda(weekWithRequests());

    renderWithLayout();
    fireEvent.click(screen.getByTestId('supplier-availability-edit-hours'));

    const panel = await screen.findByTestId('supplier-hours-panel');
    expect(panel).toContainElement(screen.getByTestId('supplier-hours-save'));
    expect(screen.getByTestId('supplier-hours-changes')).toHaveTextContent(i18n.t('supplier.settingsFrame.saveBar.saved'));
    fireEvent.click(screen.getByRole('checkbox', { name: i18n.t('supplier.weekday.Saturday') }));
    expect(screen.getByTestId('supplier-hours-changes')).toHaveTextContent(i18n.t('supplier.agenda.hours.unsaved', { count: 1 }));
    expect(screen.getByTestId('supplier-weekly-hours')).toBeInTheDocument();
  });
});
