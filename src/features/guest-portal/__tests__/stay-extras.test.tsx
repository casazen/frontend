import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '@/api/client';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { StayExtras } from '../stay-extras';
import {
  bookableDays, calendarFile, categoriesOf, hostCard, hostOrderView, orderToPay, sortOrders, supplierCard, supplierOrderView,
} from '../stay-extras-model';
import type { GuestSupplierOrder } from '../guest-supplier-order-model';

vi.mock('@/api/client', () => ({ ApiClient: { get: vi.fn(), post: vi.fn(), delete: vi.fn() } }));
vi.mock('@/features/public-booking/components/stripe-intent-payment', () => ({
  StripeIntentPayment: ({ submitLabel, onSubmitted }: { submitLabel?: string; onSubmitted: () => void }) =>
    <button type="button" onClick={onSubmitted}>{`Stripe · ${submitLabel}`}</button>,
}));

const path = '/public/guest-portal/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
const stay = { propertyName: 'Villa Glicine', checkIn: '2099-12-20', checkOut: '2099-12-23', city: 'Varenna' };
const supplierOrder: GuestSupplierOrder = {
  id: 'so1', serviceName: 'Transfer', supplierName: 'Lario Transfer', state: 'Authorized', requestedFor: '2099-12-20T12:30:00Z',
  completedAt: null, supplierPriceCents: 11000, commissionCents: 1100, totalCents: 12100, refundCents: 0, hostOrigin: true,
  currency: 'EUR', stripeSandbox: true, requestNote: null, complaint: null, supplierReply: null, decision: null,
};
const hostExtras = {
  offers: [
    { id: 'breakfast', name: 'Colazione', description: 'Ogni mattina', unitPrice: 14, currency: 'EUR', byQuantity: true, requiresApproval: false },
    { id: 'late', name: 'Partenza tardi', description: '', unitPrice: 30, currency: 'EUR', byQuantity: false, requiresApproval: true },
  ],
  orders: [{ id: 'kayak', name: 'Kayak', quantity: 1, amount: 90, currency: 'EUR', status: 'ReadyToPay', paymentDueAt: '2099-12-19T11:00:00Z' }],
};
const catalog = {
  environment: 'stripe-sandbox',
  offers: [{ id: 'tour', serviceName: 'Tramonto in kayak', supplierName: 'Lario Outdoor', category: 'excursions', summary: '3 ore', photoUrl: null,
    priceCents: 4000, commissionBasisPoints: 1250, currency: 'EUR' }],
  orders: [supplierOrder],
};

function mockApi() {
  vi.mocked(ApiClient.get).mockImplementation(async (url: string) => {
    if (url.endsWith('/slots')) return { durationMinutes: 180, slots: [{ startUtc: '2099-12-21T09:00:00Z', endUtc: '2099-12-21T12:00:00Z', remainingCapacity: 3 }] };
    if (url.endsWith('/supplier-orders')) return catalog;
    return hostExtras;
  });
}

function renderExtras(entry = '/', guestExtraRequestInbox = false, guestExtrasPayAfterApproval = true) {
  render(
    <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, guestExtraRequestInbox, guestExtrasPayAfterApproval }, isLoading: false }}>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={[entry]}>
          <StayExtras path={path} language="it" stay={stay} hostName="Villa Glicine" backHref="/" chatHref="/?page=chat" supplierServices />
        </MemoryRouter>
      </QueryClientProvider>
    </FeatureFlagsContext.Provider>,
  );
}

describe('StayExtras', () => {
  afterEach(() => vi.clearAllMocks());

  it('SupplierWithoutFreeDaysInTheStay_IsShownLastWithAnAlertAndCannotBeRequested', async () => {
    vi.mocked(ApiClient.get).mockImplementation(async (url: string) => {
      if (url.endsWith('/supplier-orders')) {
        return {
          ...catalog,
          offers: [...catalog.offers, { ...catalog.offers[0], id: 'boat', serviceName: 'Giro in barca' }],
          availability: { tour: ['2099-12-21'], boat: [] },
        };
      }
      return { ...hostExtras, offers: [] };
    });
    renderExtras('/?offer=boat');

    const boat = await screen.findByTestId('guest-extra-offer-boat');
    expect(boat).toHaveTextContent('Non disponibile nelle date del tuo soggiorno');
    expect(within(boat).getByRole('button')).toBeDisabled();
    const offers = screen.getAllByTestId(/^guest-extra-offer-/).map((item) => item.dataset.testid);
    expect(offers).toEqual(['guest-extra-offer-tour', 'guest-extra-offer-boat']);
    expect(within(screen.getByRole('dialog')).getByRole('alert')).toHaveTextContent('non ha posti liberi');
  });

  it('SupplierSheet_OffersOnlyTheStayDaysWithAFreeSlot', async () => {
    vi.mocked(ApiClient.get).mockImplementation(async (url: string) => {
      if (url.endsWith('/slots')) return { durationMinutes: 180, slots: [] };
      if (url.endsWith('/supplier-orders')) return { ...catalog, availability: { tour: ['2099-12-21'] } };
      return { ...hostExtras, offers: [] };
    });
    renderExtras('/?offer=tour');

    const days = await within(await screen.findByRole('dialog')).findByRole('group', { name: 'Giorno' });
    expect(within(days).getAllByRole('button')).toHaveLength(1);
  });

  it('ApprovedExtra_AsksToPayItFirstAndShowsEveryOrderWithItsState', async () => {
    mockApi();
    renderExtras();

    const banner = await screen.findByTestId('guest-extra-pay-banner');
    expect(banner).toHaveTextContent('Kayak è approvato: pagalo per confermarlo');
    expect(within(banner).getByRole('button')).toHaveTextContent('Paga 90,00 € e conferma');
    const kayak = screen.getByTestId('guest-extra-order-kayak');
    expect(kayak).toHaveTextContent('Da pagare');
    expect(within(kayak).getByRole('list', { name: 'Avanzamento: Pagamento' })).toBeInTheDocument();
    expect(await screen.findByTestId('guest-extra-order-so1')).toHaveTextContent('Il fornitore conferma a breve');
  });

  it('PaymentOfAnOrderPaidAMomentAgo_RefreshesInsteadOfShowingAnError', async () => {
    mockApi();
    vi.mocked(ApiClient.post).mockRejectedValue(Object.assign(new Error('Conflict'), { isAxiosError: true, response: { status: 409 } }));
    renderExtras();

    fireEvent.click(within(await screen.findByTestId('guest-extra-pay-banner')).getByRole('button'));

    await waitFor(() => expect(ApiClient.post).toHaveBeenCalledWith(`${path}/host-extra-orders/kayak/payment`, undefined, { public: true }));
    await waitFor(() => expect(vi.mocked(ApiClient.get).mock.calls.filter(([url]) => url === `${path}/host-extras`).length).toBeGreaterThan(1));
    expect(screen.queryByText('Operazione non riuscita. Riprova.')).not.toBeInTheDocument();
  });

  it('RequestThatHoldsTheCard_AsksForTheCardNotForAPaymentAndThenSaysTheHostDecides', async () => {
    const order = { id: 'late', name: 'Check-in tardivo', quantity: 1, amount: 25, currency: 'CHF', status: 'AwaitingAuthorization', extraId: 'e3' };
    let current: Record<string, unknown> = order;
    vi.mocked(ApiClient.get).mockImplementation(async (url: string) => {
      if (url.endsWith('/supplier-orders')) return { environment: 'catalog', offers: [], orders: [] };
      return { offers: [], orders: [current] };
    });
    vi.mocked(ApiClient.post).mockImplementation(async (url: string) => {
      if (url.endsWith('/authorization')) { current = { ...order, status: 'Requested', cardHeld: true }; return undefined; }
      return { clientSecret: 'cs', publishableKey: 'pk', stripeAccountId: 'acct' };
    });
    renderExtras('/', false, false);

    const banner = await screen.findByTestId('guest-extra-pay-banner');
    expect(banner).toHaveTextContent('Check-in tardivo: inserisci la carta per inviare la richiesta');
    expect(banner).toHaveTextContent('Ti addebitiamo solo se chi ti ospita accetta');
    expect(screen.getByTestId('guest-extra-order-late')).toHaveTextContent('Da completare');
    fireEvent.click(within(banner).getByRole('button', { name: /Completa la richiesta/ }));

    const sheet = await screen.findByRole('dialog');
    expect(within(sheet).getByRole('heading', { name: 'Inserisci la carta' })).toBeInTheDocument();
    expect(sheet).toHaveTextContent('Se chi ti ospita accetta te li addebitiamo');
    expect(sheet).not.toHaveTextContent('Paga');
    fireEvent.click(await within(sheet).findByRole('button', { name: 'Stripe · Invia richiesta' }));

    await waitFor(() => expect(ApiClient.post).toHaveBeenCalledWith(`${path}/host-extra-orders/late/authorization`, undefined, { public: true }));
    expect(await within(sheet).findByText(/già bloccato sulla carta/)).toBeInTheDocument();
    expect(within(sheet).getByRole('heading', { name: 'Richiesta inviata' })).toBeInTheDocument();
    expect(screen.getByTestId('guest-extra-order-late')).toHaveTextContent('Carta registrata');
  });

  it('HoldingFlow_ExplainsTheCardOnOffersAndKeepsRequestsOutOfTheCart', async () => {
    mockApi();
    render(
      <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, guestExtrasCart: true, guestExtrasPayAfterApproval: false }, isLoading: false }}>
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <MemoryRouter initialEntries={['/?offer=late']}>
            <StayExtras path={path} language="it" stay={stay} hostName="Villa Glicine" backHref="/" chatHref="/?page=chat" supplierServices />
          </MemoryRouter>
        </QueryClientProvider>
      </FeatureFlagsContext.Provider>,
    );

    expect(await screen.findByTestId('guest-extra-offer-late')).toHaveTextContent('Inserisci la carta: paghi solo se chi ti ospita accetta');
    expect(screen.queryByText(/entrano nel carrello/)).not.toBeInTheDocument();
    expect(screen.getByText('Scegli cosa ti serve e inserisci la carta: nessun addebito ora.')).toBeInTheDocument();
    const sheet = await screen.findByRole('dialog');
    expect(within(sheet).getByRole('button', { name: 'Continua con la carta' })).toBeInTheDocument();
    expect(sheet).toHaveTextContent('blocchiamo l’importo e lo addebitiamo solo se chi ti ospita accetta');
  });

  it('Catalog_ShowsHouseAndSupplierExtrasWithHowTheyAreConfirmed', async () => {
    mockApi();
    renderExtras();

    const breakfast = await screen.findByTestId('guest-extra-offer-breakfast');
    expect(breakfast).toHaveTextContent('Conferma immediata');
    expect(within(breakfast).getByRole('button')).toHaveTextContent('Aggiungi e paga');
    expect(screen.getByTestId('guest-extra-offer-late')).toHaveTextContent('Paghi solo dopo l’approvazione di chi ti ospita');
    const tour = await screen.findByTestId('guest-extra-offer-tour');
    expect(tour).toHaveTextContent('Lario Outdoor');
    expect(tour).toHaveTextContent('45,00 €');
    expect(within(tour).getByRole('button')).toHaveTextContent('Scegli data e richiedi');
    expect(screen.getByRole('heading', { name: 'Come funzionano gli extra su richiesta' })).toBeInTheDocument();

    fireEvent.click(within(screen.getByRole('group', { name: 'Categorie' })).getByRole('button', { name: 'Casa' }));
    expect(screen.queryByTestId('guest-extra-offer-tour')).not.toBeInTheDocument();
    expect(screen.getByTestId('guest-extra-offer-breakfast')).toBeInTheDocument();
  });

  it('SupplierService_SendsTheChosenDayAndTime', async () => {
    mockApi();
    vi.mocked(ApiClient.post).mockResolvedValue({ ...supplierOrder, id: 'so2', serviceName: 'Tramonto in kayak', state: 'Quoted' });
    renderExtras();

    fireEvent.click(within(await screen.findByTestId('guest-extra-offer-tour')).getByRole('button'));
    const sheet = await screen.findByRole('dialog', { hidden: true });
    expect(within(sheet).getByRole('button', { name: 'Invia richiesta' })).toBeDisabled();
    fireEvent.click(within(sheet).getByRole('button', { name: /lun 21/ }));
    fireEvent.click(await within(sheet).findByRole('button', { name: /3 posti/ }));
    fireEvent.click(within(sheet).getByRole('button', { name: 'Invia richiesta' }));

    await waitFor(() => expect(ApiClient.post).toHaveBeenCalledWith(`${path}/supplier-orders`,
      expect.objectContaining({ offerId: 'tour', requestedFor: '2099-12-21T09:00:00Z' }), { public: true }));
  });

  it('OfferLink_OpensTheHouseExtraAndAddsTheChosenQuantity', async () => {
    mockApi();
    vi.mocked(ApiClient.post).mockResolvedValue({ id: 'new', name: 'Colazione', quantity: 2, amount: 28, currency: 'EUR', status: 'Requested' });
    renderExtras('/?offer=breakfast');

    const sheet = await screen.findByRole('dialog', { hidden: true });
    await within(sheet).findByRole('heading', { name: 'Colazione' });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Uno in più' }));
    expect(within(sheet).getByText('28,00 €')).toBeInTheDocument();
    fireEvent.click(within(sheet).getByRole('button', { name: 'Aggiungi e paga' }));

    await waitFor(() => expect(ApiClient.post).toHaveBeenCalledWith(`${path}/host-extras/breakfast/orders`,
      expect.objectContaining({ quantity: 2 }), { public: true }));
  });
});

describe('StayExtras message for the host', () => {
  afterEach(() => vi.clearAllMocks());

  it('ExtraThatNeedsApproval_SendsTheMessageForTheHostWithTheRequest', async () => {
    mockApi();
    vi.mocked(ApiClient.post).mockResolvedValue({ id: 'new', name: 'Partenza tardi', quantity: 1, amount: 30, currency: 'EUR', status: 'Requested' });
    renderExtras('/?offer=late', true);

    const sheet = await screen.findByRole('dialog', { hidden: true });
    await within(sheet).findByRole('heading', { name: 'Partenza tardi' });
    const note = within(sheet).getByRole('textbox', { name: 'Messaggio per l’host (facoltativo)' });
    expect(note).toHaveAttribute('maxLength', '300');
    fireEvent.change(note, { target: { value: '  Il volo parte alle 18.  ' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Invia richiesta' }));

    await waitFor(() => expect(ApiClient.post).toHaveBeenCalledWith(`${path}/host-extras/late/orders`,
      expect.objectContaining({ quantity: 1, note: 'Il volo parte alle 18.' }), { public: true }));
  });

  it('EmptyMessage_IsNotSent', async () => {
    mockApi();
    vi.mocked(ApiClient.post).mockResolvedValue({ id: 'new', name: 'Partenza tardi', quantity: 1, amount: 30, currency: 'EUR', status: 'Requested' });
    renderExtras('/?offer=late', true);

    const sheet = await screen.findByRole('dialog', { hidden: true });
    fireEvent.click(await within(sheet).findByRole('button', { name: 'Invia richiesta' }));

    await waitFor(() => expect(ApiClient.post).toHaveBeenCalled());
    expect(vi.mocked(ApiClient.post).mock.calls[0][1]).not.toHaveProperty('note');
  });

  it('InstantExtraOrInboxOff_HasNoMessageField', async () => {
    mockApi();
    renderExtras('/?offer=late');
    const sheet = await screen.findByRole('dialog', { hidden: true });
    await within(sheet).findByRole('heading', { name: 'Partenza tardi' });
    expect(within(sheet).queryByRole('textbox')).not.toBeInTheDocument();
  });
});

describe('stay extras model', () => {
  it('HostOrder_FollowsRequestApprovalPaymentAndConfirmation', () => {
    const order = { id: 'x', name: 'Kayak', quantity: 1, amount: 90, currency: 'EUR', paymentDueAt: '2099-12-19T11:00:00Z' };
    expect(hostOrderView({ ...order, status: 'Requested' })).toMatchObject({ stage: 'sent', pill: 'pillWaiting', steps: null });
    expect(hostOrderView({ ...order, status: 'ReadyToPay' })).toMatchObject({ stage: 'pay', action: 'pay', reached: 2, pill: 'pillToPay' });
    expect(hostOrderView({ ...order, status: 'ReadyToPay', paymentDueAt: null }).steps).toBeNull();
    expect(hostOrderView({ ...order, status: 'Paid' })).toMatchObject({ stage: 'done', pill: 'pillConfirmed' });
    expect(hostOrderView({ ...order, status: 'PendingBookingPayment' })).toMatchObject({ stage: 'done', pill: 'pillWithStay' });
    expect(hostOrderView({ ...order, status: 'Declined' })).toMatchObject({ stage: 'closed', pill: 'pillDeclined' });
  });

  it('RequestHeldOnTheCard_IsCompletedRatherThanPaidAndThenWaitsForTheHost', () => {
    const order = { id: 'x', name: 'Check-in tardivo', quantity: 1, amount: 25, currency: 'CHF', paymentDueAt: null };
    expect(hostOrderView({ ...order, status: 'AwaitingAuthorization' }))
      .toMatchObject({ stage: 'pay', action: 'authorize', pill: 'pillToComplete', note: 'cardHostNote' });
    expect(hostOrderView({ ...order, status: 'Requested', cardHeld: true })).toMatchObject({ stage: 'sent', note: 'waitHostHeld' });
    expect(hostOrderView({ ...order, status: 'Requested' })).toMatchObject({ note: 'waitHost' });
  });

  it('SubmittedPayment_ReadsAsBeingPaidUntilTheServerConfirmsIt', () => {
    const order = { id: 'x', name: 'Kayak', quantity: 1, amount: 90, currency: 'EUR', paymentDueAt: '2099-12-19T11:00:00Z' };
    expect(hostOrderView({ ...order, status: 'ReadyToPay' }, true)).toMatchObject({ stage: 'processing', pill: 'pillProcessing', action: null });
    expect(hostOrderView({ ...order, status: 'Paid' }, true)).toMatchObject({ stage: 'done', pill: 'pillConfirmed' });
  });

  it('SupplierOrder_AsksForTheCardThenWaitsForTheSupplier', () => {
    expect(supplierOrderView({ ...supplierOrder, state: 'Quoted' })).toMatchObject({ stage: 'pay', action: 'authorize', reached: 1, amount: 121 });
    expect(supplierOrderView({ ...supplierOrder, state: 'PendingQuote' })).toMatchObject({ stage: 'sent', note: 'waitQuote' });
    expect(supplierOrderView(supplierOrder)).toMatchObject({ stage: 'sent', note: 'waitSupplier' });
    expect(supplierOrderView({ ...supplierOrder, state: 'Accepted' })).toMatchObject({ stage: 'done', pill: 'pillConfirmed' });
    expect(supplierOrderView({ ...supplierOrder, state: 'Completed' })).toMatchObject({ stage: 'done', pill: 'pillDone' });
    expect(supplierOrderView({ ...supplierOrder, state: 'Disputed' })).toMatchObject({ stage: 'dispute' });
  });

  it('Orders_PutWhatToPayFirstAndTheBannerPrefersAnApprovedExtra', () => {
    const card = supplierOrderView({ ...supplierOrder, state: 'Quoted' });
    const approved = hostOrderView({ ...hostExtras.orders[0], status: 'ReadyToPay' });
    const done = hostOrderView({ ...hostExtras.orders[0], id: 'done', status: 'Paid' });
    expect(sortOrders([done, card, approved]).map((order) => order.id)).toEqual(['kayak', 'so1', 'done']);
    expect(orderToPay([card, approved])?.id).toBe('kayak');
    expect(orderToPay([done])).toBeUndefined();
  });

  it('Cards_KeepTheHouseCategoryFirstAndPriceSupplierServicesWithTheFee', () => {
    const cards = [supplierCard(catalog.offers[0]), hostCard(hostExtras.offers[1])];
    expect(categoriesOf(cards)).toEqual(['house', 'excursions']);
    expect(cards[0]).toMatchObject({ price: 45, mode: 'request', seller: 'Lario Outdoor' });
    expect(supplierCard({ ...catalog.offers[0], priceCents: null }).mode).toBe('quote');
    expect(hostCard(hostExtras.offers[0]).mode).toBe('instant');
  });

  it('BookableDays_StartFromTodayOrArrivalAndEndAtDeparture', () => {
    expect(bookableDays('2099-12-20', '2099-12-23', '2099-12-01')).toEqual(['2099-12-20', '2099-12-21', '2099-12-22', '2099-12-23']);
    expect(bookableDays('2099-12-20', '2099-12-23', '2099-12-22')).toEqual(['2099-12-22', '2099-12-23']);
    expect(bookableDays('2099-12-20', '2099-12-23', '2099-12-24')).toEqual([]);
  });

  it('CalendarFile_UsesUtcTimesAndEscapesText', () => {
    const file = calendarFile('so1', 'Kayak, tramonto', '2099-12-21T09:00:00Z', null, 'Villa; Varenna');
    expect(file).toContain('DTSTART:20991221T090000Z');
    expect(file).toContain('DTEND:20991221T100000Z');
    expect(file).toContain('SUMMARY:Kayak\\, tramonto');
    expect(file).toContain('LOCATION:Villa\\; Varenna');
  });
});
