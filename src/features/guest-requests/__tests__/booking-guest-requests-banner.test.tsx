import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { guestExtraRequestsApi } from '@/api/guest-extra-requests.api';
import type { GuestExtraRequest } from '@/types/guest-extra-request.types';
import { BookingGuestRequestsBanner } from '../components/booking-guest-requests-banner';
import { EMMA, guestRequest } from './guest-request-fixtures';

vi.mock('@/api/guest-extra-requests.api', () => ({
  guestExtraRequestsApi: { list: vi.fn(), count: vi.fn(), get: vi.fn(), approve: vi.fn(), decline: vi.fn(), withdraw: vi.fn() },
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

const LUKAS = guestRequest({ guestNote: 'Arriviamo con il treno delle 11:20, possiamo entrare prima?' });

function renderBanner(requests: GuestExtraRequest[]) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <BookingGuestRequestsBanner requests={requests} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('BookingGuestRequestsBanner', () => {
  beforeEach(() => {
    vi.mocked(guestExtraRequestsApi.list).mockResolvedValue({ items: [], counts: { todo: 0, pay: 0, done: 0, closed: 0 } });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('render_NoRequests_ShowsNothing', () => {
    renderBanner([]);
    expect(screen.queryByTestId('booking-guest-requests-banner')).not.toBeInTheDocument();
  });

  it('render_OneRequest_SaysWhatTheGuestAskedAndTheirMessage', () => {
    renderBanner([LUKAS]);

    const banner = screen.getByRole('region', { name: 'Richieste extra da decidere' });
    expect(banner).toHaveTextContent('1 richiesta da decidere:');
    expect(banner).toHaveTextContent(/early check-in alle 12:00 di sab 19 dic · 25\s€/);
    expect(banner).toHaveTextContent('«Arriviamo con il treno delle 11:20, possiamo entrare prima?»');
  });

  it('approve_FromTheBanner_UsesTheTimeTheGuestAsked', async () => {
    vi.mocked(guestExtraRequestsApi.approve).mockResolvedValue({ ...LUKAS, status: 'ReadyToPay', tab: 'pay', paymentDueAt: '2026-12-18T23:00:00Z' });
    renderBanner([LUKAS, EMMA]);

    expect(screen.getByTestId('booking-guest-requests-banner')).toHaveTextContent('2 richieste da decidere:');
    fireEvent.click(screen.getByTestId('guest-request-approve-req-lukas'));

    await waitFor(() => expect(guestExtraRequestsApi.approve).toHaveBeenCalledWith('req-lukas', '12:00'));
  });

  it('approve_WithoutAKnownTime_OpensTheRequestOnItsPage', () => {
    renderBanner([guestRequest({ serviceStartsAt: null })]);

    expect(screen.getByRole('link', { name: 'Approva' })).toHaveAttribute('href', '/app/short-rent/guest-requests?request=req-lukas&action=approve');
  });

  it('decline_FromTheBanner_OpensTheSameDialogOfThePage', async () => {
    renderBanner([LUKAS]);

    fireEvent.click(screen.getByTestId('guest-request-decline-req-lukas'));

    const dialog = await screen.findByRole('dialog', { name: 'Rifiuti la richiesta di Lukas?' });
    expect(within(dialog).getByRole('radio', { name: 'Non è possibile in quella data' })).toBeChecked();
  });
});
