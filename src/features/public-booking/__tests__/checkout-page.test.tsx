import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, configure, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import i18n from '@/i18n/config';
import { publicOrgApi } from '@/api/public-org.api';
import { publicBookingApi } from '@/api/public-booking.api';
import { freezeClock } from '@/test/clock';
import { writeConsentChoice } from '@/lib/cookie-consent';
import { addDays } from '@/lib/stay-dates';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { CheckoutPage } from '../checkout-page';
import type { CreateDirectBookingPayload, DirectBookingQuote, DirectBookingResponse, PublicCalendarDto, PublicOrgDto, PublicPropertyDetailDto } from '@/types';

vi.mock('@/api/public-org.api', () => ({ publicOrgApi: { getOrgProperty: vi.fn(), getOrgPropertyCalendar: vi.fn() } }));
vi.mock('@/api/public-booking.api', () => ({ publicBookingApi: { quoteDirectBooking: vi.fn(), createDirectBooking: vi.fn() } }));
vi.mock('@/features/public-booking/components/stripe-intent-payment', () => ({
  StripeIntentPayment: () => <div data-testid="stripe-element" />,
}));

configure({ asyncUtilTimeout: 5_000 });

/**
 * The checkout is money. The tests walk the three steps the way a guest does and hold the rules that cost money or data when they break:
 * one booking per press (a double tap makes one), the hold of the dates is promised only once the booking exists, the total is the one
 * of the server, and the personal data never reach the address.
 */
const TODAY = '2026-10-05';
const PROPERTY_ID = '6f1c2b8e-3a4d-4e5f-8a9b-0c1d2e3f4a5b';
const org = { slug: 'demo', displayName: 'Demo Stays', contactEmail: null, marketingConsentVersion: null } as unknown as PublicOrgDto;

const property = {
  id: PROPERTY_ID,
  slug: 'villa-mare',
  name: 'Villa Mare',
  description: '',
  city: 'Napoli',
  postalCode: '80100',
  bedrooms: 2,
  bathrooms: 1,
  maxGuests: 4,
  nightlyRate: 150,
  cleaningFee: 40,
  amenities: [],
  photoUrls: [],
  cinCode: null,
  cinStatus: 'Missing',
  timezone: 'Europe/Rome',
  houseRules: '',
  cancellationPolicySummary: '',
  minNights: null,
  currency: 'EUR',
  acceptsBookings: true,
} as PublicPropertyDetailDto;

const calendar: PublicCalendarDto = {
  propertyId: PROPERTY_ID,
  startDate: TODAY,
  endDate: addDays(TODAY, 90),
  today: TODAY,
  currency: 'EUR',
  generatedAt: `${TODAY}T08:00:00Z`,
  days: Array.from({ length: 90 }, (_, offset) => ({ date: addDays(TODAY, offset), available: true, nightlyPriceCents: 15000, minNights: 1 })),
};

const quote: DirectBookingQuote = {
  propertyId: PROPERTY_ID,
  checkInDate: '2026-10-16',
  checkOutDate: '2026-10-19',
  nights: 3,
  nightlyRate: 150,
  lodgingTotal: 450,
  cleaningFee: 40,
  basePrice: 490,
  touristTax: { status: 'Calculated', amount: 12.5, taxableNights: 3, ageRulesApply: false, categories: [] },
  totalPrice: 502.5,
  currency: 'EUR',
  paymentOptions: { deferredPaymentAvailable: false, deferredChargeDate: null, freeCancellationUntil: null },
  lines: [
    { kind: 'Nights', quantity: 3, unitAmountCents: 15000, amountCents: 45000 },
    { kind: 'CleaningFee', quantity: 1, unitAmountCents: 4000, amountCents: 4000 },
    { kind: 'TouristTax', quantity: null, unitAmountCents: null, amountCents: 1250 },
    { kind: 'Total', quantity: null, unitAmountCents: null, amountCents: 50250 },
  ],
};

const created: DirectBookingResponse = {
  bookingId: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
  clientSecret: 'pi_test_secret',
  connectedAccountPublishableContext: { publishableKey: 'pk_test', stripeAccountId: 'acct_test' },
  amount: 502.5,
  currency: 'EUR',
  touristTaxAmount: 12.5,
  basePrice: 490,
  freeRefundDeadline: '2026-10-10T00:00:00Z',
  paymentOption: 'Immediate',
  checkoutToken: 'tok_secret_checkout',
};

function LocationProbe() {
  return <output data-testid="location-search">{useLocation().search}</output>;
}

function renderCheckout(search = '?checkin=2026-10-16&checkout=2026-10-19&guests=2', guestExtrasPayAfterApproval = false) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(
    <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, guestExtrasPayAfterApproval }, isLoading: false }}>
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[`/book/demo/property/villa-mare/checkout${search}`]}>
        <Routes>
          <Route
            path="/book/:orgSlug"
            element={
              <>
                <LocationProbe />
                <Outlet context={{ org }} />
              </>
            }
          >
            <Route path="property/:propertySlugOrId/checkout" element={<CheckoutPage />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
    </FeatureFlagsContext.Provider>,
  );
  return view;
}

const field = (id: string) => document.getElementById(id) as HTMLInputElement;

async function goToDetails() {
  await screen.findByTestId('checkout-step-stay');
  await waitFor(() => expect(screen.getByTestId('checkout-next')).not.toHaveAttribute('aria-disabled'));
  fireEvent.click(screen.getByTestId('checkout-next'));
  await screen.findByTestId('checkout-step-details');
}

async function fillDetailsAndGoToPayment() {
  fireEvent.change(field('firstName'), { target: { value: 'Mario' } });
  fireEvent.change(field('lastName'), { target: { value: 'Rossi' } });
  fireEvent.change(field('email'), { target: { value: 'mario.rossi@example.com' } });
  fireEvent.change(field('country'), { target: { value: 'IT' } });
  fireEvent.click(screen.getByTestId('checkout-next'));
  await screen.findByTestId('checkout-step-payment');
}

describe('CheckoutPage', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    freezeClock(`${TODAY}T10:00:00Z`);
    await i18n.changeLanguage('it');
    vi.mocked(publicOrgApi.getOrgProperty).mockResolvedValue(property);
    vi.mocked(publicOrgApi.getOrgPropertyCalendar).mockResolvedValue(calendar);
    vi.mocked(publicBookingApi.quoteDirectBooking).mockResolvedValue(quote);
    vi.mocked(publicBookingApi.createDirectBooking).mockResolvedValue(created);
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('CheckoutPage_StayOfTheAddress_ShowsTheTotalOfTheServerInTheSummaryAndWaitsForIt', async () => {
    renderCheckout();

    await screen.findByTestId('checkout-step-stay');
    await waitFor(() => expect(screen.getByTestId('price-breakdown-total')).toHaveTextContent('502,50'));
    expect(screen.getByTestId('checkout-title')).toHaveTextContent('Villa Mare, Napoli');
    expect(screen.getByTestId('checkout-stay-summary')).toHaveTextContent('3 notti');
    expect(screen.getByTestId('checkout-dates')).toHaveTextContent('2 ospiti');
    expect(screen.getByTestId('checkout-summary')).not.toHaveTextContent('2 ospiti');
    expect(screen.queryByTestId('checkout-summary-bar')).not.toBeInTheDocument();
    expect(screen.getByTestId('checkout-next')).not.toHaveAttribute('aria-disabled');
  });

  it.each([1, 2])('shows a minimum of %i nights beside the dates only for a multi-night requirement', async (minNights) => {
    vi.mocked(publicOrgApi.getOrgProperty).mockResolvedValue({ ...property, minNights });
    renderCheckout();

    const stay = await screen.findByTestId('checkout-stay-summary');
    expect(stay).toHaveTextContent('3 notti');
    if (minNights > 1) expect(stay).toHaveTextContent('Soggiorno minimo di 2 notti.');
    else expect(stay).not.toHaveTextContent('Soggiorno minimo');
    await waitFor(() => expect(screen.getByTestId('checkout-next')).not.toHaveAttribute('aria-disabled'));
  });

  it('updates guests in one press and keeps the date dialog free of duplicate counters', async () => {
    renderCheckout();
    const adults = await screen.findByTestId('guests-adults');
    fireEvent.click(within(adults).getAllByRole('button')[1]);
    await waitFor(() => expect(screen.getByTestId('checkout-stay-summary')).toHaveTextContent('3 ospiti'));
    expect(screen.getByTestId('checkout-stay-summary')).toHaveTextContent('3 notti');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('checkout-dates'));
    expect(within(await screen.findByRole('dialog')).queryByTestId('guests-picker')).not.toBeInTheDocument();
    expect(screen.getAllByTestId('guests-picker')).toHaveLength(1);
  });

  it('keeps an unavailable tax separate and updates the last step when the guest requests on-site payment', async () => {
    vi.mocked(publicBookingApi.quoteDirectBooking).mockResolvedValue({
      ...quote, totalPrice: 490, lines: [], touristTax: { ...quote.touristTax, status: 'RateUnavailable', amount: null },
    });
    renderCheckout();
    expect(await screen.findByTestId('tourist-tax-line')).toHaveTextContent('Esclusa dal totale');
    expect(screen.getByTestId('price-breakdown-total')).toHaveTextContent('490');
    fireEvent.click(screen.getByRole('radio', { name: /Paga in struttura/ }));
    expect(screen.getByTestId('checkout-step-3')).toHaveTextContent('Invia la richiesta');
    expect(screen.getByTestId('checkout-summary')).toHaveTextContent('Oggi non paghi nulla');
    fireEvent.click(screen.getByTestId('checkout-dates'));
    expect(await screen.findByTestId('guests-picker')).toBeVisible();
    expect(screen.getByTestId('stay-sheet-done')).toBeVisible();
    expect(publicBookingApi.createDirectBooking).not.toHaveBeenCalled();
  });

  describe('with the deposit offered by the quote', () => {
    beforeEach(() => {
      vi.mocked(publicBookingApi.quoteDirectBooking).mockResolvedValue({
        ...quote,
        paymentOptions: { deferredPaymentAvailable: true, deferredChargeDate: '2026-10-14', freeCancellationUntil: '2026-10-14', depositPercent: 30 },
      });
    });

    async function openPayment() {
      renderCheckout();
      await goToDetails();
      await fillDetailsAndGoToPayment();
    }

    it('shows what is due today and the balance, and books with the deposit', async () => {
      await openPayment();

      expect(screen.getByTestId('checkout-pay-choice-deposit')).toHaveAttribute('aria-pressed', 'true');
      expect(screen.getByTestId('checkout-pay-split')).toHaveTextContent('150,75');
      expect(screen.getByTestId('checkout-pay-split')).toHaveTextContent('351,75');
      expect(screen.getByTestId('checkout-pay-split')).toHaveTextContent('mercoledì 14 ottobre');
      expect(screen.getByTestId('checkout-submit')).toHaveTextContent('150,75');

      fireEvent.click(document.getElementById('data-consent') as HTMLElement);
      fireEvent.click(screen.getByTestId('checkout-submit'));
      await screen.findByTestId('checkout-payment');
      expect(vi.mocked(publicBookingApi.createDirectBooking).mock.calls[0][0].paymentOption).toBe('Deposit');
    });

    it.each([
      ['now', 'Immediate', '502,50'],
      ['deadline', 'OnCancellationDeadline', null],
    ] as const)('still lets the guest choose %s', async (choice, option, amount) => {
      await openPayment();
      fireEvent.click(screen.getByTestId(`checkout-pay-choice-${choice}`));
      if (amount) expect(screen.getByTestId('checkout-submit')).toHaveTextContent(amount);

      fireEvent.click(document.getElementById('data-consent') as HTMLElement);
      fireEvent.click(screen.getByTestId('checkout-submit'));
      await screen.findByTestId('checkout-payment');
      expect(vi.mocked(publicBookingApi.createDirectBooking).mock.calls[0][0].paymentOption).toBe(option);
    });
  });

  it('adds selected units to the payment once and leaves approval-only extras out of the charge', async () => {
    vi.mocked(publicBookingApi.quoteDirectBooking).mockResolvedValue({ ...quote, extraOffers: [
      { id: 'kit', name: 'Kit', description: '', byQuantity: true, unitPrice: 15, requiresApproval: false },
      { id: 'breakfast', name: 'Colazione', description: '', byQuantity: false, unitPrice: 10, requiresApproval: true },
    ] });
    renderCheckout();
    await goToDetails();
    await fillDetailsAndGoToPayment();
    fireEvent.click(screen.getByRole('checkbox', { name: /Kit/ }));
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Quantità' }), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('checkbox', { name: /Colazione/ }));
    expect(screen.getByTestId('price-breakdown-total')).toHaveTextContent('532,50');
    fireEvent.click(document.getElementById('data-consent') as HTMLElement);
    const submit = screen.getByTestId('checkout-submit');
    fireEvent.click(submit);
    fireEvent.click(submit);
    await screen.findByTestId('checkout-payment');
    expect(publicBookingApi.createDirectBooking).toHaveBeenCalledTimes(1);
    expect(vi.mocked(publicBookingApi.createDirectBooking).mock.calls[0][0].extras).toEqual([
      { id: 'kit', expectedUnitPrice: 15, quantity: 2 },
      { id: 'breakfast', expectedUnitPrice: 10, quantity: 1 },
    ]);
  });

  it('presents an extra that needs approval as a free request when the guest pays after the host approves', async () => {
    vi.mocked(publicBookingApi.quoteDirectBooking).mockResolvedValue({ ...quote, extraOffers: [
      { id: 'breakfast', name: 'Colazione', description: '', byQuantity: false, unitPrice: 10, requiresApproval: true },
    ] });
    renderCheckout(undefined, true);
    await goToDetails();
    await fillDetailsAndGoToPayment();

    expect(screen.getByText(i18n.t('publicCheckout.extras.approvalAfter'))).toBeVisible();
    expect(screen.queryByText(i18n.t('publicCheckout.extras.approval'))).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox', { name: /Colazione/ }));
    expect(screen.getByTestId('price-breakdown-total')).not.toHaveTextContent('10,00');
  });

  it('refreshes a rejected extra and asks the guest to confirm the new price', async () => {
    const offer = { id: 'kit', name: 'Kit', description: '', byQuantity: false, unitPrice: 15, requiresApproval: false };
    vi.mocked(publicBookingApi.quoteDirectBooking).mockResolvedValue({ ...quote, extraOffers: [offer] });
    vi.mocked(publicBookingApi.createDirectBooking).mockRejectedValueOnce({
      isAxiosError: true, response: { status: 409, data: { code: 'guest_host_extra_unavailable' } },
    });
    renderCheckout();
    await goToDetails();
    await fillDetailsAndGoToPayment();
    fireEvent.click(screen.getByRole('checkbox', { name: /Kit/ }));
    fireEvent.click(document.getElementById('data-consent') as HTMLElement);
    vi.mocked(publicBookingApi.quoteDirectBooking).mockResolvedValue({ ...quote, extraOffers: [{ ...offer, unitPrice: 20 }] });
    fireEvent.click(screen.getByTestId('checkout-submit'));
    await screen.findByRole('checkbox', { name: /Kit.*20/ });
    expect(screen.getByRole('checkbox', { name: /Kit/ })).not.toBeChecked();
    expect(document.getElementById('data-consent')).not.toBeChecked();
    expect(publicBookingApi.createDirectBooking).toHaveBeenCalledTimes(1);
  });

  it('CheckoutPage_ThreeSteps_NeverPutThePersonalDataInTheAddress', async () => {
    renderCheckout();
    await goToDetails();
    await fillDetailsAndGoToPayment();

    const search = screen.getByTestId('location-search').textContent ?? '';
    expect(search).toContain('step=3');
    expect(search).toContain('checkin=2026-10-16');
    expect(search.toLowerCase()).not.toMatch(/mario|rossi|example/);
    expect(screen.getByTestId('checkout-review')).toHaveTextContent('Mario Rossi');
  });

  it('CheckoutPage_ThePressOfTheLastButton_MakesOneBookingEvenIfPressedTwice', async () => {
    renderCheckout();
    await goToDetails();
    await fillDetailsAndGoToPayment();

    expect(screen.queryByText(/30 minuti/)).not.toBeInTheDocument();
    fireEvent.click(document.getElementById('data-consent') as HTMLElement);
    await waitFor(() => expect(screen.getByTestId('checkout-submit')).not.toHaveAttribute('aria-disabled'));

    const submit = screen.getByTestId('checkout-submit');
    fireEvent.click(submit);
    fireEvent.click(submit);

    await screen.findByTestId('checkout-payment');
    expect(publicBookingApi.createDirectBooking).toHaveBeenCalledTimes(1);
    const payload = vi.mocked(publicBookingApi.createDirectBooking).mock.calls[0][0] as CreateDirectBookingPayload;
    expect(payload).toMatchObject({ propertyId: PROPERTY_ID, checkInDate: '2026-10-16', checkOutDate: '2026-10-19', numberOfAdults: 2, paymentOption: 'Immediate' });
    expect(payload.consent.dataProcessing).toBe(true);
    expect(screen.getByText(/30 minuti/)).toBeInTheDocument();
    expect(screen.getByTestId('stripe-element')).toBeInTheDocument();
  });

  it('CheckoutPage_LinkOfTheAgency_SendsWhereTheGuestCameFromWithTheBookingAndKeepsItOffTheDevice', async () => {
    Object.defineProperty(document, 'referrer', { value: 'https://www.agenzia.it/case/villa-mare?token=abc', configurable: true });
    try {
      window.localStorage.clear();
      window.sessionStorage.clear();
      renderCheckout('?checkin=2026-10-16&checkout=2026-10-19&guests=2&utm_source=agency-site&utm_medium=link&utm_campaign=estate-2026');
      await goToDetails();
      await fillDetailsAndGoToPayment();
      fireEvent.click(document.getElementById('data-consent') as HTMLElement);
      await waitFor(() => expect(screen.getByTestId('checkout-submit')).not.toHaveAttribute('aria-disabled'));

      fireEvent.click(screen.getByTestId('checkout-submit'));

      await screen.findByTestId('checkout-payment');
      const payload = vi.mocked(publicBookingApi.createDirectBooking).mock.calls[0][0] as CreateDirectBookingPayload;
      expect(payload.attribution).toEqual({ source: 'agency-site', medium: 'link', campaign: 'estate-2026', referrer: 'www.agenzia.it' });
      expect(JSON.stringify(payload.attribution).toLowerCase()).not.toMatch(/mario|rossi|example|token|abc/);
      expect(JSON.stringify({ ...window.localStorage, ...window.sessionStorage })).not.toMatch(/agency-site|estate-2026|agenzia/);
    } finally {
      delete (document as { referrer?: string }).referrer;
    }
  });

  it('CheckoutPage_VisitWithNoSource_SendsNoAttributionAtAll', async () => {
    renderCheckout();
    await goToDetails();
    await fillDetailsAndGoToPayment();
    fireEvent.click(document.getElementById('data-consent') as HTMLElement);
    await waitFor(() => expect(screen.getByTestId('checkout-submit')).not.toHaveAttribute('aria-disabled'));

    fireEvent.click(screen.getByTestId('checkout-submit'));

    await screen.findByTestId('checkout-payment');
    expect(vi.mocked(publicBookingApi.createDirectBooking).mock.calls[0][0]).not.toHaveProperty('attribution');
  });

  it.each([
    [false, undefined],
    [true, { referrer: 'www.google.com' }],
  ] as const)('CheckoutPage_VisitFromASearchEngineWithNoLink_SendsTheHostOnlyWithTheConsentToStatistics (consent: %s)', async (consent, attribution) => {
    Object.defineProperty(document, 'referrer', { value: 'https://www.google.com/search?q=villa+mare', configurable: true });
    try {
      window.localStorage.clear();
      if (consent) writeConsentChoice('accepted');
      renderCheckout();
      await goToDetails();
      await fillDetailsAndGoToPayment();
      fireEvent.click(document.getElementById('data-consent') as HTMLElement);
      await waitFor(() => expect(screen.getByTestId('checkout-submit')).not.toHaveAttribute('aria-disabled'));

      fireEvent.click(screen.getByTestId('checkout-submit'));

      await screen.findByTestId('checkout-payment');
      const payload = vi.mocked(publicBookingApi.createDirectBooking).mock.calls[0][0] as CreateDirectBookingPayload;
      expect(payload.attribution).toEqual(attribution);
    } finally {
      delete (document as { referrer?: string }).referrer;
      window.localStorage.clear();
    }
  });

  it('requires explicit consent to the quoted on-site balance before collecting the guarantee card', async () => {
    vi.mocked(publicBookingApi.quoteDirectBooking).mockResolvedValue({
      ...quote, paymentOptions: { ...quote.paymentOptions, onSiteCardRequired: true },
    });
    vi.mocked(publicBookingApi.createDirectBooking).mockResolvedValue({
      ...created, paymentOption: 'OnSite', clientSecret: '', setupIntentClientSecret: 'seti_test_secret',
    });
    renderCheckout();
    fireEvent.click(await screen.findByRole('radio', { name: /Paga in struttura/ }));
    await goToDetails();
    await fillDetailsAndGoToPayment();
    fireEvent.click(field('data-consent'));
    const submit = screen.getByTestId('checkout-submit');
    expect(submit).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(submit);
    expect(publicBookingApi.createDirectBooking).not.toHaveBeenCalled();
    const cardConsent = screen.getByRole('checkbox', { name: /Autorizzo.*502,50/ });
    fireEvent.click(cardConsent);
    fireEvent.click(submit);
    expect(await screen.findByTestId('checkout-payment')).toHaveTextContent(/Nessun addebito/);
    expect(vi.mocked(publicBookingApi.createDirectBooking).mock.calls[0][0]).toMatchObject({
      paymentOption: 'OnSite', onSiteGuaranteeAmount: 502.5, onSiteGuaranteeCurrency: 'EUR',
    });
  });

  it('CheckoutPage_WithoutTheConsent_DoesNotMakeTheBooking', async () => {
    renderCheckout();
    await goToDetails();
    await fillDetailsAndGoToPayment();

    fireEvent.click(screen.getByTestId('checkout-submit'));

    expect(screen.getByTestId('checkout-submit')).toHaveAttribute('aria-disabled', 'true');
    expect(publicBookingApi.createDirectBooking).not.toHaveBeenCalled();
  });

  it('CheckoutPage_HostThatCannotTakePayments_SaysSoInsteadOfShowingAFormThatWouldFail', async () => {
    vi.mocked(publicOrgApi.getOrgProperty).mockResolvedValue({ ...property, acceptsBookings: false });
    renderCheckout();

    await screen.findByTestId('checkout-payments-off');
    expect(screen.queryByTestId('checkout-step-stay')).not.toBeInTheDocument();
  });
});
