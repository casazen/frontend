import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router-dom';
import { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';
import i18n from '@/i18n/config';
import { alloggiatiApi } from '@/api/alloggiati.api';
import { guestRegistrationApi } from '@/api/guest-registration.api';
import { propertiesApi } from '@/api/properties.api';
import { swissComplianceApi } from '@/api/swissCompliance.api';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { declaredSwissDay } from '@/features/compliance/swiss/__tests__/swiss-fixtures';
import { zurichCard } from '@/features/properties/components/__tests__/guest-registration-fixtures';
import { expectNoAxeViolations } from '@/test/axe';
import type { Booking, Property } from '@/types';
import type { AlloggiatiStatusDto, GuestNotificationKind } from '@/types/alloggiati.types';
import type { TicinoNotificationDay } from '@/types/swissCompliance.types';
import { BookingGuestNotificationCard } from '../booking-guest-notification-card';

vi.mock('@/api/properties.api', () => ({ propertiesApi: { getById: vi.fn() } }));
vi.mock('@/api/swissCompliance.api', () => ({ swissComplianceApi: { getTicinoDay: vi.fn(), getSwissDay: vi.fn() } }));
vi.mock('@/api/guest-registration.api', () => ({ guestRegistrationApi: { get: vi.fn() } }));
vi.mock('@/api/alloggiati.api', () => ({ alloggiatiApi: { getStatus: vi.fn() } }));
vi.mock('@/features/alloggiati/components/alloggiati-booking-panel', () => ({
  AlloggiatiBookingPanel: () => <div data-testid="alloggiati-panel-stub" />,
}));

const denied = vi.hoisted(() => new Set<string>());
vi.mock('@/hooks/use-workspace', () => ({
  useWorkspace: () => ({ hasPermission: (_area: string, permission: string) => !denied.has(permission) }),
}));

const PROPERTY_ID = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee';
const ARRIVAL = '2026-11-19';
const FAR_FUTURE = '2099-01-01';

const stay = (overrides: Partial<Booking> = {}): Pick<Booking, 'id' | 'propertyId' | 'checkInDate' | 'status'> => ({
  id: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
  propertyId: PROPERTY_ID,
  checkInDate: `${ARRIVAL}T00:00:00Z`,
  status: 'Confirmed',
  ...overrides,
});

const property = (overrides: Partial<Property> = {}) => ({ id: PROPERTY_ID, name: 'Casa', country: 'CH', isInTicino: false, ...overrides }) as Property;

function ticinoDay(overrides: Partial<TicinoNotificationDay> = {}): TicinoNotificationDay {
  return {
    propertyId: PROPERTY_ID,
    day: ARRIVAL,
    structureId: 'NL-12345678',
    stayCount: 1,
    rows: [{ bookingId: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', guestName: 'Mario Rossi', personsOver14: 1, personsUnder14: 0, kind: 'guest', groupSize: 0 }],
    issues: [],
    xmlAvailable: true,
    receiptCount: 0,
    dueAt: '2026-11-20T14:00:00Z',
    reference: 'REF',
    portalUrl: 'https://www.notifiche.ti.ch',
    pendingDays: [],
    warnings: [],
    csvCharset: 'windows-1252',
    transliteratedCount: 0,
    declaredAt: null,
    declaredBy: null,
    fileGeneratedAt: null,
    fileGeneratedCount: 0,
    alreadyDeclared: false,
    ...overrides,
  };
}

function axiosError(status: number): AxiosError {
  const config = { headers: new AxiosHeaders() } as InternalAxiosRequestConfig;
  return new AxiosError('Request failed', AxiosError.ERR_BAD_REQUEST, config, {}, { status, data: {}, statusText: '', headers: {}, config });
}

function renderCard(booking = stay(), regimes = true) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={client}>
        <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, guestRegistrationRegimes: regimes }, isLoading: false }}>
          <MemoryRouter>
            <BookingGuestNotificationCard booking={booking} />
          </MemoryRouter>
        </FeatureFlagsContext.Provider>
      </QueryClientProvider>
    </I18nextProvider>,
  );
}

const t = (key: string) => i18n.t(key);

const stayStatus = (guestNotification: GuestNotificationKind) => ({ bookingId: stay().id, status: 'NotDue', guestNotification }) as AlloggiatiStatusDto;

const recordWithoutCountry = () => ({ id: PROPERTY_ID, name: 'Casa' }) as Property;

beforeEach(async () => {
  vi.clearAllMocks();
  denied.clear();
  vi.mocked(alloggiatiApi.getStatus).mockResolvedValue(stayStatus('Alloggiati'));
  await i18n.changeLanguage('it');
});

describe('BookingGuestNotificationCard', () => {
  it('BookingGuestNotificationCard_PropertyInItaly_ShowsAlloggiatiWeb', async () => {
    vi.mocked(propertiesApi.getById).mockResolvedValue(property({ country: 'IT' }));

    renderCard();

    expect(await screen.findByTestId('alloggiati-panel-stub')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: t('booking.detailPage.alloggiatiWeb') })).toBeInTheDocument();
    expect(screen.queryByTestId('booking-swiss-notification')).not.toBeInTheDocument();
  });

  it('BookingGuestNotificationCard_PropertyInTicino_ShowsThePoliceNotificationOfTheArrivalDayAndNoAlloggiati', async () => {
    vi.mocked(propertiesApi.getById).mockResolvedValue(property({ isInTicino: true }));
    vi.mocked(swissComplianceApi.getTicinoDay).mockResolvedValue(ticinoDay());

    const { container } = renderCard();

    const card = await screen.findByTestId('booking-swiss-notification');
    expect(card).toHaveAttribute('data-regime', 'ticino');
    expect(screen.getByRole('heading', { name: t('swiss.property.title') })).toBeInTheDocument();
    expect(await screen.findByTestId('booking-swiss-notice')).toHaveAttribute('data-notice', 'overdue');
    expect(swissComplianceApi.getTicinoDay).toHaveBeenCalledWith(PROPERTY_ID, ARRIVAL);
    expect(screen.getByTestId('booking-ticino-open').getAttribute('href')).toBe(`/app/short-rent/compliance?detail=ticino:${PROPERTY_ID}:${ARRIVAL}`);
    expect(screen.queryByTestId('alloggiati-panel-stub')).not.toBeInTheDocument();
    expect(card).not.toHaveTextContent(/Alloggiati|Questura/i);
    await expectNoAxeViolations(container);
  });

  it('BookingGuestNotificationCard_RecordWithoutCountryOfATicinoStay_ShowsThePoliceNotificationAndNoAlloggiati', async () => {
    vi.mocked(propertiesApi.getById).mockResolvedValue(recordWithoutCountry());
    vi.mocked(alloggiatiApi.getStatus).mockResolvedValue(stayStatus('Ticino'));
    vi.mocked(swissComplianceApi.getTicinoDay).mockResolvedValue(ticinoDay());

    renderCard();

    expect(await screen.findByTestId('booking-swiss-notification')).toHaveAttribute('data-regime', 'ticino');
    expect(screen.queryByTestId('alloggiati-panel-stub')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: t('booking.detailPage.alloggiatiWeb') })).not.toBeInTheDocument();
  });

  it('BookingGuestNotificationCard_WithoutPropertyReadOfAnotherCantonStay_ShowsTheCantonNotification', async () => {
    denied.add('property.read');
    vi.mocked(alloggiatiApi.getStatus).mockResolvedValue(stayStatus('SwissCanton'));

    renderCard();

    expect(await screen.findByTestId('booking-swiss-notification')).toHaveAttribute('data-regime', 'canton');
    expect(propertiesApi.getById).not.toHaveBeenCalled();
    expect(screen.queryByTestId('alloggiati-panel-stub')).not.toBeInTheDocument();
  });

  it('BookingGuestNotificationCard_TicinoDayDeclared_IsNotified', async () => {
    vi.mocked(propertiesApi.getById).mockResolvedValue(property({ swissCantonCode: 'TI' }));
    vi.mocked(swissComplianceApi.getTicinoDay).mockResolvedValue(ticinoDay({ declaredAt: '2026-11-19T15:00:00Z', declaredBy: 'Luca Bianchi', alreadyDeclared: true }));

    renderCard();

    expect(await screen.findByTestId('booking-swiss-notice')).toHaveAttribute('data-notice', 'notified');
    expect(screen.getByTestId('booking-swiss-day')).toHaveTextContent('Luca Bianchi');
  });

  it('BookingGuestNotificationCard_TicinoWithoutStructureNumber_SaysItIsMissing', async () => {
    vi.mocked(propertiesApi.getById).mockResolvedValue(property({ isInTicino: true }));
    vi.mocked(swissComplianceApi.getTicinoDay).mockResolvedValue(ticinoDay({ structureId: null, dueAt: `${FAR_FUTURE}T00:00:00Z` }));

    renderCard();

    expect(await screen.findByTestId('booking-swiss-notice')).toHaveAttribute('data-notice', 'toNotify');
    expect(screen.getByTestId('booking-ticino-structure-missing')).toBeInTheDocument();
  });

  it('BookingGuestNotificationCard_OtherCantonWithAssistedNotification_ShowsTheRulesAndTheArrivalDay', async () => {
    vi.mocked(propertiesApi.getById).mockResolvedValue(property({ swissCantonCode: 'ZH' }));
    vi.mocked(guestRegistrationApi.get).mockResolvedValue(zurichCard({ effectiveDuty: 'Required' }));
    vi.mocked(swissComplianceApi.getSwissDay).mockResolvedValue(declaredSwissDay({ day: ARRIVAL }));

    renderCard();

    const card = await screen.findByTestId('booking-swiss-notification');
    expect(card).toHaveAttribute('data-regime', 'canton');
    expect(screen.getByRole('heading', { name: t('booking.swissNotification.title') })).toBeInTheDocument();
    expect(await screen.findByTestId('booking-swiss-regime')).toHaveTextContent(t('guestRegistration.short.obligation.ReportToAuthority'));
    expect(await screen.findByTestId('booking-swiss-notice')).toHaveAttribute('data-notice', 'notified');
    expect(swissComplianceApi.getSwissDay).toHaveBeenCalledWith(PROPERTY_ID, ARRIVAL);
    expect(screen.getByTestId('booking-swiss-open').getAttribute('href')).toBe(`/app/short-rent/compliance?detail=swiss-notification:${PROPERTY_ID}:${ARRIVAL}`);
    expect(screen.getByTestId('booking-guest-register-open')).toBeInTheDocument();
    expect(screen.queryByTestId('alloggiati-panel-stub')).not.toBeInTheDocument();
  });

  it('BookingGuestNotificationCard_CantonDutyNotRequired_SaysSoAndReadsNoDay', async () => {
    vi.mocked(propertiesApi.getById).mockResolvedValue(property({ swissCantonCode: 'ZH' }));
    vi.mocked(guestRegistrationApi.get).mockResolvedValue(zurichCard({ effectiveDuty: 'NotRequired', override: 'NotRequired' }));

    renderCard();

    expect(await screen.findByTestId('booking-swiss-not-required')).toHaveTextContent(t('guestRegistration.duty.answeredNotRequired'));
    expect(screen.queryByTestId('booking-swiss-open')).not.toBeInTheDocument();
    expect(swissComplianceApi.getSwissDay).not.toHaveBeenCalled();
  });

  it('BookingGuestNotificationCard_SwissDayRefused_TellsWhyWithoutAnError', async () => {
    vi.mocked(propertiesApi.getById).mockResolvedValue(property({ swissCantonCode: 'ZH' }));
    vi.mocked(guestRegistrationApi.get).mockResolvedValue(zurichCard({ effectiveDuty: 'Required' }));
    vi.mocked(swissComplianceApi.getSwissDay).mockRejectedValue(axiosError(422));

    renderCard();

    expect(await screen.findByTestId('booking-swiss-day-refused')).toHaveTextContent(t('swissNotification.layer.notApplicable'));
    expect(screen.queryByTestId('booking-swiss-day-error')).not.toBeInTheDocument();
  });

  it('BookingGuestNotificationCard_OtherCantonWithRegimesOff_PointsToTheCantonRules', async () => {
    vi.mocked(propertiesApi.getById).mockResolvedValue(property({ swissCantonCode: 'ZH' }));

    renderCard(stay(), false);

    expect(await screen.findByTestId('booking-swiss-canton-rules')).toHaveTextContent(t('booking.swissNotification.cantonRules'));
    expect(screen.getByTestId('booking-swiss-property-link')).toHaveAttribute('href', `/app/short-rent/properties/${PROPERTY_ID}?tab=documents`);
    expect(guestRegistrationApi.get).not.toHaveBeenCalled();
    expect(screen.queryByTestId('alloggiati-panel-stub')).not.toBeInTheDocument();
  });

  it('BookingGuestNotificationCard_CancelledSwissStay_OwesNothingAndReadsNoDay', async () => {
    vi.mocked(propertiesApi.getById).mockResolvedValue(property({ isInTicino: true }));

    renderCard(stay({ status: 'Cancelled' }));

    expect(await screen.findByTestId('booking-swiss-not-owed')).toHaveTextContent(t('booking.swissNotification.notOwedCancelled'));
    expect(swissComplianceApi.getTicinoDay).not.toHaveBeenCalled();
  });

  it('BookingGuestNotificationCard_WithoutGuestRead_ExplainsTheDutyButReadsNoGuests', async () => {
    denied.add('guest.read');
    vi.mocked(propertiesApi.getById).mockResolvedValue(property({ isInTicino: true }));

    renderCard();

    expect(await screen.findByText(t('swiss.property.description'))).toBeInTheDocument();
    expect(screen.queryByTestId('booking-ticino-open')).not.toBeInTheDocument();
    expect(swissComplianceApi.getTicinoDay).not.toHaveBeenCalled();
  });

  it.each(['it', 'en'])('BookingGuestNotificationCard_SwissTexts_ExistInBothLanguages (%s)', async (language) => {
    await i18n.changeLanguage(language);
    vi.mocked(propertiesApi.getById).mockResolvedValue(property({ isInTicino: true }));
    vi.mocked(swissComplianceApi.getTicinoDay).mockResolvedValue(ticinoDay({ day: FAR_FUTURE, dueAt: `${FAR_FUTURE}T00:00:00Z` }));

    renderCard();

    const notice = await screen.findByTestId('booking-swiss-notice');
    expect(notice).toHaveAttribute('data-notice', 'fromArrival');
    expect(notice).toHaveTextContent(i18n.t('booking.swissNotification.notice.fromArrival'));
    expect(notice.textContent).not.toContain('booking.swissNotification');
  });
});
