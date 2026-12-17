import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { AxiosError, AxiosHeaders } from 'axios';
import i18n from '@/i18n/config';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { guestSessionApi } from '@/api/guest-session.api';
import { publicBookingApi } from '@/api/public-booking.api';
import { OnSiteRequestConfirmPage } from '../onsite-request-confirm-page';
import type { PublicOrgDto } from '@/types';

vi.mock('@/api/guest-session.api', () => ({
  guestSessionApi: { openSession: vi.fn(), recoverPortal: vi.fn() },
}));

vi.mock('@/api/public-booking.api', () => ({
  publicBookingApi: { confirmOnSiteRequestEmail: vi.fn() },
}));

const org = { slug: 'demo-casazen', displayName: 'Demo Casazen Stays' } as unknown as PublicOrgDto;
const BOOKING_ID = '0f8fad5b-d9cb-469f-a165-70867728950e';

function problemError(status: number, data: unknown): AxiosError {
  const config = { headers: new AxiosHeaders(), public: true };
  return new AxiosError('Request failed', 'ERR_BAD_REQUEST', config, null, {
    status,
    statusText: '',
    headers: {},
    config,
    data,
  });
}

function Opened() {
  const { pathname, search } = useLocation();
  return <p data-testid="opened">{pathname}{search}</p>;
}

function renderPage(search: string, guestPortal = false) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[`/book/demo-casazen/requests/${BOOKING_ID}/confirm${search}`]}>
        <Routes>
          <Route path="/book/:orgSlug" element={
            <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, guestPortal }, isLoading: false }}>
              <Outlet context={{ org }} />
            </FeatureFlagsContext.Provider>
          }>
            <Route path="my-bookings" element={<Opened />} />
            <Route path="requests/:bookingId/confirm" element={<OnSiteRequestConfirmPage />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('OnSiteRequestConfirmPage', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
    await i18n.changeLanguage('it');
  });

  afterEach(() => {
    cleanup();
    window.sessionStorage.clear();
  });

  it('OnSiteRequestConfirmPage_Click_ConfirmsEmailAndSaysTheHostMustStillAccept', async () => {
    vi.mocked(publicBookingApi.confirmOnSiteRequestEmail).mockResolvedValue({
      bookingId: BOOKING_ID,
      status: 'Pending',
      state: 'AwaitingHostApproval',
      requestExpiresAt: '2026-10-02T08:30:00Z',
    });

    renderPage('?token=tok_123');
    expect(publicBookingApi.confirmOnSiteRequestEmail).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Conferma e invia la richiesta' }));

    const done = await screen.findByTestId('onsite-confirm-done');
    expect(publicBookingApi.confirmOnSiteRequestEmail).toHaveBeenCalledWith(BOOKING_ID, 'tok_123');
    expect(done).toHaveTextContent('Email confermata');
    expect(done).toHaveTextContent('Demo Casazen Stays può rispondere fino al 2 ottobre alle ore 10:30 (ora italiana)');
    expect(done).toHaveTextContent('La prenotazione sarà confermata solo se l’host accetta');
  });

  it('OnSiteRequestConfirmPage_AnswerWithTheBookingCode_ShowsTheCodeWithCopyAndTheWayToTheGuestArea', async () => {
    vi.mocked(publicBookingApi.confirmOnSiteRequestEmail).mockResolvedValue({
      bookingId: BOOKING_ID,
      status: 'Pending',
      state: 'AwaitingHostApproval',
      requestExpiresAt: '2026-10-02T08:30:00Z',
      bookingCode: 'K7M4Q-9XP2H',
    });

    renderPage('?token=tok_123');
    fireEvent.click(screen.getByRole('button', { name: 'Conferma e invia la richiesta' }));

    const done = await screen.findByTestId('onsite-confirm-done');
    expect(within(done).getByRole('heading', { level: 1 })).toHaveTextContent("In attesa dell'host");
    expect(within(done).getByTestId('checkout-outcome-booking-code')).toHaveTextContent('K7M4Q-9XP2H');
    expect(within(done).getByRole('button', { name: 'Copia il codice K7M4Q-9XP2H' })).toBeInTheDocument();
    expect(done).not.toHaveTextContent(BOOKING_ID);
    expect(guestSessionApi.openSession).not.toHaveBeenCalled();
    vi.mocked(guestSessionApi.openSession).mockRejectedValueOnce(problemError(404, { code: 'guest_booking_not_found' }));
    const email = screen.getByLabelText('Email usata per prenotare');
    fireEvent.change(email, { target: { value: 'wrong@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Apri la tua richiesta' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Nessuna prenotazione');
    expect(screen.queryByTestId('opened')).not.toBeInTheDocument();
    vi.mocked(guestSessionApi.openSession).mockResolvedValueOnce({
      bookingCode: 'K7M4Q-9XP2H', accessToken: 'session-demo', expiresAt: new Date(Date.now() + 3600000).toISOString(),
    });
    fireEvent.change(email, { target: { value: 'guest@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Apri la tua richiesta' }));
    expect(await screen.findByTestId('opened')).toHaveTextContent(/^\/book\/demo-casazen\/my-bookings$/);
    expect(guestSessionApi.openSession).toHaveBeenLastCalledWith({
      orgSlug: 'demo-casazen', bookingCode: 'K7M4Q-9XP2H', email: 'guest@example.com',
    });
    expect(JSON.stringify(window.sessionStorage)).not.toContain('guest@example.com');
  });

  it('OnSiteRequestConfirmPage_AnswerWithoutTheBookingCode_FallsBackToTheReferenceAsBefore', async () => {
    vi.mocked(publicBookingApi.confirmOnSiteRequestEmail).mockResolvedValue({
      bookingId: BOOKING_ID,
      status: 'Pending',
      state: 'AwaitingHostApproval',
      requestExpiresAt: null,
    });

    renderPage('?token=tok_123');
    fireEvent.click(screen.getByRole('button', { name: 'Conferma e invia la richiesta' }));

    const done = await screen.findByTestId('onsite-confirm-done');
    expect(done).toHaveTextContent(BOOKING_ID);
    expect(within(done).getByRole('link', { name: 'Torna alle strutture' })).toHaveAttribute('href', '/book/demo-casazen');
    expect(within(done).queryByTestId('checkout-outcome-booking-code')).not.toBeInTheDocument();
  });

  it('offers manual lookup when the code is absent and falls back from the portal only on a matching 404', async () => {
    vi.mocked(publicBookingApi.confirmOnSiteRequestEmail).mockResolvedValue({
      bookingId: BOOKING_ID, status: 'Pending', state: 'AwaitingHostApproval', requestExpiresAt: null,
    });
    vi.mocked(guestSessionApi.recoverPortal)
      .mockRejectedValueOnce(problemError(429, { code: 'rate_limited', retryAfterSeconds: 90 }))
      .mockRejectedValueOnce(problemError(404, { code: 'guest_booking_not_found' }));
    vi.mocked(guestSessionApi.openSession).mockResolvedValueOnce({
      bookingCode: 'K7M4Q-9XP2H', accessToken: 'session-demo', expiresAt: new Date(Date.now() + 3600000).toISOString(),
    });

    renderPage('?token=tok_123', true);
    fireEvent.click(screen.getByTestId('onsite-confirm-action'));
    const code = await screen.findByLabelText('Codice prenotazione');
    expect(code).toHaveValue('');
    fireEvent.change(code, { target: { value: 'K7M4Q-9XP2H' } });
    fireEvent.change(screen.getByLabelText('Email usata per prenotare'), { target: { value: 'guest@example.com' } });
    const open = screen.getByRole('button', { name: 'Apri la tua richiesta' });
    fireEvent.click(open);
    expect(await screen.findByRole('alert')).toHaveTextContent('2 minuti');
    expect(guestSessionApi.openSession).not.toHaveBeenCalled();
    fireEvent.click(open);
    expect(await screen.findByTestId('opened')).toHaveTextContent(/^\/book\/demo-casazen\/my-bookings$/);
    expect(guestSessionApi.openSession).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['Confirmed', 'Prenotazione confermata'],
    ['Declined', 'Non accettata'],
    ['Expired', 'Scaduta'],
    ['Cancelled', 'Annullata'],
  ] as const)('shows the real %s state instead of reporting a pending request', async (outcome, title) => {
    vi.mocked(publicBookingApi.confirmOnSiteRequestEmail).mockResolvedValue({
      bookingId: BOOKING_ID, status: outcome === 'Confirmed' ? outcome : 'Cancelled', state: null, outcome,
      bookingCode: 'K7M4Q-9XP2H', requestExpiresAt: null,
    });
    renderPage('?token=tok_123');
    fireEvent.click(screen.getByTestId('onsite-confirm-action'));
    const done = await screen.findByTestId('onsite-confirm-done');
    expect(within(done).getByRole('heading', { level: 1 })).toHaveTextContent(title);
    expect(done).not.toHaveTextContent('Richiesta inviata');
    if (outcome !== 'Confirmed') expect(done).not.toHaveTextContent('K7M4Q-9XP2H');
  });

  it('OnSiteRequestConfirmPage_ExpiredRequest_ShowsTheReason', async () => {
    vi.mocked(publicBookingApi.confirmOnSiteRequestEmail).mockRejectedValue(
      problemError(409, { code: 'onsite_request_expired', detail: 'x y' }),
    );

    renderPage('?token=tok_123');
    fireEvent.click(screen.getByRole('button', { name: 'Conferma e invia la richiesta' }));

    await waitFor(() =>
      expect(screen.getByTestId('onsite-confirm-error')).toHaveTextContent(
        'La richiesta è scaduta: le date sono tornate disponibili. Puoi inviare una nuova richiesta.',
      ),
    );
    expect(screen.queryByTestId('onsite-confirm-done')).not.toBeInTheDocument();
  });

  it('OnSiteRequestConfirmPage_LinkWithoutToken_ShowsIncompleteLink', () => {
    renderPage('');

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Il link di conferma è incompleto: apri di nuovo il link ricevuto via email.',
    );
    expect(screen.queryByRole('button', { name: 'Conferma e invia la richiesta' })).not.toBeInTheDocument();
  });
});
