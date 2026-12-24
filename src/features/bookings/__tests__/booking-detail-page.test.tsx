import { bookingFlowSettingsApi } from '@/api/booking-flow-settings.api';
import { routinesApi } from '@/api/routines.api';
import { buildDemoProfile } from '@/lib/demo-profile';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { I18nextProvider } from 'react-i18next';
import { AxiosError, AxiosHeaders } from 'axios';
import type { InternalAxiosRequestConfig } from 'axios';
import i18n from '@/i18n/config';
import { PHONE_QUERY } from '@/hooks/use-media-query';
import { bookingsApi } from '@/api/bookings.api';
import { ApiClient } from '@/api/client';
import { accessCodeApi } from '@/api/access-code.api';
import { checkInWizardApi } from '@/api/checkin-wizard.api';
import { DEFAULT_FEATURE_FLAGS, type FeatureFlags } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import * as serviceRequestsApi from '@/api/service-requests.api';
import { fetchServiceCategories } from '@/api/service-categories.api';
import { alloggiatiApi } from '@/api/alloggiati.api';
import { guestExtraRequestsApi } from '@/api/guest-extra-requests.api';
import { guestRequest } from '@/features/guest-requests/__tests__/guest-request-fixtures';
import { fetchComplianceSummary } from '@/api/compliance.api';
import { toast } from 'sonner';
import { getBookingStatusLabel } from '@/lib/i18n-labels';
import { addDays, todayInRome } from '@/lib/stay-dates';
import type { Booking, Routine } from '@/types';
import { BookingDetailPage } from '../booking-detail-page';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));
vi.mock('@/api/bookings.api', () => ({
  bookingsApi: { getById: vi.fn(), getTimeline: vi.fn(), approveRequest: vi.fn(), getCancellationQuote: vi.fn(), checkIn: vi.fn(), getCheckInSession: vi.fn(), confirmManualCheckIn: vi.fn() },
}));
vi.mock('@/api/alloggiati.api', () => ({ alloggiatiApi: { getStatus: vi.fn() } }));
vi.mock('@/api/guest-extra-requests.api', () => ({
  guestExtraRequestsApi: { list: vi.fn(), count: vi.fn(), get: vi.fn(), approve: vi.fn(), decline: vi.fn(), withdraw: vi.fn() },
}));
vi.mock('@/api/compliance.api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/compliance.api')>()),
  fetchComplianceSummary: vi.fn().mockResolvedValue({
    propertiesPending: { count: 0, items: [] },
    guestCheckInsIncomplete: { count: 0, items: [] },
    checkoutsDue: { count: 0, items: [] },
    alloggiatiFailures: { count: 0, items: [] },
    alloggiatiManualRequired: { count: 0, items: [] },
    turnoversPending: { count: 0, items: [] },
  }),
}));
vi.mock('@/features/alloggiati/components/alloggiati-booking-panel', () => ({
  AlloggiatiBookingPanel: () => createElement('div', { 'data-testid': 'alloggiati-panel-stub' }),
}));
vi.mock('@/api/service-requests.api', () => ({
  fetchServiceRequests: vi.fn(),
  createServiceRequest: vi.fn(),
  fetchSuppliersByProperty: vi.fn(),
  markServiceRequestPaid: vi.fn(),
  markLongRentServiceRequestPaid: vi.fn(),
}));
vi.mock('@/api/service-categories.api', () => ({ fetchServiceCategories: vi.fn() }));
// The tab Pagamento shows «Dati di fatturazione» (FIS-01), which reads its own data: kept off the network here.
vi.mock('@/api/invoice-data.api', () => ({
  getInvoiceData: vi.fn().mockResolvedValue({ bookingId: 'b0c1d2e3-0000-4000-8000-000000000001', invoiceRequested: false }),
  saveInvoiceData: vi.fn(),
}));
vi.mock('@/api/payment-ledger.api', () => ({
  getBookingLedger: vi.fn().mockResolvedValue({ bookingId: 'b0c1d2e3-0000-4000-8000-000000000001', bookingCode: '', channel: '', currency: 'EUR', lines: [], degraded: false }),
  listLedger: vi.fn(),
}));
const denied = vi.hoisted(() => new Set<string>());
vi.mock('@/hooks/use-workspace', () => ({
  useWorkspace: () => ({ hasPermission: (_area: string, permission: string) => !denied.has(permission), contexts: [] }),
}));
vi.mock('@/components/layout/app-shell', () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => createElement('div', null, children),
}));
interface HeaderAction {
  label: string;
  to?: string;
  onClick?: () => void;
  testId?: string;
}
vi.mock('@/components/layout/page-header', () => ({
  PageHeader: ({ title, media, status, action, secondary }: { title: string; media?: React.ReactNode; status?: React.ReactNode; action?: React.ReactNode; secondary?: (HeaderAction | { separator: true })[] }) =>
    createElement(
      'div',
      null,
      createElement('span', { 'data-testid': 'page-header-media' }, media),
      createElement('h1', null, title),
      status,
      action,
      ...(secondary ?? []).flatMap((item, index) => {
        if ('separator' in item) return [];
        return [
          item.to
            ? createElement('a', { key: index, href: item.to, 'data-testid': item.testId }, item.label)
            : createElement('button', { key: index, type: 'button', onClick: item.onClick, 'data-testid': item.testId }, item.label),
        ];
      }),
    ),
}));
vi.mock('@/components/shared/breadcrumb', () => ({ Breadcrumb: () => null }));

const WAIT = { timeout: 5000 };
const BOOKING_ID = 'b0c1d2e3-0000-4000-8000-000000000001';

const editabilityOf = ({ status, source }: Pick<Booking, 'status' | 'source'>): NonNullable<Booking['canEdit']> => {
  if (status === 'Cancelled') return { allowed: false, reason: 'Cancelled' };
  if (status === 'CheckedIn' || status === 'CheckedOut') return { allowed: false, reason: 'Started' };
  return source === 'Manual' ? { allowed: true, reason: null } : { allowed: false, reason: 'SourceLocked' };
};

const booking = (overrides: Partial<Booking> = {}): Booking => {
  const base: Booking = {
    id: BOOKING_ID,
    propertyId: 'property-1',
    userId: 'auth0|host',
    checkInDate: '2027-10-01T00:00:00Z',
    checkOutDate: '2027-10-05T00:00:00Z',
    numberOfGuests: 2,
    numberOfAdults: 2,
    numberOfChildren: 0,
    basePrice: 450,
    cleaningFee: 50,
    touristTax: 12,
    totalPrice: 462,
    currency: 'EUR',
    status: 'Confirmed',
    source: 'Manual',
    guest: { firstName: 'Mario', lastName: 'Rossi', email: 'mario@example.com', phone: '+393331234567', country: 'IT' },
    createdAt: '2026-09-24T08:00:00Z',
    updatedAt: '2026-09-24T08:00:00Z',
    ...overrides,
  };
  return { ...base, canEdit: overrides.canEdit ?? editabilityOf(base) };
};

function axiosError(status: number, data: unknown): AxiosError {
  const config = { headers: new AxiosHeaders() } as InternalAxiosRequestConfig;
  return new AxiosError('Request failed', AxiosError.ERR_BAD_REQUEST, config, {}, {
    status,
    data,
    statusText: '',
    headers: {},
    config,
  });
}

const stayDay = (days: number) => `${addDays(todayInRome(), days)}T00:00:00Z`;

function renderPage(
  url = `/app/short-rent/bookings/${BOOKING_ID}`,
  client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } }),
  flags: Partial<FeatureFlags> = {},
) {
  client.setQueryData(['me'], buildDemoProfile('short-stay'));
  return render(
    createElement(I18nextProvider, { i18n },
      createElement(QueryClientProvider, { client },
        createElement(FeatureFlagsContext.Provider, { value: { flags: { ...DEFAULT_FEATURE_FLAGS, ...flags }, isLoading: false } },
          createElement(MemoryRouter, { initialEntries: [url] },
            createElement(Routes, null,
              createElement(Route, { path: '/app/short-rent/bookings/:id', element: createElement(BookingDetailPage) }),
            ))))),
  );
}

afterEach(() => vi.restoreAllMocks());

beforeEach(async () => {
  vi.clearAllMocks();
  vi.spyOn(checkInWizardApi, 'getTouristTax').mockResolvedValue({
    status: 'Calculated', total: 0, collector: 'Host', collection: { status: 'NotDue', toCollect: 0, refundDue: 0 },
  } as Awaited<ReturnType<typeof checkInWizardApi.getTouristTax>>);
  denied.clear();
  vi.mocked(bookingsApi.getTimeline).mockResolvedValue({ bookingId: BOOKING_ID, events: [] });
  vi.mocked(serviceRequestsApi.fetchServiceRequests).mockResolvedValue({ items: [], total: 0, page: 1, pageSize: 50 });
  vi.mocked(fetchServiceCategories).mockResolvedValue(['cleaning', 'maintenance']);
  vi.mocked(alloggiatiApi.getStatus).mockResolvedValue({ dataComplete: true } as Awaited<ReturnType<typeof alloggiatiApi.getStatus>>);
  await i18n.changeLanguage('it');
});

describe('BookingDetailPage', { timeout: 20000 }, () => {
  it('shows the cancellation terms and the language of the guest when the server sends them', async () => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking({
      cancellationPolicy: { slug: 'strict', name: 'Rigida', customized: false, status: 'NoRefund', fullRefundUntil: null, partialRefundPercent: null,
        partialRefundUntil: null, noRefundFrom: '2026-12-11', channelTermsApply: false },
      guestLanguage: { language: 'en', source: 'CheckIn' },
    }));
    renderPage(`/app/short-rent/bookings/${BOOKING_ID}`);
    expect(await screen.findByTestId('booking-cancellation-terms', undefined, WAIT)).toHaveTextContent('Cancellazione Non più rimborsabile (dal 11 dic)');
    expect(screen.getByTestId('booking-guest-language')).toHaveTextContent('parla inglese');
  });

  it('puts the special request a to-do is about under the focus', async () => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking({ specialRequests: 'Culla in camera' }));
    renderPage(`/app/short-rent/bookings/${BOOKING_ID}?focus=requests`);
    const request = await screen.findByTestId('booking-special-requests', undefined, WAIT);
    expect(request).toHaveTextContent('Culla in camera');
    expect(document.activeElement).toBe(request);
  });

  it('draws no cancellation or language line when the server does not send them', async () => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking({ cancellationPolicy: null }));
    renderPage(`/app/short-rent/bookings/${BOOKING_ID}`);
    await screen.findByTestId('booking-stay-overview', undefined, WAIT);
    expect(screen.queryByTestId('booking-cancellation-terms')).toBeNull();
    expect(screen.queryByTestId('booking-guest-language')).toBeNull();
  });

  it('opens the documents for this stay and offers the authorized host a way into the wizard', async () => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking());
    renderPage(`/app/short-rent/bookings/${BOOKING_ID}?from=calendar`);
    const reference = await screen.findByTestId('booking-stay-reference', undefined, WAIT);
    expect(reference).toHaveTextContent(i18n.t('booking.detailPage.referenceDetails'));
    expect(screen.queryByTestId('booking-review-checkin')).toBeNull();
    const review = screen.getByTestId('booking-tab-guest');
    expect(review.getAttribute('href')).toContain('from=calendar');
    fireEvent.click(review);
    expect(await screen.findByTestId('booking-open-checkin-wizard')).toHaveAttribute('href', `/app/short-rent/bookings/${BOOKING_ID}/check-in?return=documents`);
  });

  it('BookingDetailPage_ExtrasToDecide_ShowsTheBannerOnTopAndTheCountOnTheGuestPortalTab', async () => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking());
    vi.mocked(guestExtraRequestsApi.list).mockResolvedValue({
      items: [guestRequest({ bookingId: BOOKING_ID })],
      counts: { todo: 1, pay: 0, done: 0, closed: 0 },
    });

    renderPage(undefined, undefined, { guestExtraRequestInbox: true, guestPortal: true });

    const banner = await screen.findByTestId('booking-guest-requests-banner', undefined, WAIT);
    expect(banner).toHaveTextContent('1 richiesta da decidere:');
    expect(within(banner).getByTestId('guest-request-approve-req-lukas')).toBeInTheDocument();
    expect(guestExtraRequestsApi.list).toHaveBeenCalledWith('todo', BOOKING_ID);
    expect(screen.getByTestId('booking-tab-portal')).toHaveAccessibleName(/1 richiesta extra da decidere/);
  });

  it('BookingDetailPage_InboxOff_AsksNothingAndShowsNoBanner', async () => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking());

    renderPage(undefined, undefined, { guestPortal: true });

    await screen.findByTestId('booking-stay-reference', undefined, WAIT);
    expect(guestExtraRequestsApi.list).not.toHaveBeenCalled();
    expect(screen.queryByTestId('booking-guest-requests-banner')).not.toBeInTheDocument();
  });

  it('BookingDetailPage_OtaStayToVerify_HasItsNoticeOnTheStayTabAndNotOnTheOthers', async () => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking({ source: 'Airbnb', otaSource: 'Airbnb', otaReviewReason: 'BlockRemoved' }));

    const stay = renderPage();
    const notice = await screen.findByTestId('ota-review-notice', undefined, WAIT);
    expect(within(screen.getByRole('tabpanel')).getByTestId('ota-review-notice')).toBe(notice);
    expect(within(notice).getByTestId('ota-review-resolve')).toBeInTheDocument();
    stay.unmount();

    renderPage(`/app/short-rent/bookings/${BOOKING_ID}?tab=guest`);
    expect(await screen.findByTestId('alloggiati-panel-stub', undefined, WAIT)).toBeInTheDocument();
    expect(screen.queryByTestId('ota-review-notice')).not.toBeInTheDocument();
  });

  it('keeps the guest status readable when the operator cannot save guest records', async () => {
    denied.add('alloggiati.submit');
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking());
    renderPage(`/app/short-rent/bookings/${BOOKING_ID}?tab=guest`);
    expect(await screen.findByTestId('alloggiati-panel-stub', undefined, WAIT)).toBeInTheDocument();
    expect(screen.queryByTestId('booking-open-checkin-wizard')).not.toBeInTheDocument();
  });

  it.each(['it', 'en'])('BookingDetailPage_Title_IsTheGuestAndTheCodeIsTheOneTheGuestKnows (%s)', async (lng) => {
    await i18n.changeLanguage(lng);
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking({ bookingCode: 'ABCDE-12345' }));

    renderPage();

    expect(await screen.findByRole('heading', { name: 'Mario Rossi' }, WAIT)).toBeInTheDocument();
    expect(screen.getByText('ABCDE-12345')).toBeInTheDocument();
    expect(screen.queryByText(BOOKING_ID.slice(0, 8))).not.toBeInTheDocument();
    expect(screen.queryByText(/Booking #/)).not.toBeInTheDocument();
  });

  it.each([
    [{ source: 'Direct', origin: 'AgencySite', originChannel: null }, "Sito dell'agenzia"],
    [{ source: 'Airbnb', otaSource: 'Airbnb', origin: 'Portal', originChannel: 'Airbnb' }, 'Portale Airbnb'],
    [{ source: 'Manual', origin: 'Manual', originChannel: null }, 'Manuale'],
  ] as const)('BookingDetailPage_BookingWithAnOrigin_ShowsWhereItCameFromInTheStayTab (%j)', async (overrides, word) => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking(overrides));

    renderPage();

    expect(await screen.findByTestId('booking-origin-badge', undefined, WAIT)).toHaveTextContent(word);
    expect(screen.getAllByTestId('booking-origin-badge')).toHaveLength(1);
  });

  it('BookingDetailPage_BookingFromCasaZensSite_ShowsOnlyTheLogoOfCasaZen', async () => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking({ source: 'Direct', origin: 'CasaZenSite', originChannel: null }));

    renderPage();

    const source = await screen.findByTestId('booking-detail-source', undefined, WAIT);
    expect(source.querySelector('img')).toHaveAttribute('src', '/brand/lockup.svg');
    expect(screen.queryByTestId('booking-origin-badge')).not.toBeInTheDocument();
  });

  it('BookingDetailPage_AnswerWithNoOrigin_ShowsNoOriginBadge', async () => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking({ source: 'Direct' }));

    renderPage();

    expect(await screen.findByTestId('booking-detail-source', undefined, WAIT)).toBeInTheDocument();
    expect(screen.queryByTestId('booking-origin-badge')).not.toBeInTheDocument();
  });

  it('BookingDetailPage_Header_ShowsTheInitialsOfTheGuestBeforeTheName', async () => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking());

    renderPage();

    expect(await screen.findByRole('heading', { name: 'Mario Rossi' }, WAIT)).toBeInTheDocument();
    expect(screen.getByTestId('page-header-media').querySelector('[data-monogram]')).toHaveTextContent('MR');
  });

  it('BookingDetailPage_PendingManualBooking_ConfirmsItFromTheDialog', async () => {
    vi.mocked(bookingsApi.getById)
      .mockResolvedValueOnce(booking({ status: 'Pending' }))
      .mockResolvedValue(booking({ status: 'Confirmed' }));
    vi.mocked(bookingsApi.approveRequest).mockResolvedValue(booking({ status: 'Confirmed' }));

    renderPage();

    fireEvent.click(await screen.findByTestId('booking-guidance-trigger', undefined, WAIT));
    expect(await screen.findByTestId('booking-pending-manual', undefined, WAIT)).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('open-confirm-booking'));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: i18n.t('booking.confirm.submit') }));

    await waitFor(() => expect(bookingsApi.approveRequest).toHaveBeenCalledWith(BOOKING_ID));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument(), WAIT);
    await waitFor(
      () => expect(screen.getByTestId('booking-detail-status')).toHaveTextContent(getBookingStatusLabel('Confirmed', i18n.t)),
      WAIT,
    );
    expect(screen.queryByTestId('open-confirm-booking')).not.toBeInTheDocument();
  });

  it('BookingDetailPage_PayAtThePropertyRequestAwaitingTheHost_IsConfirmedThroughTheSameAction', async () => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(
      booking({ status: 'Pending', source: 'Direct', paymentOption: 'OnSite', onSiteRequestState: 'AwaitingHostApproval' }),
    );
    vi.mocked(bookingsApi.approveRequest).mockResolvedValue(booking({ status: 'Confirmed', source: 'Direct' }));

    renderPage();

    fireEvent.click(await screen.findByTestId('booking-guidance-trigger', undefined, WAIT));
    fireEvent.click(await screen.findByTestId('open-confirm-booking', undefined, WAIT));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: i18n.t('booking.confirm.submit') }));

    await waitFor(() => expect(bookingsApi.approveRequest).toHaveBeenCalledWith(BOOKING_ID));
    expect(screen.queryByTestId('booking-pending-manual')).not.toBeInTheDocument();
  });

  it('BookingDetailPage_CheckoutHoldWaitingForPayment_CannotBeConfirmedByTheHost', async () => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking({ status: 'Pending', source: 'Direct', paymentOption: 'Immediate' }));

    renderPage();

    expect(await screen.findByTestId('open-cancel-booking', undefined, WAIT)).toBeInTheDocument();
    expect(screen.queryByTestId('open-confirm-booking')).not.toBeInTheDocument();
  });

  it('BookingDetailPage_ConfirmRejected_ShowsTheApiErrorInTheDialog', async () => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking({ status: 'Pending' }));
    vi.mocked(bookingsApi.approveRequest).mockRejectedValue(
      axiosError(409, { status: 409, code: 'booking_dates_unavailable', detail: 'Date non disponibili.' }),
    );

    renderPage();

    fireEvent.click(await screen.findByTestId('booking-guidance-trigger', undefined, WAIT));
    fireEvent.click(await screen.findByTestId('open-confirm-booking', undefined, WAIT));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: i18n.t('booking.confirm.submit') }));

    expect(await within(dialog).findByRole('alert', undefined, WAIT)).toHaveTextContent(
      i18n.t('apiErrors.codes.bookingDatesUnavailable'),
    );
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('BookingDetailPage_ConfirmedBookingFromTheBookingSite_OffersCancelButNotEditNorConfirmAndSaysWhy', async () => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking({ source: 'Direct' }));

    renderPage();

    expect(await screen.findByTestId('open-cancel-booking', undefined, WAIT)).toBeInTheDocument();
    expect(screen.queryByTestId('edit-booking')).not.toBeInTheDocument();
    expect(screen.getByTestId('booking-edit-locked')).toHaveAttribute('data-reason', 'SourceLocked');
    expect(screen.queryByTestId('open-confirm-booking')).not.toBeInTheDocument();
  });

  it('BookingDetailPage_ConfirmedBookingFromTheBookingSite_OffersEditWhenTheApiSaysItMayBeChanged', async () => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(
      booking({ source: 'Direct', changeOptions: { canEdit: true, canCancel: true }, canEdit: { allowed: true, reason: null } }),
    );

    renderPage();

    expect(await screen.findByTestId('edit-booking', undefined, WAIT)).toBeInTheDocument();
    expect(screen.getByTestId('open-cancel-booking')).toBeInTheDocument();
    expect(screen.queryByTestId('booking-edit-locked')).not.toBeInTheDocument();
  });

  describe('a booking of a channel (E08/F03/US02, NF-75, NF-76)', () => {
    const closedChannel: NonNullable<Booking['changeOptions']> = {
      canEdit: false,
      canCancel: false,
      reasonCode: 'ota_booking_change_not_allowed',
      guidanceKey: 'OtaChannelModifyGuidanceAirbnb',
      channel: 'Airbnb',
      cancelReasonCode: 'ota_booking_cancel_not_allowed',
      cancelGuidanceKey: 'OtaChannelCancelGuidanceAirbnb',
    };

    it('BookingDetailPage_ChannelClosedForBoth_OffersNeitherAndSaysHowToAskTheGuestOrTheChannel', async () => {
      vi.mocked(bookingsApi.getById).mockResolvedValue(
        booking({ source: 'Airbnb', otaSource: 'Airbnb', changeOptions: closedChannel, canEdit: { allowed: false, reason: 'SourceLocked' } }),
      );

      renderPage();

      const guidance = await screen.findByTestId('booking-channel-guidance', undefined, WAIT);
      expect(within(guidance).getAllByTestId('ota-change-guidance')).toHaveLength(2);
      expect(guidance).toHaveTextContent("Per modificare questa prenotazione di Airbnb chiedi all'ospite di richiedere la modifica su Airbnb.");
      expect(guidance).toHaveTextContent("Per cancellare questa prenotazione di Airbnb chiedi all'ospite di annullarla su Airbnb.");
      expect(screen.queryByTestId('edit-booking')).not.toBeInTheDocument();
      expect(screen.queryByTestId('open-cancel-booking')).not.toBeInTheDocument();
      expect(screen.queryByTestId('booking-edit-locked')).not.toBeInTheDocument();
    });

    it('BookingDetailPage_ChannelOpenForTheCancellation_OffersCancelAndSaysOnlyHowToChange', async () => {
      vi.mocked(bookingsApi.getById).mockResolvedValue(
        booking({
          source: 'Airbnb',
          otaSource: 'Airbnb',
          changeOptions: { ...closedChannel, canCancel: true, cancelReasonCode: null, cancelGuidanceKey: null },
          canEdit: { allowed: false, reason: 'SourceLocked' },
        }),
      );

      renderPage();

      expect(await screen.findByTestId('open-cancel-booking', undefined, WAIT)).toBeInTheDocument();
      const guidance = screen.getByTestId('booking-channel-guidance');
      expect(within(guidance).getAllByTestId('ota-change-guidance')).toHaveLength(1);
      expect(guidance).toHaveTextContent(/Per modificare questa prenotazione di Airbnb/);
    });

    it('BookingDetailPage_CancelledBookingOfAChannel_ShowsNoActionAndNoSentence', async () => {
      vi.mocked(bookingsApi.getById).mockResolvedValue(
        booking({
          source: 'Airbnb',
          status: 'Cancelled',
          changeOptions: { canEdit: false, canCancel: false, reasonCode: 'booking_not_editable', channel: 'Airbnb', cancelReasonCode: 'booking_already_cancelled' },
          canEdit: { allowed: false, reason: 'Cancelled' },
        }),
      );

      renderPage();

      expect(await screen.findByTestId('booking-detail-status', undefined, WAIT)).toBeInTheDocument();
      expect(screen.queryByTestId('edit-booking')).not.toBeInTheDocument();
      expect(screen.queryByTestId('open-cancel-booking')).not.toBeInTheDocument();
      expect(screen.queryByTestId('booking-channel-guidance')).not.toBeInTheDocument();
    });
  });

  it('BookingDetailPage_CancelledBooking_ShowsTheHostReasonAndNoActions', async () => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(
      booking({ status: 'Cancelled', cancellationNote: 'Caldaia guasta' }),
    );

    renderPage();

    expect(await screen.findByTestId('booking-cancellation-note', undefined, WAIT)).toHaveTextContent('Caldaia guasta');
    expect(screen.queryByTestId('open-cancel-booking')).not.toBeInTheDocument();
    expect(screen.queryByTestId('edit-booking')).not.toBeInTheDocument();
    expect(screen.queryByTestId('open-confirm-booking')).not.toBeInTheDocument();
    expect(screen.queryByTestId('open-checkout-wizard')).not.toBeInTheDocument();
  });

  it('keeps the stay visible when the mode fails and retries before offering a manual action', async () => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking({ status: 'Confirmed', checkInDate: stayDay(0), checkOutDate: stayDay(2) }));
    const settings = vi.spyOn(bookingFlowSettingsApi, 'get').mockRejectedValue(new Error('unavailable'));
    renderPage();
    const warning = await screen.findByText(i18n.t('bookingFlow.loadError'), undefined, WAIT);
    expect(screen.queryByTestId('open-register-arrival')).toBeNull();
    expect(screen.getByTestId('booking-stay-reference')).toBeVisible();
    settings.mockResolvedValue({
      arrivalMode: 'Manual', departureMode: 'Automatic', checkInLinkMode: 'Automatic', checkInLinkDaysBefore: 3,
      maxCheckInLinkDaysBefore: 10, propertyReadyMode: 'Manual', propertyReadyTrigger: 'CheckOut', isDefault: false,
    });
    fireEvent.click(within(warning).getByRole('button'));
    expect(await screen.findByTestId('open-register-arrival', undefined, WAIT)).toBeInTheDocument();
    expect(warning).not.toBeInTheDocument();
    expect(screen.queryByText(i18n.t('bookingFlow.automaticRegistration'))).toBeNull();
  });

  function renderManualMode() {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    client.setQueryData(['org-settings', 'booking-flow'], { arrivalMode: 'Manual', departureMode: 'Manual' });
    return renderPage(undefined, client);
  }

  it('BookingDetailPage_CheckedInStay_OffersTheCheckOutWizard', async () => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(
      booking({ status: 'CheckedIn', checkInDate: stayDay(-1), checkOutDate: stayDay(3) }),
    );

    renderManualMode();

    expect(screen.queryByTestId('open-register-arrival')).not.toBeInTheDocument();
    const link = await screen.findByTestId('open-checkout-wizard', undefined, WAIT);
    expect(link).toHaveAttribute('href', `/app/short-rent/bookings/${BOOKING_ID}/checkout`);
    expect(screen.queryByTestId('open-confirm-booking')).not.toBeInTheDocument();
  });

  it('BookingDetailPage_ConfirmedStayBeforeTheDepartureDay_DoesNotOfferTheCheckOut', async () => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking({ status: 'Confirmed' }));

    renderPage();

    expect(await screen.findByTestId('open-cancel-booking', undefined, WAIT)).toBeInTheDocument();
    expect(screen.queryByTestId('open-checkout-wizard')).not.toBeInTheDocument();
  });

  it('BookingDetailPage_ConfirmedStayWithIncompleteGuestData_LeadsTheHostToTheCheckInWizard', async () => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(
      booking({ status: 'Confirmed', checkInDate: stayDay(5), checkOutDate: stayDay(8) }),
    );
    vi.mocked(alloggiatiApi.getStatus).mockResolvedValue({ dataComplete: false } as Awaited<ReturnType<typeof alloggiatiApi.getStatus>>);

    renderPage();

    fireEvent.click(await screen.findByTestId('booking-guidance-trigger', undefined, WAIT));
    const link = await screen.findByTestId('booking-next-check-in-wizard', undefined, WAIT);
    expect(link).toHaveAttribute('href', `/app/short-rent/bookings/${BOOKING_ID}/check-in`);
    expect(screen.getByTestId('booking-next-step')).toHaveAttribute('data-next-step', 'completeGuestData');
  });

  it('BookingDetailPage_ConfirmedStayWithCompleteGuestData_DoesNotSendTheHostToTheWizard', async () => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(
      booking({ status: 'Confirmed', checkInDate: stayDay(5), checkOutDate: stayDay(8) }),
    );

    renderPage();

    fireEvent.click(await screen.findByTestId('booking-guidance-trigger', undefined, WAIT));
    expect(await screen.findByTestId('booking-next-step', undefined, WAIT)).toHaveAttribute('data-next-step', 'allInOrder');
    expect(screen.queryByTestId('booking-next-check-in-wizard')).not.toBeInTheDocument();
  });

  it('BookingDetailPage_ConfirmedStayPastTheDepartureDay_OffersTheCheckOutWizard', async () => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(
      booking({ status: 'Confirmed', checkInDate: '2025-03-01T00:00:00Z', checkOutDate: '2025-03-04T00:00:00Z' }),
    );

    renderManualMode();


    expect(await screen.findByTestId('open-checkout-wizard', undefined, WAIT)).toBeInTheDocument();
  });

  it.each(['Confirmed', 'CheckedIn'] as const)('does not prompt manual registration on %s stays in automatic mode', async status => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    client.setQueryData(['org-settings', 'booking-flow'], { arrivalMode: 'Automatic', departureMode: 'Automatic' });
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking({
      status, checkInDate: stayDay(status === 'Confirmed' ? 0 : -2), checkOutDate: stayDay(status === 'Confirmed' ? 2 : 0),
    }));
    renderPage(undefined, client);
    expect(await screen.findByTestId('booking-detail-status', undefined, WAIT)).toBeInTheDocument();
    expect(screen.getAllByText(i18n.t('bookingFlow.automaticRegistration'))).toHaveLength(status === 'Confirmed' ? 2 : 1);
    expect(screen.queryByTestId('booking-guidance-trigger')).not.toBeInTheDocument();
    expect(screen.queryByTestId('open-register-arrival')).not.toBeInTheDocument();
    expect(screen.queryByTestId('open-checkout-wizard')).not.toBeInTheDocument();
  });

  it('BookingDetailPage_ConfirmedStayRegisteredLate_RegistersTheArrivalAndWarnsAboutMissingGuestData', async () => {
    const stay = { checkInDate: stayDay(-1), checkOutDate: stayDay(2) };
    vi.mocked(bookingsApi.getById)
      .mockResolvedValueOnce(booking({ status: 'Confirmed', ...stay }))
      .mockResolvedValue(booking({ status: 'CheckedIn', ...stay }));
    vi.mocked(alloggiatiApi.getStatus).mockResolvedValue({ dataComplete: false } as Awaited<ReturnType<typeof alloggiatiApi.getStatus>>);
    vi.mocked(bookingsApi.checkIn).mockResolvedValue({ ...booking({ status: 'CheckedIn', ...stay }), guestDataComplete: false });

    renderManualMode();


    fireEvent.click(await screen.findByTestId('open-register-arrival', undefined, WAIT));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByTestId('register-arrival-late')).toBeInTheDocument();
    const incomplete = await within(dialog).findByTestId('guest-data-incomplete', undefined, WAIT);
    expect(within(incomplete).getByTestId('guest-data-complete-link')).toHaveAttribute(
      'href',
      `/app/short-rent/bookings/${BOOKING_ID}?tab=alloggiati`,
    );
    fireEvent.click(within(dialog).getByTestId('register-arrival-submit'));

    await waitFor(() => expect(bookingsApi.checkIn).toHaveBeenCalledWith(BOOKING_ID));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument(), WAIT);
    expect(toast.warning).toHaveBeenCalledWith(
      i18n.t('booking.arrival.registeredDataIncomplete'),
      expect.objectContaining({ action: expect.objectContaining({ label: i18n.t('booking.arrival.completeGuestData') }) }),
    );
    await waitFor(
      () => expect(screen.getByTestId('booking-detail-status')).toHaveTextContent(getBookingStatusLabel('CheckedIn', i18n.t)),
      WAIT,
    );
    expect(screen.queryByTestId('open-register-arrival')).not.toBeInTheDocument();
  });

  it('BookingDetailPage_RegisterArrivalRejected_ShowsTheApiErrorInTheDialog', async () => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking({ status: 'Confirmed', checkInDate: stayDay(0), checkOutDate: stayDay(3) }));
    vi.mocked(alloggiatiApi.getStatus).mockResolvedValue({ dataComplete: true } as Awaited<ReturnType<typeof alloggiatiApi.getStatus>>);
    vi.mocked(bookingsApi.checkIn).mockRejectedValue(
      axiosError(409, { status: 409, code: 'booking_already_checked_in', detail: 'Già registrato.' }),
    );

    renderManualMode();


    fireEvent.click(await screen.findByTestId('open-register-arrival', undefined, WAIT));
    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByTestId('guest-data-complete', undefined, WAIT)).toBeInTheDocument();
    expect(within(dialog).queryByTestId('register-arrival-late')).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getByTestId('register-arrival-submit'));

    expect(await within(dialog).findByRole('alert', undefined, WAIT)).toHaveTextContent(
      i18n.t('apiErrors.codes.bookingAlreadyCheckedIn'),
    );
    expect(toast.success).not.toHaveBeenCalled();
  });

  it.each([
    ['a future stay', { status: 'Confirmed' as const, checkInDate: stayDay(1), checkOutDate: stayDay(3) }],
    ['a stay whose departure day has passed', { status: 'Confirmed' as const, checkInDate: stayDay(-3), checkOutDate: stayDay(-1) }],
    ['a checked-in stay', { status: 'CheckedIn' as const, checkInDate: stayDay(-1), checkOutDate: stayDay(1) }],
  ])('BookingDetailPage_RegisterArrival_NotOfferedFor %s', async (_, stay) => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking(stay));

    renderPage();

    expect(await screen.findByTestId('booking-detail-status', undefined, WAIT)).toBeInTheDocument();
    expect(screen.queryByTestId('open-register-arrival')).not.toBeInTheDocument();
  });

  it.each(['Completo', 'AlloggiatiInviato'] as const)('closes %s without a host confirmation when guest details are complete', async (status) => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking());
    vi.mocked(bookingsApi.getCheckInSession).mockResolvedValue({ status, canIssueLink: false });
    const confirm = vi.spyOn(checkInWizardApi, 'confirm');
    renderPage(`/app/short-rent/bookings/${BOOKING_ID}?tab=guest`);
    await screen.findByTestId('checkin-session-badge', undefined, WAIT);
    await waitFor(() => expect(checkInWizardApi.getTouristTax).toHaveBeenCalledWith(BOOKING_ID));
    expect(screen.queryByTestId('booking-open-checkin-wizard')).toBeNull();
    expect(screen.queryByTestId('booking-tax-reminder')).toBeNull();
    expect(confirm).not.toHaveBeenCalled();
  });

  it.each([true, false])('shows a balance in the booking independently of online submission (%s)', async (submitted) => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking());
    vi.mocked(bookingsApi.getCheckInSession).mockResolvedValue({ status: submitted ? 'Completo' : null, canIssueLink: false });
    vi.mocked(checkInWizardApi.getTouristTax).mockResolvedValue({
      status: 'Calculated', total: 12, collector: 'Host',
      collection: { status: 'ToCollect', currency: 'CHF', toCollect: 4, refundDue: 0, collectedAmount: 0, refundedAmount: 0 },
    } as Awaited<ReturnType<typeof checkInWizardApi.getTouristTax>>);
    renderPage(`/app/short-rent/bookings/${BOOKING_ID}`);
    const reminder = await screen.findByTestId('booking-tax-reminder', undefined, WAIT);
    expect(reminder).toHaveTextContent(/4,00.*CHF/);
    expect(reminder).not.toHaveTextContent('12,00');
  });

  it('removes the separate reminder once the property records the balance, without submitting check-in', async () => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking({ origin: 'Portal', source: 'Expedia' }));
    vi.mocked(bookingsApi.getCheckInSession).mockResolvedValue({ status: 'Completo', canIssueLink: false });
    const paid = { status: 'PaidAtProperty', currency: 'CHF', toCollect: 0, refundDue: 0 } as Awaited<ReturnType<typeof checkInWizardApi.recordTouristTaxPaidAtProperty>>;
    const record = vi.spyOn(checkInWizardApi, 'recordTouristTaxPaidAtProperty').mockResolvedValue(paid);
    const confirm = vi.spyOn(checkInWizardApi, 'confirm');
    vi.mocked(checkInWizardApi.getTouristTax).mockResolvedValue({
      status: 'Calculated', total: 12, collector: 'Host', collection: paid,
    } as Awaited<ReturnType<typeof checkInWizardApi.getTouristTax>>).mockResolvedValueOnce({
      status: 'Calculated', total: 12, collector: 'Host', collectorSource: 'Default',
      collection: { status: 'ToCollect', currency: 'CHF', toCollect: 12, refundDue: 0, collectedAmount: 0, refundedAmount: 0 },
    } as Awaited<ReturnType<typeof checkInWizardApi.getTouristTax>>);
    renderPage(`/app/short-rent/bookings/${BOOKING_ID}?tab=guest`);
    const reminder = await screen.findByTestId('booking-tax-reminder', undefined, WAIT);
    expect(reminder).toHaveTextContent('Verifica chi incassa');
    fireEvent.click(within(reminder).getByTestId('tax-collection-paid-at-property'));
    await waitFor(() => expect(record).toHaveBeenCalledWith(BOOKING_ID));
    await waitFor(() => expect(screen.queryByTestId('booking-tax-reminder')).toBeNull());
    expect(confirm).not.toHaveBeenCalled();
    expect(screen.queryByTestId('booking-open-checkin-wizard')).toBeNull();
  });

  it('asks who collects an unknown OTA tax before suggesting a payment', async () => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking());
    vi.mocked(checkInWizardApi.getTouristTax).mockResolvedValue({
      status: 'Calculated', collectorNeeded: true, collector: null, total: 12,
    } as Awaited<ReturnType<typeof checkInWizardApi.getTouristTax>>);
    renderPage(`/app/short-rent/bookings/${BOOKING_ID}`);
    expect(await screen.findByTestId('booking-tax-reminder', undefined, WAIT)).toHaveTextContent('Verifica chi incassa');
    expect(screen.queryByTestId('tax-collection-paid-at-property')).toBeNull();
  });

  it('takes the host from a submitted online check-in to the guest details of Alloggiati Web', async () => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking());
    vi.mocked(bookingsApi.getCheckInSession).mockResolvedValue({ status: 'Completo', canIssueLink: false });

    renderPage(`/app/short-rent/bookings/${BOOKING_ID}?tab=guest`);

    expect(await screen.findByText(i18n.t('checkin.link.completed'), undefined, WAIT)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Vai ai dati degli ospiti' }));
    const card = screen.getByTestId('booking-alloggiati-card');
    expect(card).toHaveFocus();
    expect(within(card).getByTestId('alloggiati-panel-stub')).toBeInTheDocument();
  });

  it('shows in the check-in card where the identity verification of the guest stands', async () => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking());
    vi.mocked(bookingsApi.getCheckInSession).mockResolvedValue({ status: 'Completo', canIssueLink: false });
    const none = { count: 0, items: [] };
    vi.mocked(fetchComplianceSummary).mockResolvedValueOnce({
      propertiesPending: none,
      guestCheckInsIncomplete: none,
      checkoutsDue: none,
      alloggiatiFailures: none,
      alloggiatiManualRequired: none,
      turnoversPending: none,
      identityPending: {
        count: 1,
        items: [{ id: BOOKING_ID, label: 'Mario Rossi', action: 'VerifyIdentity', propertyId: null, bookingId: BOOKING_ID, light: 'Red', reason: 'identity_missing' }],
      },
    });

    renderPage(`/app/short-rent/bookings/${BOOKING_ID}?tab=guest`);

    const identity = await screen.findByTestId('booking-identity-status', undefined, WAIT);
    expect(within(screen.getByTestId('checkin-link-panel')).getByTestId('booking-identity-status')).toBe(identity);
    expect(identity).toHaveTextContent(i18n.t('checkin.link.identity.linkClosed'));
  });

  it('lets the agency remind the guest and view the code after confirming identity when email delivery failed', async () => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking({ checkInDate: stayDay(0), checkOutDate: stayDay(2) }));
    vi.mocked(bookingsApi.getCheckInSession).mockResolvedValue({
      status: 'InCompilazione', showCheckInFollowUp: true, canIssueLink: true, emailStatus: 'Failed', emailError: 'rejected',
    });
    const get = ApiClient.get.bind(ApiClient);
    vi.spyOn(ApiClient, 'get').mockImplementation((path, ...args) =>
      path === `/bookings/${BOOKING_ID}/guest-portal`
        ? Promise.resolve({ url: 'https://guest.example.test/arrival', eligible: true }) as ReturnType<typeof ApiClient.get>
        : get(path, ...args));
    const remind = vi.spyOn(ApiClient, 'post').mockResolvedValue(undefined);
    vi.spyOn(checkInWizardApi, 'getState').mockResolvedValue({ issues: [] } as Awaited<ReturnType<typeof checkInWizardApi.getState>>);
    const getCode = vi.spyOn(accessCodeApi, 'getForBooking').mockResolvedValue({ code: '2468' });
    vi.mocked(bookingsApi.confirmManualCheckIn).mockImplementation(async () => {
      vi.mocked(bookingsApi.getCheckInSession).mockResolvedValue({
        status: 'Completo', manualReleaseAt: stayDay(0), showCheckInFollowUp: true, canIssueLink: false,
      });
    });

    renderPage(`/app/short-rent/bookings/${BOOKING_ID}?tab=guest`, undefined, {
      guestPortal: true, checkInFollowUp: true, checkInIdentityVerification: true,
    });

    const reminder = await screen.findByRole('button', { name: 'Sollecita via email' });
    expect(screen.getByTestId('checkin-link-email')).toHaveTextContent('rifiutato');
    fireEvent.click(reminder);
    await screen.findByText('Sollecito messo in coda per l’invio.');
    expect(remind).toHaveBeenCalledWith(`/bookings/${BOOKING_ID}/guest-portal/resend`);

    const unlock = await screen.findByRole('button', { name: 'Conferma e sblocca il codice' });
    expect(unlock).toBeDisabled();
    expect(getCode).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Confermo di aver verificato l’identità dell’ospite.' }));
    fireEvent.click(unlock);
    const show = await screen.findByRole('button', { name: 'Mostra il codice' });
    expect(bookingsApi.confirmManualCheckIn).toHaveBeenCalledWith(BOOKING_ID);
    expect(getCode).not.toHaveBeenCalled();
    fireEvent.click(show);
    expect(await screen.findByText('2468')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Nascondi il codice' }));
    expect(screen.queryByText('2468')).not.toBeInTheDocument();
  });

  it('BookingDetailPage_AlloggiatiTabInTheUrl_OpensTheDocumentsTab', async () => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking());

    renderPage(`/app/short-rent/bookings/${BOOKING_ID}?tab=alloggiati`);

    expect(await screen.findByTestId('alloggiati-panel-stub', undefined, WAIT)).toBeInTheDocument();
    expect(screen.getByTestId('booking-tab-guest')).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(screen.getByTestId('booking-tab-details'));
    expect(await screen.findByTestId('booking-detail-status', undefined, WAIT)).toBeInTheDocument();
    expect(screen.queryByTestId('alloggiati-panel-stub')).not.toBeInTheDocument();
  });

  // UI-07 (Tabs): the tabs are links with the tab in the address, so that the other parameters stay and the address can be shared.
  it('BookingDetailPage_Tabs_AreLinksThatKeepTheRestOfTheAddressAndTheTestIds', async () => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking());
    const startedAt = '2026-10-04T08:13:00.000Z';
    vi.mocked(bookingsApi.getTimeline).mockResolvedValue({
      bookingId: BOOKING_ID,
      events: [{ kind: 'CheckoutWizardStarted', at: startedAt, state: 'Done', data: {} }],
    });

    renderPage(`/app/short-rent/bookings/${BOOKING_ID}?from=calendar`);

    expect(await screen.findByTestId('booking-detail-status', undefined, WAIT)).toBeInTheDocument();
    expect(screen.getByRole('tablist', { name: i18n.t('booking.detailPage.tabsLabel') })).toBeInTheDocument();
    expect(screen.queryByTestId('booking-recent')).toBeNull();
    expect(screen.getByTestId('booking-tab-details')).toHaveAttribute('href', `/app/short-rent/bookings/${BOOKING_ID}?from=calendar`);
    expect(screen.getByTestId('booking-tab-guest')).toHaveAttribute(
      'href',
      `/app/short-rent/bookings/${BOOKING_ID}?from=calendar&tab=guest`,
    );
    // The fourth tab of the old page is gone: its links (`?tab=alloggiati`) open Documenti.
    expect(screen.queryByTestId('booking-tab-alloggiati')).not.toBeInTheDocument();

    expect(screen.queryByTestId('booking-tab-history')).toBeNull();
    expect(screen.getByRole('heading', { name: i18n.t('booking.stayHistory') })).toBeVisible();
    expect(bookingsApi.getTimeline).toHaveBeenCalledWith(BOOKING_ID);
    const timeline = await screen.findByRole('list', { name: i18n.t('booking.timeline.label') }, WAIT);
    const event = within(timeline).getByRole('listitem');
    expect(event).toHaveTextContent(i18n.t('booking.timeline.kind.CheckoutWizardStarted'));
    expect(event).toHaveTextContent(i18n.t('booking.timeline.guidedCheckoutHelp'));
    expect(within(event).getByRole('time')).toHaveAttribute('datetime', startedAt);
  });

  it('opens old history links on the stay and preserves server order even for equal timestamps', async () => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking());
    const kinds = ['Created', 'Confirmed', 'CheckInLinkSent', 'GuestDocumentsReceived'] as const;
    vi.mocked(bookingsApi.getTimeline).mockResolvedValue({
      bookingId: BOOKING_ID,
      events: kinds.map(kind => ({ kind, at: '2026-10-04T08:13:00Z', state: 'Done' as const, data: {} })),
    });
    renderPage(`/app/short-rent/bookings/${BOOKING_ID}?tab=history`);
    const history = await screen.findByTestId('booking-timeline', undefined, WAIT);
    expect(screen.getByTestId('booking-tab-details')).toHaveAttribute('aria-selected', 'true');
    const rows = within(history).getAllByRole('listitem');
    expect(rows).toHaveLength(kinds.length);
    kinds.forEach((kind, index) => expect(rows[index]).toHaveTextContent(i18n.t(`booking.timeline.kind.${kind}`)));
  });

  it('BookingDetailPage_PaymentTab_PricePerNightIsLodgingOnlyWithoutTaxAndCleaning', async () => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking());

    renderPage();

    fireEvent.click(await screen.findByRole('tab', { name: i18n.t('booking.detailPage.tabs.payment') }, WAIT));

    expect(screen.getByTestId('booking-price-per-night')).toHaveTextContent(
      i18n.t('booking.detailPage.lodgingPerNight', { count: 4, perNight: '100,00 €' }),
    );
    expect(screen.getByTestId('booking-price-total')).toHaveTextContent('462,00 €');
    expect(screen.getByText(i18n.t('booking.detailPage.cleaningFee'))).toBeInTheDocument();
    expect(screen.getByText(i18n.t('booking.detailPage.touristTax'))).toBeInTheDocument();
  });

  it('BookingDetailPage_ServerError_ShowsLoadErrorNotNotFound', async () => {
    vi.mocked(bookingsApi.getById).mockRejectedValue(axiosError(500, { status: 500, title: 'Errore' }));

    renderPage();

    expect(await screen.findByTestId('booking-load-error', undefined, WAIT)).toBeInTheDocument();
    expect(screen.queryByText(i18n.t('booking.detailPage.notFound'))).not.toBeInTheDocument();
  });

  it('BookingDetailPage_BookingInTheCacheFromAnEarlierVisit_IsReadAgainWhenThePageOpens', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
    client.setQueryData(['bookings', BOOKING_ID], booking({ numberOfGuests: 5, numberOfAdults: 5 }));
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking({ numberOfGuests: 2, numberOfAdults: 2 }));

    renderPage(undefined, client);

    await waitFor(() => expect(bookingsApi.getById).toHaveBeenCalledTimes(1), WAIT);
    expect(await screen.findByText('2 adulti', undefined, WAIT)).toBeInTheDocument();
    expect(screen.queryByText('5 ospiti')).not.toBeInTheDocument();
  });

  it('BookingDetailPage_FreshReadFailsWhileThePageShowsTheBooking_LeavesThePageAsItIs', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
    client.setQueryData(['bookings', BOOKING_ID], booking());
    vi.mocked(bookingsApi.getById).mockRejectedValue(axiosError(500, { status: 500, title: 'Errore' }));

    renderPage(undefined, client);

    await waitFor(() => expect(bookingsApi.getById).toHaveBeenCalledTimes(1), WAIT);
    expect(await screen.findByTestId('booking-detail-status', undefined, WAIT)).toBeInTheDocument();
    expect(screen.queryByTestId('booking-load-error')).not.toBeInTheDocument();
  });

  it('BookingDetailPage_NotFoundWhileTheCacheStillHoldsTheBooking_ShowsNotFound', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
    client.setQueryData(['bookings', BOOKING_ID], booking());
    vi.mocked(bookingsApi.getById).mockRejectedValue(axiosError(404, { status: 404, code: 'not_found' }));

    renderPage(undefined, client);

    expect(await screen.findByText(i18n.t('booking.detailPage.notFound'), undefined, WAIT)).toBeInTheDocument();
    expect(screen.queryByTestId('booking-detail-status')).not.toBeInTheDocument();
  });

  it('BookingDetailPage_NotFound_ShowsNotFound', async () => {
    vi.mocked(bookingsApi.getById).mockRejectedValue(axiosError(404, { status: 404, code: 'not_found' }));

    renderPage();

    expect(await screen.findByText(i18n.t('booking.detailPage.notFound'), undefined, WAIT)).toBeInTheDocument();
  });

  it('BookingDetailPage_ServiceRequests_ListedForThisStayLikeTheApp', async () => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking());
    vi.mocked(serviceRequestsApi.fetchServiceRequests).mockResolvedValue({
      items: [
        {
          id: 'sr-stay',
          orgId: 'org-1',
          bookingId: BOOKING_ID,
          rentalContext: 'ShortRent',
          propertyId: 'property-1',
          supplierOrgId: 'sup-1',
          supplierName: 'Pulizie Express Srl',
          category: 'cleaning',
          urgency: 'Normal',
          status: 'Richiesto',
          chargeToGuest: false,
          createdAt: '2026-09-24T08:00:00Z',
          updatedAt: '2026-09-24T08:00:00Z',
        },
      ],
      total: 1,
      page: 1,
      pageSize: 50,
    });

    renderPage();

    expect(await screen.findByTestId('service-request-sr-stay', undefined, WAIT)).toHaveTextContent('Pulizie Express Srl');
    expect(screen.queryByTestId('automatic-cleaning')).toBeNull();
    expect(screen.getByTestId('service-request-waiting-sr-stay')).toHaveTextContent(i18n.t('serviceRequest.timeline.waiting.Richiesto'));
    expect(serviceRequestsApi.fetchServiceRequests).toHaveBeenCalledWith({ bookingId: BOOKING_ID, pageSize: 50 });
    for (const [params] of vi.mocked(serviceRequestsApi.fetchServiceRequests).mock.calls) {
      expect(params).not.toHaveProperty('propertyId');
    }
  });

  it('keeps an active routine separate from a manual request on the same property', async () => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking());
    vi.spyOn(routinesApi, 'getAll').mockResolvedValue([{
      id: 'clean', name: 'Clean', orgId: 'org-1', eventType: 'BookingConfirmed', eventConfig: '{}',
      actionsJson: '[{"type":"CreateCleaningRequest"}]', conditionJson: '{}', active: true, testMode: false,
    }]);
    vi.mocked(serviceRequestsApi.fetchServiceRequests).mockResolvedValue({
      items: [{
        id: 'manual', orgId: 'org-1', propertyId: 'property-1', bookingId: BOOKING_ID,
        supplierOrgId: 'sup-1', category: 'cleaning', urgency: 'Normal', status: 'Richiesto',
        createdByCleaningRoutine: false, chargeToGuest: false,
        createdAt: '2026-09-24T08:00:00Z', updatedAt: '2026-09-24T09:00:00Z',
      }], total: 1, page: 1, pageSize: 50,
    });
    renderPage(undefined, undefined, { routines: true });
    const routines = within(await screen.findByTestId('booking-routines', undefined, WAIT));
    expect(routines.getByRole('heading')).toHaveTextContent(i18n.t('booking.activeRoutines'));
    expect(routines.getByRole('listitem')).toHaveTextContent('Clean');
    expect(routines.getByRole('link')).toHaveAttribute('href', '/app/short-rent/automations');
    expect(routines.queryByTestId('service-request-manual')).toBeNull();
    expect(screen.getByTestId('service-request-manual')).toBeVisible();
    expect(screen.queryByTestId('automatic-cleaning')).toBeNull();
  });

  it('lists only active, non-test routines that match the booking conditions', async () => {
    const base: Routine = {
      id: 'all', name: 'Benvenuto', orgId: 'org-1', eventType: 'BookingConfirmed', eventConfig: '{}',
      actionsJson: '[{"type":"MessageToGuest"}]', conditionJson: '{}', active: true, testMode: false,
    };
    const conditions = (operator: string, propertyId: string) => JSON.stringify({ version: '1.0', groups: [{ operator, rules: [
      { fieldId: 'propertyId', operator: 'in', value: [propertyId] },
      { fieldId: 'guestCount', operator: 'between', value: [2, 4] },
      { fieldId: 'channel', operator: 'equals', value: 'Manual' },
      { fieldId: 'stayDuration', operator: 'greaterThan', value: 3 },
    ] }] });
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking());
    vi.spyOn(routinesApi, 'getAll').mockResolvedValue([
      base,
      { ...base, id: 'active', name: 'Bagagli', conditionJson: conditions('AND', 'property-1') },
      { ...base, id: 'either', name: 'Saluto', conditionJson: conditions('OR', 'another-property') },
      { ...base, id: 'wrong-property', name: 'Altra casa', conditionJson: conditions('AND', 'another-property') },
      { ...base, id: 'broken', name: 'Non leggibile', conditionJson: '{' },
      { ...base, id: 'test', name: 'Prova', testMode: true },
      { ...base, id: 'off', name: 'Spenta', active: false },
    ]);
    renderPage(undefined, undefined, { routines: true });
    const routines = within(await screen.findByTestId('booking-routines', undefined, WAIT));
    expect(routines.getAllByRole('listitem').map(item => item.textContent)).toEqual(['Benvenuto', 'Bagagli', 'Saluto']);
    expect(routines.queryByText(i18n.t('routines.actionTypes.messageToGuest'))).toBeNull();
  });

  it.each(['property.write', 'org.billing.admin'])('offers names without the configurator to a reader lacking %s', async permission => {
    denied.add(permission);
    vi.spyOn(routinesApi, 'getAll').mockResolvedValue([{
      id: 'clean', name: 'Pulizia finale', orgId: 'org-1', eventType: 'BookingConfirmed', eventConfig: '{}',
      actionsJson: '[{"type":"CreateCleaningRequest"}]', conditionJson: '{}', active: true, testMode: false,
    }]);
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking());
    renderPage(undefined, undefined, { routines: true });
    const routines = within(await screen.findByTestId('booking-routines', undefined, WAIT));
    expect(routines.getByRole('listitem')).toHaveTextContent('Pulizia finale');
    expect(routines.queryByRole('link')).toBeNull();
  });

  it('does not load routines without property.read', async () => {
    denied.add('property.read');
    const fetchRoutines = vi.spyOn(routinesApi, 'getAll').mockResolvedValue([]);
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking());
    renderPage(undefined, undefined, { routines: true });
    await screen.findByTestId('booking-timeline', undefined, WAIT);
    expect(fetchRoutines).not.toHaveBeenCalled();
    expect(serviceRequestsApi.fetchServiceRequests).not.toHaveBeenCalled();
    expect(screen.queryByTestId('booking-routines')).toBeNull();
  });

  it('marks a no-show distinctly, preserving the history and a manual late arrival', async () => {
    const noShowAt = '2027-10-04T15:00:00Z';
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking({ noShowAt, status: 'Confirmed', checkInDate: stayDay(0), checkOutDate: stayDay(1) }));
    vi.mocked(bookingsApi.getTimeline).mockResolvedValue({ bookingId: BOOKING_ID, events: [
      { kind: 'Arrived', state: 'Done', at: '2027-10-04T14:00:00Z', data: { actor: 'System' } },
      { kind: 'NoShowMarked', state: 'Done', at: noShowAt, data: { actor: 'Host' } },
    ] });
    const client = new QueryClient();
    client.setQueryData(['org-settings', 'booking-flow'], { arrivalMode: 'Automatic', departureMode: 'Automatic' });
    renderPage(undefined, client, { guestPortal: true });
    expect(await screen.findByTestId('booking-detail-status', undefined, WAIT)).toHaveTextContent(i18n.t('checkin.wizard.notExpected.NoShow.title'));
    expect(await screen.findByText(i18n.t('booking.timeline.kind.NoShowMarked'), undefined, WAIT)).toBeInTheDocument();
    expect(screen.getByText(i18n.t('booking.timeline.kind.Arrived'))).toBeInTheDocument();
    expect(screen.getByTestId('open-register-arrival')).toBeInTheDocument();
    expect(screen.queryByTestId('open-checkout-wizard')).toBeNull();
    expect(screen.queryByText(i18n.t('bookingFlow.automaticRegistration'))).toBeNull();
    fireEvent.click(screen.getByTestId('booking-tab-guest'));
    expect(screen.getByText(i18n.t('checkin.wizard.notExpected.NoShow.text'))).toBeVisible();
    expect(screen.queryByTestId('booking-open-checkin-wizard')).toBeNull();
  });

  it.each([false, true])('honours confirmed times returned by the API even if new agreements are disabled (%s)', async (bookingFlowAgreedTimes) => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking({ agreedCheckInTime: '12:20', agreedCheckOutTime: '13:35' }));
    renderPage(undefined, undefined, { bookingFlowAgreedTimes });
    const stay = await screen.findByTestId('booking-stay-overview', undefined, WAIT);
    expect(stay).toHaveTextContent('Orario concordato · 12:20');
    expect(stay).toHaveTextContent('Orario concordato · 13:35');
  });

  it('keeps a single full history including each routine action, its author, the supplier and the property ready event', async () => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking({ status: 'CheckedOut' }));
    const at = '2027-10-05T10:00:00Z';
    const job = { serviceRequestId: 'job1', serviceCategory: 'cleaning', supplierName: 'Pulizie Express' };
    vi.mocked(bookingsApi.getTimeline).mockResolvedValue({
      bookingId: BOOKING_ID,
      events: [
        { kind: 'RequestReceived', state: 'Done', at: null, data: { actor: 'Guest' } },
        { kind: 'Confirmed', state: 'Done', at: null, data: { actor: 'Host' } },
        { kind: 'GuestExtraRequested', state: 'Done', at: null, data: { actor: 'Guest', agreedTime: '12:30', agreedCalendar: 'LateCheckOut', extraStatus: 'Paid' } },
        { kind: 'CheckedOut', state: 'Done', at, data: { actor: 'System' } },
        { kind: 'RoutineExecution', state: 'Done', at, data: {
          actor: 'Routine', routineName: 'Pulizia finale', routineOutcome: 'Success',
          routineActions: [{ type: 'CreateCleaningRequest', outcome: 'done' }, { type: 'NotifyOwner', outcome: 'skipped' }],
        } },
        { kind: 'ServiceRequested', state: 'Done', at, data: { ...job, actor: 'Routine', routineName: 'Pulizia finale' } },
        { kind: 'ServiceAccepted', state: 'Done', at, data: { ...job, actor: 'Supplier' } },
        { kind: 'ServiceCompleted', state: 'Done', at, data: { ...job, actor: 'Supplier' } },
        { kind: 'PropertyReady', state: 'Done', at, data: { actor: 'System' } },
      ],
    });
    vi.mocked(serviceRequestsApi.fetchServiceRequests).mockResolvedValue({
      items: [{
        id: 'job1', orgId: 'org-1', propertyId: 'property-1', bookingId: BOOKING_ID,
        supplierOrgId: 'sup-1', supplierName: job.supplierName, category: 'cleaning', urgency: 'Normal',
        status: 'Completato', createdByCleaningRoutine: true, chargeToGuest: false, createdAt: at, updatedAt: at,
      }], total: 1, page: 1, pageSize: 50,
    });
    renderPage();
    const rows = within(await screen.findByTestId('booking-timeline', undefined, WAIT)).getAllByRole('listitem');
    expect(rows).toHaveLength(9);
    expect(rows[0]).toHaveTextContent('da Ospite');
    expect(rows[1]).toHaveTextContent('da Host');
    expect(rows[2]).toHaveTextContent('Check-out posticipato · Pagato · 12:30');
    expect(rows[3]).toHaveTextContent('da Sistema');
    expect(rows[4]).toHaveTextContent('Routine «Pulizia finale»');
    expect(rows[4]).toHaveTextContent('Crea la pulizia · Eseguita');
    expect(rows[4]).toHaveTextContent('Notifica proprietario · Saltata');
    expect(rows[5]).toHaveTextContent('Routine «Pulizia finale»');
    expect(within(rows[5]).getByRole('link')).toHaveAttribute('href', '/app/short-rent/interventions/job1');
    expect(rows[5]).toHaveTextContent('Pulizia richiesta');
    expect(rows[6]).toHaveTextContent('Pulizia accettata');
    expect(rows[6]).toHaveTextContent('da Pulizie Express');
    expect(rows[7]).toHaveTextContent('Pulizia completata');
    expect(rows[8]).toHaveTextContent('Immobile pronto per una nuova prenotazione');
    expect(screen.queryByTestId('service-request-job1')).toBeNull();
    expect(screen.queryByTestId('booking-request-cleaning')).toBeNull();
  });

  it('keeps events readable without inventing a ready state, a time, an actor or a restricted link', async () => {
    denied.add('property.read');
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking({ status: 'CheckedOut' }));
    vi.mocked(bookingsApi.getTimeline).mockResolvedValue({
      bookingId: BOOKING_ID, events: [{ kind: 'ServiceCompleted', at: null, state: 'Done', data: { serviceRequestId: 'job' } }],
    });
    renderPage();
    const event = within(await screen.findByTestId('booking-timeline', undefined, WAIT)).getByRole('listitem');
    expect(event).toHaveTextContent(/^Intervento completato$/);
    expect(within(event).queryByRole('link')).toBeNull();
    expect(within(event).queryByRole('time')).toBeNull();
  });

  it('keeps the intervention accessible when the API omits the service timeline', async () => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking());
    vi.mocked(serviceRequestsApi.fetchServiceRequests).mockResolvedValue({
      items: [{
        id: 'job1', orgId: 'org-1', propertyId: 'property-1', bookingId: BOOKING_ID,
        supplierOrgId: 'sup-1', supplierName: 'Pulizie Express', category: 'cleaning', urgency: 'Normal',
        status: 'PresoInCarico', createdByCleaningRoutine: true, chargeToGuest: false,
        createdAt: '2026-09-24T08:00:00Z', updatedAt: '2026-09-24T09:00:00Z',
      }],
      total: 1, page: 1, pageSize: 50,
    });
    renderPage();
    const link = await screen.findByTestId('service-request-open-job1', undefined, WAIT);
    expect(link).toHaveTextContent(i18n.t('workQueue.fromRoutine'));
    expect(link).toHaveTextContent('Pulizie Express');
    expect(link).toHaveAttribute('href', '/app/short-rent/interventions/job1');
    expect(screen.queryByTestId('booking-request-cleaning')).toBeNull();
  });

  it('BookingDetailPage_ServiceRequestsFail_ShowsTheErrorNotAnEmptyList', async () => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking());
    vi.mocked(serviceRequestsApi.fetchServiceRequests).mockRejectedValue(axiosError(500, { status: 500 }));

    renderPage();

    expect(await screen.findByTestId('service-requests-error', undefined, WAIT)).toHaveTextContent(
      i18n.t('serviceRequest.listLoadError'),
    );
    expect(screen.queryByTestId('service-requests-empty')).not.toBeInTheDocument();
  });

  it('opens housekeeping for the stay and property for a request writer without property.write', async () => {
    denied.add('property.write');
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking());
    renderPage();
    const link = await screen.findByTestId('booking-request-cleaning', undefined, WAIT);
    expect(link).toHaveAttribute('href', `/app/short-rent/interventions/request?propertyId=property-1&bookingId=${BOOKING_ID}&type=cleaning`);
    expect(serviceRequestsApi.createServiceRequest).not.toHaveBeenCalled();
  });

  it('hides empty supplier requests when a reader has no creation action', async () => {
    denied.add('servicerequest.write');
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking());
    renderPage();
    await waitFor(() => expect(serviceRequestsApi.fetchServiceRequests).toHaveBeenCalled());
    await waitFor(() => expect(screen.queryByTestId('booking-service-requests')).not.toBeInTheDocument());
    expect(screen.queryByTestId('booking-request-cleaning')).not.toBeInTheDocument();
  });

  it('BookingDetailPage_CancelledStay_DoesNotOfferASupplierRequest', async () => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking({ status: 'Cancelled' }));

    renderPage();

    await waitFor(() => expect(serviceRequestsApi.fetchServiceRequests).toHaveBeenCalled());
    await waitFor(() => expect(screen.queryByTestId('booking-service-requests')).not.toBeInTheDocument());
    expect(screen.queryByTestId('booking-request-cleaning')).not.toBeInTheDocument();
  });
});

describe('BookingDetailPage with BookingWorkspace', { timeout: 20000 }, () => {
  const money = {
    currency: 'EUR', total: 462, collected: 200, toCollect: 262, toCollectFromGuest: 262, toCollectFromChannel: 0, collector: 'Host' as const,
    channelCommission: null, expectedPayout: null, lines: [],
  };

  beforeEach(async () => {
    const { bookingWorkspaceApi } = await import('@/api/booking-workspace.api');
    vi.spyOn(bookingWorkspaceApi, 'money').mockResolvedValue(money);
    vi.spyOn(bookingWorkspaceApi, 'notes').mockResolvedValue([]);
    vi.spyOn(bookingWorkspaceApi, 'ownerNet').mockResolvedValue(null);
  });

  it('BookingDetailPage_Workspace_ShowsTheSlimHeaderWithWhatIsLeftToCollectAndTheTabsInTheFixedOrder', async () => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking({ bookingCode: 'ABCDE-12345' }));

    renderPage(undefined, undefined, { bookingWorkspace: true });

    const header = await screen.findByTestId('booking-workspace-header', undefined, WAIT);
    expect(within(header).getByRole('heading', { name: 'Mario Rossi' })).toBeInTheDocument();
    expect(await within(header).findByTestId('booking-workspace-money', undefined, WAIT)).toHaveTextContent(/Da incassare\s*262,00\s*€/);
    expect(within(header).getByTestId('booking-workspace-record-payment')).toBeInTheDocument();
    const tabs = screen.getAllByRole('tab').map((tab) => tab.getAttribute('data-testid'));
    expect(tabs).toEqual(['booking-tab-details', 'booking-tab-guests', 'booking-tab-payment', 'booking-tab-notes', 'booking-tab-history']);
    expect(screen.queryByTestId('page-header-media')).not.toBeInTheDocument();
  });

  it.each([
    { name: 'confirms a booking to confirm', over: { status: 'Pending' as const }, tab: 'details', bar: 'booking-bar-confirm' },
    { name: 'records a payment in Addebiti', over: {}, tab: 'payment', bar: 'booking-bar-record' },
  ])('on the phone the bar $name and keeps the message in the menu', async ({ over, tab, bar }) => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === PHONE_QUERY, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    try {
      vi.mocked(bookingsApi.getById).mockResolvedValue(booking(over));
      renderPage(`/app/short-rent/bookings/${BOOKING_ID}?tab=${tab}`, undefined, { bookingWorkspace: true });
      const header = await screen.findByTestId('booking-workspace-header', undefined, WAIT);
      expect(await within(header).findByTestId(bar, undefined, WAIT)).toBeInTheDocument();
      expect(within(header).queryByTestId('booking-workspace-message')).toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('BookingDetailPage_Workspace_OldGuestTabOpensOspiti', async () => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking());

    renderPage(`/app/short-rent/bookings/${BOOKING_ID}?tab=guest`, undefined, { bookingWorkspace: true });

    expect(await screen.findByTestId('booking-guests-summary', undefined, WAIT)).toHaveTextContent('2 adulti');
    expect(screen.getByTestId('booking-tab-guests')).toHaveAttribute('aria-selected', 'true');
  });

  it('shows the dated property collection in payments and history without reopening check-in', async () => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking());
    vi.mocked(checkInWizardApi.getTouristTax).mockResolvedValue({
      total: 12, status: 'Calculated', collector: 'Host',
      collection: { status: 'PaidAtProperty', currency: 'CHF', collectedAt: '2026-12-21T11:00:00Z', toCollect: 0 },
    } as Awaited<ReturnType<typeof checkInWizardApi.getTouristTax>>);
    renderPage(`/app/short-rent/bookings/${BOOKING_ID}?tab=payment`, undefined, { bookingWorkspace: true });
    await waitFor(() => expect(screen.getByTestId('booking-tax-details')).toHaveTextContent(/Pagata in struttura.*12,00.*CHF.*2026/));
    fireEvent.click(screen.getByTestId('booking-tab-history'));
    expect(await screen.findByText('Imposta di soggiorno · Pagata in struttura', undefined, WAIT)).toBeInTheDocument();
    expect(screen.queryByTestId('booking-tax-reminder')).toBeNull();
  });

  it('shows the collecting portal without inventing a collection date', async () => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking({ source: 'Expedia' }));
    vi.mocked(checkInWizardApi.getTouristTax).mockResolvedValue({
      total: 12, status: 'Calculated', collector: 'Channel', collection: { status: 'CollectedByChannel', currency: 'CHF' },
    } as Awaited<ReturnType<typeof checkInWizardApi.getTouristTax>>);
    renderPage(`/app/short-rent/bookings/${BOOKING_ID}?tab=payment`, undefined, { bookingWorkspace: true });
    expect(await screen.findByText(/Riscossione tramite Expedia/, undefined, WAIT)).toBeInTheDocument();
    expect(screen.getByText('Data di incasso non disponibile')).toBeInTheDocument();
  });

  const EVENTS = ['Created', 'Confirmed', 'CheckInLinkSent', 'GuestDocumentsReceived'].map((kind, index) => ({
    kind, state: 'Done', at: `2026-01-0${index + 1}T09:00:00Z`, actor: null, data: {},
  })) as unknown as Awaited<ReturnType<typeof bookingsApi.getTimeline>>['events'];

  it('shows the last three events in Dettagli, newest first, and leads to the whole history', async () => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking());
    vi.mocked(bookingsApi.getTimeline).mockResolvedValue({ bookingId: BOOKING_ID, events: EVENTS });
    renderPage(undefined, undefined, { bookingWorkspace: true });
    const latest = within(await screen.findByTestId('booking-timeline', undefined, WAIT)).getAllByRole('listitem');
    expect(latest).toHaveLength(3);
    expect(latest[0]).toHaveTextContent('Mario Rossi ha inviato i documenti');
    expect(screen.getByTestId('booking-open-history')).toHaveAttribute('href', expect.stringContaining('tab=history'));
  });

  it('keeps every event in Storico, newest first', async () => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking());
    vi.mocked(bookingsApi.getTimeline).mockResolvedValue({ bookingId: BOOKING_ID, events: EVENTS });
    renderPage(`/app/short-rent/bookings/${BOOKING_ID}?tab=history`, undefined, { bookingWorkspace: true });
    const rows = within(await screen.findByTestId('booking-timeline', undefined, WAIT)).getAllByRole('listitem');
    expect(rows).toHaveLength(EVENTS.length);
    expect(rows[0]).toHaveTextContent(i18n.t('booking.timeline.kind.GuestDocumentsReceived'));
  });

  it('downloads the summary, and reads what the guest asked for first of all in Dettagli', async () => {
    const { bookingWorkspaceApi } = await import('@/api/booking-workspace.api');
    const pdf = vi.spyOn(bookingWorkspaceApi, 'summaryPdf').mockRejectedValue(new Error('no pdf in the test'));
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking({ channelNotes: 'Culla richiesta', specialRequests: 'Arrivo in auto' }));
    renderPage(`/app/short-rent/bookings/${BOOKING_ID}?tab=notes`, undefined, { bookingWorkspace: true });
    fireEvent.click(await screen.findByTestId('booking-documents-summary', undefined, WAIT));
    await waitFor(() => expect(pdf).toHaveBeenCalledWith(BOOKING_ID, 'it'));
    fireEvent.click(screen.getByTestId('booking-tab-details'));
    const requests = await screen.findByTestId('booking-special-requests', undefined, WAIT);
    expect(requests).toHaveTextContent('Arrivo in auto');
    expect(requests.compareDocumentPosition(screen.getByTestId('booking-stay-overview')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByTestId('booking-channel-notes')).toHaveTextContent('Culla richiesta');
  });

  it('BookingDetailPage_WorkspaceAlloggiatiLink_OpensTheObligationsInNoteAndLeavesThemOutOfOspiti', async () => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking());
    renderPage(`/app/short-rent/bookings/${BOOKING_ID}?tab=alloggiati`, undefined, { bookingWorkspace: true });

    expect(await screen.findByTestId('booking-alloggiati-card', undefined, WAIT)).toBeInTheDocument();
    expect(screen.getByTestId('booking-tab-notes')).toHaveAttribute('aria-selected', 'true');

    fireEvent.click(screen.getByTestId('booking-tab-guests'));
    expect(await screen.findByTestId('booking-guests-summary', undefined, WAIT)).toBeInTheDocument();
    expect(screen.queryByTestId('booking-alloggiati-card')).not.toBeInTheDocument();
    expect(screen.queryByTestId('booking-compliance-section')).not.toBeInTheDocument();
    expect(screen.queryByTestId('booking-routines')).not.toBeInTheDocument();
  });

  it('BookingDetailPage_WorkspacePortalLink_OpensTheExtrasOfTheGuestInDettagli', async () => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking());
    renderPage(`/app/short-rent/bookings/${BOOKING_ID}?tab=portal`, undefined, { bookingWorkspace: true, guestPortal: true, unifiedNavigation: true });

    expect(await screen.findByTestId('booking-stay-orders', undefined, WAIT)).toHaveTextContent("Extra acquistati dall'ospite");
    expect(screen.getByTestId('booking-extras-configure')).toHaveAttribute('href', expect.stringContaining('/app/settings/guests/extras?propertyId='));
    expect(screen.queryByTestId('booking-tab-portal')).not.toBeInTheDocument();
  });

  it('counts the guests still to complete beside the tab', async () => {
    const { bookingWorkspaceApi } = await import('@/api/booking-workspace.api');
    vi.spyOn(bookingWorkspaceApi, 'guestSlots').mockResolvedValue({ expected: 3, saved: 1, complete: 1, slots: [{}, {}, {}] } as unknown as Awaited<ReturnType<typeof bookingWorkspaceApi.guestSlots>>);
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking());
    renderPage(undefined, undefined, { bookingWorkspace: true, bookingGuestSlots: true });
    await waitFor(() => expect(screen.getByTestId('booking-tab-guests')).toHaveTextContent('2 da completare'), WAIT);
  });

  it.each([true, false])('opens the payment of this booking ready to be recorded when the address asks for it (workspace: %s)', async (bookingWorkspace) => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking({ paymentState: 'Partial', paidAmount: 100 } as Partial<Booking>));
    renderPage(`/app/short-rent/bookings/${BOOKING_ID}?tab=payment&record=1`, undefined, { bookingWorkspace });
    expect(await screen.findByRole('dialog', { name: i18n.t('payment.record.title') }, WAIT)).toBeInTheDocument();
  });

  it('BookingDetailPage_WorkspacePayments_KeepsTheInvoiceDataBesideTheTwoColumns', async () => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking());

    renderPage(`/app/short-rent/bookings/${BOOKING_ID}?tab=payment`, undefined, { bookingWorkspace: true });

    const payments = await screen.findByTestId('booking-payments-workspace', undefined, WAIT);
    expect(await within(payments).findByTestId('booking-invoice-data', undefined, WAIT)).toBeInTheDocument();
  });

  it('BookingDetailPage_WorkspaceDetails_ShowsTheChannelAmountsAndWhatIsLeftToCollect', async () => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking({ source: 'Airbnb', otaAmounts: { commission: 30, net: 432, paid: 200, balance: 262, currency: 'EUR' } }));

    renderPage(undefined, undefined, { bookingWorkspace: true });

    const glance = await screen.findByTestId('booking-payment-glance-money', undefined, WAIT);
    expect(glance).toHaveTextContent(/Incassato\s*200,00\s*€/);
    expect(glance).toHaveTextContent(/Da incassare\s*262,00\s*€/);
    expect(glance).toHaveTextContent(/dall'ospite\s*262,00\s*€/);

    fireEvent.click(screen.getByTestId('booking-tab-payment'));
    expect(await screen.findByTestId('booking-ota-amounts', undefined, WAIT)).toHaveTextContent(/432,00/);
  });

  it('BookingDetailPage_WorkspaceWithoutPaymentRead_ShowsNoAmountsInTheHeader', async () => {
    denied.add('payment.read');
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking());

    renderPage(undefined, undefined, { bookingWorkspace: true });

    await screen.findByTestId('booking-workspace-header', undefined, WAIT);
    expect(screen.queryByTestId('booking-workspace-money')).not.toBeInTheDocument();
  });
});

describe('BookingDetailPage with StayJourney', { timeout: 20000 }, () => {
  it('BookingDetailPage_StayJourney_ShowsTheStripAndToDecideOpensTheStepPanel', async () => {
    const { stayJourneyApi } = await import('@/api/stay-journey.api');
    vi.spyOn(stayJourneyApi, 'journey').mockResolvedValue({
      bookingId: BOOKING_ID, arrivalBlocked: true, blockedReason: 'identity', blockedThresholdHours: 48, pendingDecisions: 1,
      nextAction: { step: 'identity', actor: 'Host', dueAt: null, text: "Decidi sull'identità prima delle 17:30" },
      steps: [
        { key: 'checkin', label: 'Check-in online', state: 'GuestTurn', actor: 'Guest', dueAt: null, text: '1 di 3', task: 'checkin' },
        { key: 'identity', label: 'Identità', state: 'YourTurn', actor: 'Host', dueAt: null, text: 'Da verificare', task: 'identity' },
        { key: 'accessCode', label: "Codice d'accesso", state: 'Waiting', actor: null, dueAt: null, text: "Dopo l'identità", task: null },
      ],
    });
    vi.mocked(bookingsApi.getById).mockResolvedValue(booking());

    renderPage(undefined, undefined, { stayJourney: true });

    const strip = await screen.findByTestId('stay-path-strip', undefined, WAIT);
    expect(strip).toHaveTextContent('Arrivo bloccato');
    expect(strip).toHaveTextContent("tocca a te: Decidi sull'identità prima delle 17:30");
    expect(within(strip).getByTestId('stay-step-accessCode')).toHaveAccessibleName("Codice d'accesso: in attesa. Dopo l'identità");
    fireEvent.click(within(strip).getByTestId('stay-path-pending'));
    const panel = await screen.findByTestId('stay-task-panel');
    expect(panel).toHaveAttribute('data-task', 'identity');
    expect(panel).toHaveTextContent('Tappa 2 di 3 · Identità');

    fireEvent.click(within(panel).getByTestId('stay-task-next'));
    await waitFor(() => expect(screen.getByTestId('stay-task-panel')).toHaveTextContent("Tappa 3 di 3 · Codice d'accesso"));
    expect(screen.getByTestId('stay-task-next')).toBeDisabled();
  });
});
