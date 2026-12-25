import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { AxiosError } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '@/api/client';
import i18n from '@/i18n/config';
import type { ClosedStayOffer, HostStayChangeState, StayChange, StayOffer } from '@/types/stay-change.types';
import { GuestStayChangePanel } from '../guest-stay-change-panel';

vi.mock('@/api/client', () => ({ ApiClient: { get: vi.fn(), post: vi.fn() } }));

const booking = { id: 'booking-1', checkInDate: '2027-06-12T00:00:00Z', checkOutDate: '2027-06-15T00:00:00Z' };
const address = '/bookings/booking-1/guest-stay-change';
const offer: StayOffer = {
  id: 'offer-1', arrival: '2027-06-12', departure: '2027-06-16', adults: 2, children: 0, previousTotal: 540, newTotal: 720, currency: 'EUR',
  expiresAt: '2027-06-10T16:30:00Z',
};
const asked: StayChange = { ...offer, id: 'change-1', createdAt: '2027-06-10T10:00:00Z', approvedAt: null, rejectedAt: null };
const closed = (status: ClosedStayOffer['status']): ClosedStayOffer =>
  ({ id: 'offer-1', status, closedAt: '2027-06-10T10:00:00Z', checkIn: '2027-06-12', checkOut: '2027-06-16', total: 720, currency: 'EUR' });
const state = (more: Partial<HostStayChangeState> = {}): HostStayChangeState => ({ pending: null, offer: null, lastOffer: null, ...more });

/** Each reading takes the next state, and the last one stays. */
function answers(...states: HostStayChangeState[]) {
  const left = [...states];
  vi.mocked(ApiClient.get).mockImplementation(async () => (left.length > 1 ? left.shift() : left[0]));
}

const onApproved = vi.fn();
const show = () => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <GuestStayChangePanel booking={booking} onApproved={onApproved} />
  </QueryClientProvider>,
);

async function confirmWithdrawal() {
  fireEvent.click(await screen.findByRole('button', { name: 'Ritira l’offerta' }));
  const dialog = await screen.findByRole('dialog');
  expect(dialog).toHaveTextContent('L’ospite non potrà più accettarla.');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Ritira l’offerta' }));
}

describe('GuestStayChangePanel', () => {
  beforeEach(async () => { await i18n.changeLanguage('it'); });
  afterEach(() => vi.clearAllMocks());

  it('OfferWaiting_ShowsDatesPriceAndUntilWhenItStands', async () => {
    answers(state({ offer }));
    show();

    const card = await screen.findByTestId('booking-stay-offer');
    expect(card).toHaveTextContent('Aspetta l’ospite');
    expect(card).toHaveTextContent('La prenotazione cambia solo se l’ospite accetta.');
    expect(card).toHaveTextContent('2 adulti, 0 bambini');
    expect(card).toHaveTextContent(/540,00\s€ → 720,00\s€/);
    expect(card).toHaveTextContent('gio 10 giu, 18:30');
    expect(onApproved).not.toHaveBeenCalled();
  });

  it('Withdraw_AsksFirstThenTellsHowItEndedAndMovesTheFocusThere', async () => {
    answers(state({ offer }), state({ lastOffer: closed('withdrawn') }));
    vi.mocked(ApiClient.post).mockResolvedValue(undefined);
    show();

    fireEvent.click(await screen.findByRole('button', { name: 'Ritira l’offerta' }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Annulla' }));
    expect(ApiClient.post).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await confirmWithdrawal();

    const outcome = await screen.findByTestId('booking-stay-offer-outcome');
    expect(ApiClient.post).toHaveBeenCalledExactlyOnceWith(`${address}/offer/offer-1/withdraw`);
    expect(outcome).toHaveTextContent('L’offerta è stata ritirata. La prenotazione non è cambiata.');
    await waitFor(() => expect(within(outcome).getByRole('heading', { name: 'Offerta all’ospite' })).toHaveFocus());
    expect(onApproved).not.toHaveBeenCalled();
  });

  it('WithdrawFailed_KeepsTheOfferAndSaysThatTheGuestCanStillAccept', async () => {
    answers(state({ offer }));
    vi.mocked(ApiClient.post).mockRejectedValue(new AxiosError('offline'));
    show();

    await confirmWithdrawal();

    expect(await screen.findByText(/L’ospite può ancora accettarla: riprova\./)).toBeInTheDocument();
    expect(screen.getByTestId('booking-stay-offer')).toBeInTheDocument();
  });

  it('GuestAcceptedInTheMeantime_IsToldAndTheBookingIsReadAgain', async () => {
    answers(state({ offer }), state({ lastOffer: closed('accepted') }));
    vi.mocked(ApiClient.post).mockRejectedValue(new AxiosError('ended', 'ERR_BAD_REQUEST', undefined, undefined, { status: 409, statusText: '', data: { code: 'guest_stay_offer_ended' }, headers: {}, config: {} as never }));
    show();

    await confirmWithdrawal();

    expect(await screen.findByText('L’ospite ha accettato: la prenotazione è già aggiornata.')).toBeInTheDocument();
    expect(onApproved).toHaveBeenCalledOnce();
  });

  it.each([
    ['accepted', 'Accettata', 'Risposta'],
    ['declined', 'Rifiutata', 'Risposta'],
    ['expired', 'L’ospite non ha risposto in tempo.', 'Scaduta'],
    ['withdrawn', 'Ritirata', 'Ritirata'],
    ['unavailable', 'Nel frattempo le date o il prezzo sono cambiati.', 'Chiusa'],
  ] as const)('LastOffer_%s_SaysHowItEndedAndWhen', async (status, words, when) => {
    answers(state({ lastOffer: closed(status) }));
    show();

    const card = await screen.findByTestId('booking-stay-offer-outcome');
    expect(card).toHaveTextContent(words);
    expect(within(card).getByText(when, { selector: 'dt' }).nextElementSibling).toHaveTextContent('gio 10 giu, 12:00');
    expect(onApproved).not.toHaveBeenCalled();
  });

  it('RequestOfTheGuest_ComesBeforeAnyOffer', async () => {
    answers(state({ pending: asked, lastOffer: closed('accepted_to_confirm') }));
    vi.mocked(ApiClient.post).mockResolvedValue(undefined);
    show();

    expect(await screen.findByTestId('booking-stay-change')).toHaveTextContent('L’ospite ha chiesto una modifica dal portale');
    expect(screen.queryByTestId('booking-stay-offer-outcome')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Approva la modifica' }));
    await waitFor(() => expect(onApproved).toHaveBeenCalledOnce());
    expect(ApiClient.post).toHaveBeenCalledExactlyOnceWith(`${address}/change-1/approve`);
  });

  it('NothingToTell_ShowsNothing', async () => {
    answers({ pending: null });
    const { container } = show();

    await waitFor(() => expect(ApiClient.get).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });
});
