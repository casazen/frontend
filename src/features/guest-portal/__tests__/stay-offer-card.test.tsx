import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { AxiosError } from 'axios';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '@/api/client';
import type { ClosedStayOffer, GuestStayChangeState, StayChange, StayOffer } from '@/types/stay-change.types';
import { GuestPortalStayChange } from '../guest-portal-stay-change';
import type { Language } from '../guest-host-extra-model';
import { StayOfferCard, StayOfferLink } from '../stay-offer-card';

vi.mock('@/api/client', () => ({ ApiClient: { get: vi.fn(), post: vi.fn() } }));

const path = '/public/guest-portal/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
const stay = { checkIn: '2027-06-12T00:00:00Z', checkOut: '2027-06-15T00:00:00Z' };
const offer: StayOffer = {
  id: 'offer-1', arrival: '2027-06-12', departure: '2027-06-16', adults: 2, children: 0, previousTotal: 540, newTotal: 720, currency: 'EUR',
  expiresAt: '2027-06-10T16:30:00Z',
};
const closed = (status: ClosedStayOffer['status']): ClosedStayOffer =>
  ({ id: 'offer-1', status, closedAt: '2027-06-10T10:00:00Z', checkIn: '2027-06-12', checkOut: '2027-06-16', total: 720, currency: 'EUR' });
const change: StayChange = { ...offer, createdAt: '2027-06-10T10:00:00Z', approvedAt: '2027-06-10T10:00:00Z', rejectedAt: null };
const state = (more: Partial<GuestStayChangeState> = {}): GuestStayChangeState =>
  ({ canRequest: true, adults: 2, children: 0, latest: null, offer: null, lastOffer: null, ...more });

/** Each reading takes the next state, and the last one stays. */
function answers(...states: GuestStayChangeState[]) {
  const left = [...states];
  vi.mocked(ApiClient.get).mockImplementation(async () => (left.length > 1 ? left.shift() : left[0]));
}

function show(language: Language = 'it', withRequest = false) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <StayOfferCard path={path} language={language} stay={stay} paymentsHref="?page=payments" />
        <StayOfferLink path={path} language={language} href="?page=details" />
        {withRequest && <GuestPortalStayChange path={path} language={language} arrival="2027-06-12" departure="2027-06-15" paymentsHref="?page=payments" />}
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const refused = (status: number, code: string) =>
  new AxiosError('refused', 'ERR_BAD_REQUEST', undefined, undefined, { status, statusText: '', data: { code }, headers: {}, config: {} as never });

describe('StayOfferCard', () => {
  afterEach(() => vi.clearAllMocks());

  it('OneMoreNight_ShowsWhatChangesThePriceAndUntilWhen', async () => {
    answers(state({ offer }));
    show();

    const card = await screen.findByTestId('stay-offer');
    expect(within(card).getByRole('heading', { name: 'Vuoi restare una notte in più?' })).toBeInTheDocument();
    expect(card).toHaveTextContent('Vale fino a gio 10 giu, 18:30');
    expect(card).toHaveTextContent('3 notti');
    expect(card).toHaveTextContent('4 notti');
    expect(card).toHaveTextContent(/Se accetti, paghi 180,00\s€ in più\./);
    expect(card).toHaveTextContent('Finché non accetti, la prenotazione resta com’è.');
    expect(card).not.toHaveTextContent('adulti');
    expect(screen.getByTestId('stay-offer-link')).toHaveAttribute('href', '/?page=details');
  });

  it.each([
    ['Vuoi restare 2 notti in più?', { departure: '2027-06-17' }],
    ['Ti proponiamo altre date', { arrival: '2027-06-19', departure: '2027-06-22' }],
    ['Ti proponiamo altre date', { departure: '2027-06-14' }],
    ['Ti proponiamo una modifica', { departure: '2027-06-15', children: 1 }],
  ])('Title_%s', async (title, proposed) => {
    answers(state({ offer: { ...offer, ...proposed } }));
    show();

    expect(await screen.findByRole('heading', { name: title })).toBeInTheDocument();
  });

  it.each([
    [500, /Se accetti, spendi 40,00\s€ in meno\. Se hai già pagato, ricevi indietro la differenza\./],
    [540, /Il prezzo non cambia\./],
  ])('NewTotalOf%s_SaysTheDifference', async (newTotal, words) => {
    answers(state({ offer: { ...offer, newTotal } }));
    show();

    expect(await screen.findByTestId('stay-offer')).toHaveTextContent(words);
  });

  it('OtherGuests_AreNamedOnBothSides', async () => {
    answers(state({ offer: { ...offer, children: 1 } }));
    show();

    const card = await screen.findByTestId('stay-offer');
    expect(card).toHaveTextContent('3 notti · 2 adulti');
    expect(card).toHaveTextContent('4 notti · 2 adulti, 1 bambino');
  });

  it('Accept_SendsOneAnswerAndTellsTheNewStayWithTheWayToPay', async () => {
    answers(state({ offer }), state({ latest: change, lastOffer: closed('accepted') }));
    let answered: () => void = () => undefined;
    vi.mocked(ApiClient.post).mockReturnValue(new Promise<void>((resolve) => { answered = resolve; }));
    show();

    fireEvent.click(await screen.findByRole('button', { name: 'Accetta' }));
    expect(await screen.findByRole('button', { name: 'Un momento…' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Rifiuta' })).toBeDisabled();
    answered();

    const outcome = await screen.findByTestId('stay-offer-outcome');
    expect(ApiClient.post).toHaveBeenCalledExactlyOnceWith(`${path}/stay-change/offer/offer-1/accept`, undefined, { public: true });
    expect(outcome).toHaveTextContent(/Ti aspettiamo dal 12 al 16 giugno\. Il nuovo totale è 720,00\s€\./);
    expect(within(outcome).getByRole('link', { name: 'Paga la differenza' })).toHaveAttribute('href', '/?page=payments');
    await waitFor(() => expect(within(outcome).getByRole('heading', { name: 'Fatto, il soggiorno è cambiato' })).toHaveFocus());
    expect(screen.queryByTestId('stay-offer-link')).not.toBeInTheDocument();
  });

  it('Decline_SaysThatNothingChanges', async () => {
    answers(state({ offer }), state({ lastOffer: closed('declined') }));
    vi.mocked(ApiClient.post).mockResolvedValue(undefined);
    show();

    fireEvent.click(await screen.findByRole('button', { name: 'Rifiuta' }));

    expect(await screen.findByTestId('stay-offer-outcome')).toHaveTextContent('Non cambia niente: ti aspettiamo dal 12 al 15 giugno.');
    expect(ApiClient.post).toHaveBeenCalledExactlyOnceWith(`${path}/stay-change/offer/offer-1/decline`, undefined, { public: true });
  });

  it('AnswerNotSent_KeepsTheOfferAndSaysToTryAgain', async () => {
    answers(state({ offer }));
    vi.mocked(ApiClient.post).mockRejectedValue(new AxiosError('offline'));
    show();

    fireEvent.click(await screen.findByRole('button', { name: 'Accetta' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('La proposta vale ancora: riprova tra poco.');
    expect(screen.getByRole('button', { name: 'Accetta' })).toBeEnabled();
  });

  it('OfferEndedWhileThePageWasOpen_TellsHowInsteadOfAnError', async () => {
    answers(state({ offer }), state({ lastOffer: closed('withdrawn') }));
    vi.mocked(ApiClient.post).mockRejectedValue(refused(409, 'guest_stay_offer_ended'));
    show();

    fireEvent.click(await screen.findByRole('button', { name: 'Accetta' }));

    expect(await screen.findByRole('heading', { name: 'La proposta è stata ritirata' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it.each([
    ['accepted_to_confirm', 'Hai accettato', 'L’host deve ancora confermare.'],
    ['expired', 'La proposta è scaduta', 'La prenotazione resta com’è. Se vuoi ancora cambiare, chiedi una modifica qui sotto.'],
    ['withdrawn', 'La proposta è stata ritirata', 'La prenotazione resta com’è.'],
    ['unavailable', 'La proposta non vale più', 'Nel frattempo le date o il prezzo sono cambiati.'],
  ] as const)('LastOffer_%s_IsTold', async (status, title, words) => {
    answers(state({ lastOffer: closed(status) }));
    show();

    expect(await screen.findByRole('heading', { name: title })).toBeInTheDocument();
    expect(screen.getByTestId('stay-offer-outcome')).toHaveTextContent(words);
  });

  it('GuestWhoCannotAskForAChange_IsNotSentToOne', async () => {
    answers(state({ canRequest: false, lastOffer: closed('expired') }));
    show();

    expect(await screen.findByTestId('stay-offer-outcome')).not.toHaveTextContent('chiedi una modifica');
  });

  it('AcceptedOfferTheHostConfirmed_IsTheNewStay_AndIsToldOnce', async () => {
    answers(state({ latest: change, lastOffer: closed('accepted') }));
    show('it', true);

    expect(await screen.findByRole('heading', { name: 'Fatto, il soggiorno è cambiato' })).toBeInTheDocument();
    expect(screen.queryByText(/Modifica approvata/)).not.toBeInTheDocument();
  });

  it.each([
    ['withdrawn', 'La proposta è stata ritirata'],
    ['unavailable', 'La proposta non vale più'],
  ] as const)('AcceptedOfferThatDidNotGoThrough_%s_IsNotCalledARequestOfTheGuest', async (status, title) => {
    answers(state({ latest: { ...change, approvedAt: null, rejectedAt: '2027-06-10T12:00:00Z' }, lastOffer: closed(status) }));
    show('it', true);

    expect(await screen.findByRole('heading', { name: title })).toBeInTheDocument();
    expect(screen.queryByText(/Richiesta rifiutata/)).not.toBeInTheDocument();
  });

  it('ARequestMadeAfterTheOffer_TakesItsPlace', async () => {
    answers(state({ latest: { ...change, id: 'asked-later', createdAt: '2027-06-10T11:00:00Z', approvedAt: null }, lastOffer: closed('declined') }));
    show('it', true);

    expect(await screen.findByText(/In attesa di approvazione/)).toBeInTheDocument();
    expect(screen.queryByTestId('stay-offer-outcome')).not.toBeInTheDocument();
  });

  it('NoOffer_ShowsNothing', async () => {
    answers({ canRequest: true, adults: 2, children: 0, latest: null });
    const { container } = show();

    await waitFor(() => expect(ApiClient.get).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });

  it.each([
    ['en', 'Would you like to stay one more night?', 'Accept', 'Decline'],
    ['de', 'Möchtest du eine Nacht länger bleiben?', 'Annehmen', 'Ablehnen'],
    ['fr', 'Voulez-vous rester une nuit de plus ?', 'Accepter', 'Refuser'],
    ['es', '¿Quieres quedarte una noche más?', 'Aceptar', 'Rechazar'],
  ] as const)('Language_%s_HasItsOwnWords', async (language, title, accept, decline) => {
    answers(state({ offer }));
    show(language);

    expect(await screen.findByRole('heading', { name: title })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: accept })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: decline })).toBeInTheDocument();
  });
});
