import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '@/api/client';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { StayHome, StayShell, type StayRedesignStay, type StayTab } from '../stay-redesign';
import { redesignText } from '../stay-redesign-copy';

vi.mock('@/api/client', () => ({ ApiClient: { get: vi.fn(), post: vi.fn() } }));

const path = '/public/guest-portal/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
const say = redesignText('it');
const href = (page?: string, extra: Record<string, string> = {}) => `?${new URLSearchParams(page ? { page, ...extra } : {})}`;
const brand = { name: 'Villa Glicine', logoUrl: null, phone: '+39 0341 000' };
const stay: StayRedesignStay = {
  propertyName: 'Villa Glicine', city: 'Varenna', address: 'Via del Lago 14', checkIn: '2027-12-20', checkOut: '2027-12-23',
  bookingCode: 'CZ-4821', guests: 2, status: 'confirmed', isDirect: true, guide: {}, arrivalTime: '16:30',
  canEditArrival: true, checkInAvailable: true, accessCodeAvailable: false, reviewAvailable: false,
};

function mockApi({ balance = { amount: 0, total: 486, currency: 'EUR', canPay: false }, kayak = 'ReadyToPay' } = {}) {
  vi.mocked(ApiClient.get).mockImplementation(async (url: string) => url.endsWith('/payments') ? balance : {
    offers: [
      { id: 'breakfast', name: 'Colazione', description: 'Ogni mattina', unitPrice: 14, currency: 'EUR', byQuantity: true, requiresApproval: false },
      { id: 'transfer', name: 'Transfer', description: 'Da Malpensa', unitPrice: 120, currency: 'EUR', byQuantity: false, requiresApproval: true },
    ],
    orders: [{ id: 'kayak', name: 'Kayak', quantity: 1, amount: 90, currency: 'EUR', status: kayak, paymentDueAt: '2027-12-19T11:00:00Z' }],
  });
}

function renderHome(props: Partial<Parameters<typeof StayHome>[0]> = {}) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <StayHome say={say} language="it" path={path} stay={stay} brand={brand} photos={[]} phase="before" daysToArrival={3}
          checkInCompleted={false} payTax={false} href={href} photosDialog={null} onPhotos={() => undefined}
          welcome={{ guestFirstName: 'Sophie', checkInFrom: '15:00', checkOutBy: '10:00' }} {...props} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('StayHome', () => {
  afterEach(() => vi.clearAllMocks());

  it('IdentityAskedAgain_AfterACompletedCheckIn_ListsDocumentAndSelfieToSend', () => {
    mockApi();
    renderHome({ checkInCompleted: true, identityRequested: true, phase: 'during' });

    const task = screen.getByTestId('guest-checklist-identity');
    expect(task).toHaveTextContent('Conferma la tua identità');
    expect(within(task).getByRole('link', { name: /Invia documento e selfie/ })).toHaveAttribute('href', '/?page=checkin');
  });

  it('DoorCodeReady_DuringTheStay_IsShownInTheHouseNotCountedAsAStepLeft', () => {
    mockApi();
    renderHome({ checkInCompleted: true, phase: 'during', stay: { ...stay, accessCodeAvailable: true } });

    expect(screen.queryByTestId('guest-checklist-code')).not.toBeInTheDocument();
    expect(screen.queryByText(/Manca un passaggio|Ancora \d+ passaggi/)).not.toBeInTheDocument();
    const tile = screen.getByTestId('guest-door-code-tile');
    expect(within(tile).queryByRole('link')).not.toBeInTheDocument();
    expect(within(tile).getByRole('button', { name: 'Mostra il codice' })).toBeInTheDocument();
  });

  it('BoughtServices_AppearOnTheStayPageWithTheirStateAndLinkToTheExtra', async () => {
    vi.mocked(ApiClient.get).mockImplementation(async (url: string) => {
      if (url.endsWith('/payments')) return { amount: 0, total: 486, currency: 'EUR', canPay: false };
      if (url.endsWith('/supplier-orders')) {
        return { environment: 'stripe-sandbox', offers: [], orders: [
          { id: 'boat', serviceName: 'Giro in barca', supplierName: 'Lario Boats', state: 'Accepted', requestedFor: '2027-12-21T09:00:00Z', totalCents: 12100, currency: 'EUR' },
          { id: 'tour', serviceName: 'Tour', supplierName: 'Lario Outdoor', state: 'Authorized', requestedFor: '2027-12-22T09:00:00Z', totalCents: 4000, currency: 'EUR' },
        ] };
      }
      return { offers: [], orders: [
        { id: 'late', name: 'Check-in tardivo', quantity: 1, amount: 25, currency: 'EUR', status: 'Paid' },
        { id: 'linen', name: 'Cambio biancheria', quantity: 1, amount: 15, currency: 'EUR', status: 'CapturePending' },
        { id: 'wine', name: 'Prosecco', quantity: 1, amount: 25, currency: 'EUR', status: 'Requested', cardHeld: true },
      ] };
    });
    renderHome({ supplierServices: true });

    const bought = await screen.findByTestId('guest-stay-bought');
    expect(within(bought).getByRole('heading', { name: 'I tuoi servizi' })).toBeInTheDocument();
    expect(within(bought).getByTestId('guest-stay-bought-late')).toHaveTextContent('25,00 € pagati');
    expect(within(bought).getByTestId('guest-stay-bought-late')).toHaveTextContent('Confermato');
    expect(within(bought).getByTestId('guest-stay-bought-late')).toHaveAttribute('href', '/?page=extras&order=late');
    expect(within(bought).getByTestId('guest-stay-bought-linen')).toHaveTextContent('Pagamento in corso');
    expect(await within(bought).findByTestId('guest-stay-bought-boat')).toHaveTextContent('Lario Boats');
    expect(within(bought).queryByTestId('guest-stay-bought-wine')).not.toBeInTheDocument();
    expect(within(bought).queryByTestId('guest-stay-bought-tour')).not.toBeInTheDocument();
  });

  it('BeforeArrival_GreetsTheGuestAndListsWhatIsLeftWithProgress', async () => {
    mockApi();
    renderHome({ extraToPay: 'kayak' });

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Ciao Sophie, mancano 3 giorni');
    const checklist = screen.getByTestId('guest-stay-checklist');
    expect(within(screen.getByTestId('guest-checklist-checkin')).getByRole('link', { name: /Inizia il check-in/ })).toHaveAttribute('href', '/?page=checkin');
    const extra = await screen.findByText('Kayak · 90,00 €');
    expect(extra.closest('li')).toHaveTextContent(/paga entro/);
    expect(within(screen.getByTestId('guest-checklist-extra')).getByRole('link')).toHaveAttribute('href', '/?page=extras&order=kayak');
    expect(await within(checklist).findByText('Soggiorno pagato · 486,00 €')).toBeInTheDocument();
    expect(within(checklist).getByText('Orario di arrivo indicato · 16:30')).toBeInTheDocument();
    expect(within(checklist).getByRole('img', { name: '2 attività su 4 completate' })).toBeInTheDocument();
  });

  it('ExtraAlreadyPaid_IsNoLongerAskedEvenIfTheOverviewStillNamesIt', async () => {
    mockApi({ kayak: 'Paid' });
    renderHome({ extraToPay: 'kayak' });

    expect(await screen.findByRole('link', { name: 'Aggiungi Colazione' })).toBeInTheDocument();
    expect(screen.queryByTestId('guest-checklist-extra')).not.toBeInTheDocument();
  });

  it('ExtrasInTheCart_AreAskedOnceWithTheirTotalAndLeadToTheCart', async () => {
    vi.mocked(ApiClient.get).mockImplementation(async (url: string) => url.endsWith('/payments') ? { amount: 0, total: 486, currency: 'EUR', canPay: false } : {
      offers: [],
      orders: [
        { id: 'late', extraId: 'late', inCart: true, name: 'Late check-out', quantity: 1, amount: 30, currency: 'EUR', status: 'ReadyToPay', paymentDueAt: '2027-12-20T09:25:00Z' },
        { id: 'breakfast', extraId: 'breakfast', inCart: true, name: 'Colazione', quantity: 2, amount: 24, currency: 'EUR', status: 'ReadyToPay' },
      ],
    });
    render(
      <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, guestExtrasCart: true }, isLoading: false }}>
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <MemoryRouter>
            <StayHome say={say} language="it" path={path} stay={stay} brand={brand} photos={[]} phase="before" daysToArrival={3}
              checkInCompleted={false} payTax={false} href={href} photosDialog={null} onPhotos={() => undefined} extraToPay="late" />
          </MemoryRouter>
        </QueryClientProvider>
      </FeatureFlagsContext.Provider>,
    );

    const task = await screen.findByTestId('guest-checklist-cart');
    expect(task).toHaveTextContent('2 extra da pagare · 54,00 €');
    expect(task).toHaveTextContent('Late check-out, Colazione · paga entro');
    expect(within(task).getByRole('link')).toHaveAttribute('href', '/?page=extras&cart=1');
    expect(screen.queryByTestId('guest-checklist-extra')).not.toBeInTheDocument();
  });

  it('HostLogo_IsShownWholeNotCroppedToInitials', () => {
    mockApi();
    renderHome({ brand: { ...brand, logoUrl: 'https://example.com/logo.svg' } });

    const host = screen.getByRole('region', { name: 'Chi ti ospita' });
    expect(host.querySelector('img.sz-logo')).toHaveAttribute('src', 'https://example.com/logo.svg');
    expect(host.querySelector('.sz-mark')).toBeNull();
  });

  it('HoursOfTheHouse_AreShownInTheBookingSummary', () => {
    mockApi();
    renderHome();

    const booking = screen.getByRole('complementary', { name: 'La tua prenotazione' });
    expect(within(booking).getByText('dalle 15:00')).toBeInTheDocument();
    expect(within(booking).getByText('entro le 10:00')).toBeInTheDocument();
    expect(within(booking).getByText('Codice porta e Wi-Fi si sbloccano con il check-in')).toBeInTheDocument();
  });

  it('Extras_TellInstantFromOnRequestAndLeadToTheCatalog', async () => {
    mockApi();
    renderHome();

    expect(await screen.findByRole('link', { name: 'Aggiungi Colazione' })).toHaveAttribute('href', '/?page=services&offer=breakfast');
    expect(screen.getByRole('link', { name: 'Richiedi Transfer' })).toHaveAttribute('href', '/?page=services&offer=transfer');
    expect(screen.getByText('Conferma immediata')).toBeInTheDocument();
    expect(screen.getByText('Su richiesta')).toBeInTheDocument();
  });

  it('NoFirstName_StartsTheGreetingWithACapital', () => {
    mockApi();
    renderHome({ welcome: null, daysToArrival: 1 });

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/^Manca un giorno$/);
  });

  it('UnpaidBalance_AsksToPayInsteadOfMarkingTheStayPaid', async () => {
    mockApi({ balance: { amount: 200, total: 486, currency: 'EUR', canPay: true } });
    renderHome();

    expect(await screen.findByText('Saldo del soggiorno · 200,00 €')).toBeInTheDocument();
    expect(within(screen.getByTestId('guest-checklist-balance')).getByRole('link')).toHaveAttribute('href', '/?page=payments');
    expect(screen.queryByText(/Soggiorno pagato/)).not.toBeInTheDocument();
  });

  it('DoorCodeReady_IsShownInPlaceWithCopyInsteadOfLinkingToTheGuide', async () => {
    mockApi();
    vi.mocked(ApiClient.post).mockResolvedValue({ code: '4821#' });
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    renderHome({ phase: 'during', checkInCompleted: true, stay: { ...stay, accessCodeAvailable: true } });

    const tile = screen.getByTestId('guest-door-code-tile');
    expect(tile.tagName).not.toBe('A');
    fireEvent.click(within(tile).getByRole('button', { name: 'Mostra il codice' }));

    expect(await within(tile).findByTestId('guest-door-code-value')).toHaveTextContent('4821#');
    expect(within(screen.getByTestId('guest-door-code-panel')).getByTestId('guest-door-code-value')).toHaveTextContent('4821#');
    fireEvent.click(within(tile).getByRole('button', { name: 'Copia' }));
    expect(writeText).toHaveBeenCalledWith('4821#');
    expect(ApiClient.post).toHaveBeenCalledTimes(1);
    expect(ApiClient.post).toHaveBeenCalledWith(`${path}/access-code`, undefined, { public: true });
  });

  it('DoorCodeNotYetReady_SaysWhenItComesWithoutAskingForIt', () => {
    mockApi();
    renderHome({ checkInCompleted: true });

    expect(within(screen.getByTestId('guest-door-code-tile')).getByText('Disponibile il giorno dell’arrivo')).toBeInTheDocument();
    expect(within(screen.getByRole('complementary', { name: 'La tua prenotazione' })).getByText('Il codice porta comparirà qui quando è disponibile')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Mostra il codice' })).not.toBeInTheDocument();
    expect(ApiClient.post).not.toHaveBeenCalled();
  });

  it('AfterDeparture_OffersTheReviewAndHidesTheArrivalTasks', () => {
    mockApi();
    renderHome({ phase: 'after', stay: { ...stay, reviewAvailable: true } });

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Ciao Sophie, grazie della visita');
    expect(screen.getByTestId('guest-checklist-review')).toBeInTheDocument();
    expect(screen.queryByTestId('guest-checklist-checkin')).not.toBeInTheDocument();
  });
});

describe('StayHome, an offer to the guest', () => {
  const offer = { id: 'offer-1', arrival: '2027-12-20', departure: '2027-12-24', adults: 2, children: 0, previousTotal: 486, newTotal: 620, currency: 'EUR', expiresAt: '2027-12-18T17:00:00Z' };
  const answerWithOffer = () => {
    mockApi();
    const others = vi.mocked(ApiClient.get).getMockImplementation()!;
    vi.mocked(ApiClient.get).mockImplementation(async (...args) => args[0].endsWith('/stay-change')
      ? { canRequest: true, adults: 2, children: 0, latest: null, offer, lastOffer: null } : others(...args));
  };
  afterEach(() => vi.clearAllMocks());

  it('OfferWaiting_IsTheFirstThingToDoAndLeadsToTheBooking', async () => {
    answerWithOffer();
    renderHome({ offersToCome: true });

    const task = await screen.findByTestId('guest-checklist-offer');
    expect(task).toHaveTextContent('C’è una proposta per il tuo soggiorno');
    expect(task).toHaveTextContent('Rispondi entro sab 18 dic, 18:00');
    expect(within(task).getByRole('link', { name: /Guarda/ })).toHaveAttribute('href', '/?page=details');
    expect(document.querySelector('[data-testid^="guest-checklist-"]')).toBe(task);
  });

  it('NoOfferCanCome_AsksNothing', async () => {
    answerWithOffer();
    renderHome();

    await screen.findByTestId('guest-checklist-checkin');
    expect(vi.mocked(ApiClient.get).mock.calls.map(([url]) => url)).not.toContain(`${path}/stay-change`);
  });
});

describe('StayShell', () => {
  it('Tabs_AnnounceWhatIsLeftToDo', () => {
    const tabs: StayTab[] = [
      { key: 'stay', href: '?', label: 'Soggiorno', shortLabel: 'Soggiorno', current: true },
      { key: 'checkin', href: '?page=checkin', label: 'Check-in', shortLabel: 'Check-in', current: false, dot: true },
      { key: 'extras', href: '?page=services', label: 'Extra', shortLabel: 'Extra', current: false, badge: 1 },
    ];
    render(
      <MemoryRouter>
        <StayShell say={say} language="it" onLanguage={() => undefined} brand={brand} tabs={tabs} overHero photos={0} onPhotos={() => undefined}>
          <p>content</p>
        </StayShell>
      </MemoryRouter>,
    );

    expect(screen.getAllByRole('link', { name: 'Check-in, da fare' })).toHaveLength(2);
    expect(screen.getAllByRole('link', { name: 'Extra, 1 da fare' })).toHaveLength(2);
    expect(screen.getAllByRole('link', { name: 'Soggiorno' })[0]).toHaveAttribute('aria-current', 'page');
  });
});
