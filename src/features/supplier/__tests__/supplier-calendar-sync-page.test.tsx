import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { AxiosError, AxiosHeaders, type AxiosResponse } from 'axios';
import { toast } from 'sonner';
import i18n from '@/i18n/config';
import { fetchCalendarSyncStatus, revokeSupplierCalendarExport, rotateSupplierCalendarExport, setIcalFeed, syncSupplierCalendarNow } from '@/services/supplier-api';
import type { CalendarSyncStatus } from '@/types/supplier';
import { supplierSyncRefetchInterval } from '@/queries/supplier/use-calendar';
import { SupplierCalendarSyncPage } from '../supplier-calendar-sync-page';

vi.mock('@/services/supplier-api');
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const FEED_URL = 'https://calendar.google.com/calendar/ical/x/basic.ics';

const syncing: CalendarSyncStatus = {
  calendarSyncType: 'ICalFeed',
  icalFeedUrl: FEED_URL,
  calendarLastSyncAt: null,
  lastSyncStatus: 'Syncing',
  calendarSyncErrorCode: null,
  calendarSyncError: null,
};

const synced: CalendarSyncStatus = { ...syncing, lastSyncStatus: 'Success', calendarLastSyncAt: '2026-09-25T08:00:00Z' };

const notLinked: CalendarSyncStatus = {
  calendarSyncType: 'None',
  icalFeedUrl: null,
  calendarLastSyncAt: null,
  lastSyncStatus: 'None',
  calendarSyncErrorCode: null,
  calendarSyncError: null,
};

function problem(status: number, code: string, detail: string): AxiosError {
  return new AxiosError('Request failed', 'ERR_BAD_REQUEST', undefined, undefined, {
    status,
    statusText: '',
    headers: {},
    config: { headers: new AxiosHeaders() },
    data: { status, title: 'One or more errors occurred.', code, detail },
  } as AxiosResponse);
}

let queryClient: QueryClient;

function renderPage() {
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <SupplierCalendarSyncPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('SupplierCalendarSyncPage (SU-15)', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await i18n.changeLanguage('it');
  });

  afterEach(() => {
    vi.useRealTimers();
    queryClient?.clear();
  });

  it('distinguishes an active subscription from its first read', async () => {
    vi.mocked(fetchCalendarSyncStatus)
      .mockResolvedValueOnce({ ...synced, exportEnabled: true })
      .mockResolvedValue({ ...synced, exportEnabled: true, exportReadAt: '2026-09-25T10:00:00Z' });
    renderPage();
    expect(await screen.findByText('Esportazione in attesa della prima lettura del link')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Verifica ultima lettura' }));
    expect(await screen.findByText(/Ultima lettura del link/)).toHaveTextContent('12:00');
  });

  it('render_SyncQueued_ShowsInProgressNeverSyncedAndPollsUntilTheJobHasRun', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.mocked(fetchCalendarSyncStatus).mockResolvedValueOnce(syncing).mockResolvedValue(synced);

    renderPage();

    expect(await screen.findByText('Sincronizzazione in corso…')).toBeInTheDocument();
    expect(screen.queryByText('Sincronizzato')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sincronizza ora' })).toBeDisabled();

    await act(() => vi.advanceTimersByTimeAsync(3_000));

    await waitFor(() => expect(screen.getByText('Sincronizzato')).toBeInTheDocument());
    expect(screen.queryByText('Sincronizzazione in corso…')).not.toBeInTheDocument();
    const reads = vi.mocked(fetchCalendarSyncStatus).mock.calls.length;
    await act(() => vi.advanceTimersByTimeAsync(30_000));
    expect(fetchCalendarSyncStatus).toHaveBeenCalledTimes(reads);
  });

  it('render_NotLinked_NamesTheCalendarsThatWork_WithTheirLogos', async () => {
    vi.mocked(fetchCalendarSyncStatus).mockResolvedValue(notLinked);

    renderPage();

    const apps = await screen.findByRole('list', { name: 'Calendari compatibili' });
    expect(within(apps).getAllByRole('listitem').map((app) => app.textContent)).toEqual(['Apple Calendar', 'Outlook', 'Google Calendar', 'Airbnb', 'Booking.com']);
    expect(apps.querySelector('[data-brand-logo="Airbnb"] img')).toHaveAttribute('src', '/integrations/ota/airbnb.svg');
    expect(apps.querySelector('[data-brand-logo="Apple Calendar"] img')).toHaveAttribute('src', '/integrations/software/icloud.webp');
    expect(apps.querySelector('[data-brand-logo="Google Calendar"]')).toBeNull();
  });

  it('creates a private subscription independently from import and asks before revoking', async () => {
    vi.mocked(fetchCalendarSyncStatus).mockResolvedValue(notLinked);
    const link = 'https://api.example.test/api/public/ical/supplier.ics?token=private';
    vi.mocked(rotateSupplierCalendarExport).mockResolvedValue(link);
    vi.mocked(revokeSupplierCalendarExport).mockResolvedValue(undefined);

    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Crea link privato' }));
    expect(await screen.findByDisplayValue(link)).toHaveAttribute('readonly');
    expect(screen.getByRole('button', { name: i18n.t('supplier.pasteIcalUrl') })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Revoca link privato' }));
    expect(revokeSupplierCalendarExport).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole('button', { name: 'Revoca link privato' }));
    await waitFor(() => expect(revokeSupplierCalendarExport).toHaveBeenCalledTimes(1));
    expect(await screen.findByRole('button', { name: 'Crea link privato' })).toBeVisible();
    expect(screen.queryByDisplayValue(link)).toBeNull();
  });

  it('saveUrl_Accepted_SaysTheSyncStartedAndShowsItInProgress', async () => {
    vi.mocked(fetchCalendarSyncStatus).mockResolvedValue(notLinked);
    vi.mocked(setIcalFeed).mockResolvedValue(syncing);

    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: i18n.t('supplier.pasteIcalUrl') }));
    fireEvent.change(screen.getByLabelText(i18n.t('supplier.icalFeedUrlLabel')), { target: { value: ` ${FEED_URL} ` } });
    fireEvent.click(screen.getByRole('button', { name: i18n.t('supplier.saveAndSync') }));

    await waitFor(() => expect(setIcalFeed).toHaveBeenCalledTimes(1));
    expect(vi.mocked(setIcalFeed).mock.calls[0][0]).toBe(FEED_URL);
    expect(toast.success).toHaveBeenCalledWith('Sincronizzazione avviata: il calendario si aggiorna tra pochi istanti');
    expect(await screen.findByText('Sincronizzazione in corso…')).toBeInTheDocument();
    expect(screen.queryByText('Sincronizzato')).not.toBeInTheDocument();
  });

  it('saveUrl_InvalidUrl_ShowsTheServerMessage', async () => {
    vi.mocked(fetchCalendarSyncStatus).mockResolvedValue(notLinked);
    vi.mocked(setIcalFeed).mockRejectedValue(problem(400, 'ical_invalid_url', 'Usa un link https pubblico.'));

    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: i18n.t('supplier.pasteIcalUrl') }));
    fireEvent.change(screen.getByLabelText(i18n.t('supplier.icalFeedUrlLabel')), { target: { value: 'http://10.0.0.1/x' } });
    fireEvent.click(screen.getByRole('button', { name: i18n.t('supplier.saveAndSync') }));

    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('helpTip_InTheIcalDialog_SaysWhereToFindTheLinkAndLeadsToTheHelpPageOfTheConsole', async () => {
    vi.mocked(fetchCalendarSyncStatus).mockResolvedValue(notLinked);

    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: i18n.t('supplier.pasteIcalUrl') }));
    fireEvent.click(screen.getByRole('button', { name: i18n.t('supplier.help.icalTooltipLabel') }));

    expect(screen.getByText(i18n.t('supplier.help.icalTooltipText'))).toBeInTheDocument();
    expect(screen.getByRole('link', { name: i18n.t('supplier.help.icalTooltipCta') })).toHaveAttribute(
      'href',
      '/app/supplier/help/ical',
    );
  });

  it('syncNow_Click_QueuesAndShowsInProgress', async () => {
    vi.mocked(fetchCalendarSyncStatus).mockResolvedValue(synced);
    vi.mocked(syncSupplierCalendarNow).mockResolvedValue(syncing);

    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Sincronizza ora' }));

    await waitFor(() => expect(syncSupplierCalendarNow).toHaveBeenCalledTimes(1));
    expect(await screen.findByText('Sincronizzazione in corso…')).toBeInTheDocument();
    expect(toast.success).toHaveBeenCalledWith('Sincronizzazione avviata: il calendario si aggiorna tra pochi istanti');
  });

  it('render_LastSyncFailed_ShowsTheLocalizedErrorNotSynced', async () => {
    vi.mocked(fetchCalendarSyncStatus).mockResolvedValue({
      ...synced,
      lastSyncStatus: 'Failure',
      calendarSyncErrorCode: 'ical_unreachable',
      calendarSyncError: 'Non è stato possibile scaricare il calendario.',
    });

    renderPage();

    expect(await screen.findByText('Non è stato possibile scaricare il calendario.')).toBeInTheDocument();
    expect(screen.queryByText('Sincronizzato')).not.toBeInTheDocument();
  });

  it('render_LoadError_ShowsErrorAndRetry', async () => {
    vi.mocked(fetchCalendarSyncStatus).mockRejectedValueOnce(problem(500, 'internal', 'x')).mockResolvedValue(synced);

    renderPage();

    expect(await screen.findByText('Impossibile caricare lo stato del calendario.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Riprova' }));
    expect(await screen.findByText('Sincronizzato')).toBeInTheDocument();
  });
});

describe('supplierSyncRefetchInterval (SU-15)', () => {
  it('supplierSyncRefetchInterval_NotSyncing_DoesNotPoll', () => {
    expect(supplierSyncRefetchInterval({ state: { data: synced } })).toBe(false);
    expect(supplierSyncRefetchInterval({ state: { data: undefined } })).toBe(false);
  });

  it('supplierSyncRefetchInterval_Syncing_PollsFastThenSlower', () => {
    const query = { state: { data: syncing } };
    const start = 1_000_000;

    expect(supplierSyncRefetchInterval(query, start)).toBe(3_000);
    expect(supplierSyncRefetchInterval(query, start + 59_000)).toBe(3_000);
    expect(supplierSyncRefetchInterval(query, start + 61_000)).toBe(15_000);
  });

  it('render_PendingFreeEvents_ShowsTheNoteWithLinkToAvailability', async () => {
    vi.mocked(fetchCalendarSyncStatus).mockResolvedValue({ ...synced, pendingFreeEventsCount: 2 });

    renderPage();

    const note = await screen.findByTestId('calendar-free-events-note');
    expect(note).toHaveTextContent('2 eventi del calendario segnati Disponibile');
    expect(screen.getByRole('link', { name: i18n.t('supplier.freeEventsSyncNoteCta') })).toHaveAttribute(
      'href',
      '/app/supplier/availability',
    );
  });

  it('render_NoPendingFreeEvents_ShowsNoNote', async () => {
    vi.mocked(fetchCalendarSyncStatus).mockResolvedValue({ ...synced, pendingFreeEventsCount: 0 });

    renderPage();

    await screen.findByText('Sincronizzato');
    expect(screen.queryByTestId('calendar-free-events-note')).not.toBeInTheDocument();
  });
});
