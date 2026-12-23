import { buildDemoProfile } from '@/lib/demo-profile';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { createElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { PropertyDetailPage } from '../property-detail-page';
import { PRICING_SECTION_ID } from '../lib/property-sheet';
import * as propertyQueries from '@/queries/use-properties';
import type { Property, PropertyDetailDto } from '@/types';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { fetchComplianceSummary } from '@/api/compliance.api';
import { fetchServiceRequests } from '@/api/service-requests.api';
import { welcomeApi } from '@/api/welcome.api';
import { complianceHealthApi } from '@/api/compliance-health.api';
import i18n from '@/i18n/config';
import { AxiosError, AxiosHeaders } from 'axios';

vi.mock('@/queries/use-properties');
vi.mock('@/api/compliance.api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/compliance.api')>()),
  fetchComplianceSummary: vi.fn(),
}));
vi.mock('../mode/components/scheduled-change-notice', () => ({ ScheduledChangeNotice: () => null }));
vi.mock('@/api/service-requests.api', () => ({
  fetchServiceRequests: vi.fn(),
  markServiceRequestPaid: vi.fn(),
  markLongRentServiceRequestPaid: vi.fn(),
}));
vi.mock('@/queries/use-cin', () => ({
  useUpdatePropertyCin: () => ({
    mutateAsync: vi.fn(),
    isPending: false,
  }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
const workspace = vi.hoisted(() => ({ permissions: [] as string[] }));
vi.mock('@/hooks/use-workspace', () => ({
  useWorkspace: () => ({
    hasPermission: (context: string, permission: string) => context === 'short-rent' && workspace.permissions.includes(permission),
  }),
}));
vi.mock('@/api/welcome.api', () => ({
  welcomeApi: {
    getLink: vi.fn(() => Promise.resolve({ active: false, url: null, createdAt: null })),
    createLink: vi.fn(),
    rotateLink: vi.fn(),
    getPage: vi.fn(),
    submitConsent: vi.fn(),
  },
}));
vi.mock('qrcode', () => ({ default: { toDataURL: vi.fn(() => Promise.resolve('data:image/png;base64,QRCODE')) } }));
// «Polizia di Stato, ISTAT e imposta» is covered by its own test; here only whether the page mounts it (and so reads its API) is asked.
vi.mock('@/api/compliance-health.api', () => ({ complianceHealthApi: { getConnectionHealth: vi.fn(() => new Promise(() => undefined)) } }));
vi.mock('@/components/layout/app-shell', () => ({
  AppShell: ({ children }: { children: React.ReactNode }) =>
    createElement('div', { 'data-testid': 'app-shell' }, children),
}));
vi.mock('../components/ical-settings', () => ({
  IcalSettings: () => createElement('div', { 'data-testid': 'ical-settings' }),
}));

const PROPERTY_ID = 'prop-test-detail';

const mockDetail: PropertyDetailDto = {
  id: PROPERTY_ID,
  ownerId: 'auth0|owner',
  name: 'Test Villa',
  description: 'A nice place',
  address: 'Via Roma 1',
  city: 'Roma',
  postalCode: '00100',
  bedrooms: 2,
  bathrooms: 1,
  maxGuests: 4,
  nightlyRate: 100,
  cleaningFee: 30,
  damageDeposit: 150,
  cinCode: 'IT058091C27G5FFZDZ',
  cinStatus: 'Valid',
  timezone: 'Europe/Rome',
  amenities: ['WiFi'],
  photoUrls: ['https://ref.supabase.co/storage/v1/object/public/casazen-test-public/properties/p/photos/a.jpg'],
  houseRules: '',
  isActive: true,
  isPaused: false,
  pausedAt: null,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  documents: [],
  otaIntegrations: [
    {
      id: 'ota-1',
      platform: 'Booking.com',
      syncStatus: 'Success',
      lastSyncAt: '2026-06-01T00:00:00Z',
      isActive: true,
      syncEnabled: true,
    },
  ],
  bookingsSummary: {
    totalBookings: 5,
    upcomingBookings: 2,
    activeBookings: 1,
    nextCheckIn: '2026-06-10T00:00:00Z',
    nextCheckOut: null,
  },
  pricingAdapterSummary: {
    isEnabled: false,
    lastAdaptedAt: null,
    nextRunOn: null,
  },
};

const mockRecord = { id: PROPERTY_ID, name: 'Test Villa', isActive: true, isPaused: false, complianceStatus: 'Active', slug: null } as unknown as Property;

function problemError(status: number): AxiosError {
  const config = { headers: new AxiosHeaders() };
  return new AxiosError('Request failed', 'ERR_BAD_RESPONSE', config, null, {
    status,
    statusText: '',
    headers: {},
    config,
    data: { status },
  });
}

function mockDetailError(status: number) {
  const refetch = vi.fn();
  vi.mocked(propertyQueries.usePropertyDetail).mockReturnValue({
    data: undefined,
    isLoading: false,
    isError: true,
    error: problemError(status),
    refetch,
  } as unknown as ReturnType<typeof propertyQueries.usePropertyDetail>);
  return refetch;
}

function pageElement(queryClient: QueryClient, otaPartnerApi: boolean, search: string, crmMarketing: boolean) {
  return createElement(
    QueryClientProvider,
    { client: queryClient },
    createElement(
      FeatureFlagsContext.Provider,
      { value: { flags: { ...DEFAULT_FEATURE_FLAGS, otaPartnerApi, crmMarketing }, isLoading: false } },
      createElement(
        MemoryRouter,
        { initialEntries: [`/properties/${PROPERTY_ID}${search}`] },
        createElement(
          Routes,
          null,
          createElement(Route, { path: '/properties/:id', element: createElement(PropertyDetailPage) })
        )
      )
    )
  );
}

function renderPage(otaPartnerApi = false, search = '', crmMarketing = false) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  queryClient.setQueryData(['me'], buildDemoProfile('short-stay'));
  const view = render(pageElement(queryClient, otaPartnerApi, search, crmMarketing));
  const again = () => view.rerender(pageElement(queryClient, otaPartnerApi, search, crmMarketing));
  return { ...view, again };
}

async function openTheMenu() {
  fireEvent.keyDown(screen.getByRole('button', { name: i18n.t('pageHeader.moreActions') }), { key: 'Enter' });
  return screen.findByRole('menu');
}

describe('PropertyDetailPage', () => {
  let pauseMutation: { mutate: ReturnType<typeof vi.fn>; isPending: boolean };
  let activateMutation: { mutate: ReturnType<typeof vi.fn>; isPending: boolean };

  beforeEach(() => {
    workspace.permissions = ['property.write', 'booking.read', 'booking.write'];
    vi.mocked(welcomeApi.getLink).mockClear();
    vi.mocked(complianceHealthApi.getConnectionHealth).mockClear();
    vi.mocked(fetchServiceRequests).mockResolvedValue({ items: [], total: 0, page: 1, pageSize: 50 });
    const noSection = { count: 0, items: [] };
    vi.mocked(fetchComplianceSummary).mockResolvedValue({
      propertiesPending: noSection,
      guestCheckInsIncomplete: noSection,
      checkoutsDue: noSection,
      alloggiatiFailures: noSection,
      alloggiatiManualRequired: noSection,
      turnoversPending: noSection,
    });
    vi.mocked(propertyQueries.usePropertyDetail).mockReturnValue({
      data: mockDetail,
      isLoading: false,
      isError: false,
    } as ReturnType<typeof propertyQueries.usePropertyDetail>);
    vi.mocked(propertyQueries.useProperty).mockReturnValue({
      data: mockRecord,
      isLoading: false,
      isError: false,
    } as ReturnType<typeof propertyQueries.useProperty>);
    vi.mocked(propertyQueries.useProperties).mockReturnValue({ data: [] } as unknown as ReturnType<typeof propertyQueries.useProperties>);
    pauseMutation = { mutate: vi.fn(), isPending: false };
    activateMutation = { mutate: vi.fn(), isPending: false };
    vi.mocked(propertyQueries.usePauseProperty).mockReturnValue(
      pauseMutation as unknown as ReturnType<typeof propertyQueries.usePauseProperty>,
    );
    vi.mocked(propertyQueries.useActivateProperty).mockReturnValue(
      activateMutation as unknown as ReturnType<typeof propertyQueries.useActivateProperty>,
    );
    vi.mocked(propertyQueries.useArchiveProperty).mockReturnValue({ mutate: vi.fn(), isPending: false } as unknown as ReturnType<typeof propertyQueries.useArchiveProperty>);
    vi.mocked(propertyQueries.useDeleteProperty).mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: false,
      isSuccess: false,
    } as unknown as ReturnType<typeof propertyQueries.useDeleteProperty>);
    vi.mocked(propertyQueries.useUploadPropertyDocument).mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: false,
    } as unknown as ReturnType<typeof propertyQueries.useUploadPropertyDocument>);
    vi.mocked(propertyQueries.useDeletePropertyDocument).mockReturnValue({
      mutate: vi.fn(),
      isPending: false,
    } as unknown as ReturnType<typeof propertyQueries.useDeletePropertyDocument>);
    vi.mocked(propertyQueries.useDownloadPropertyDocument).mockReturnValue({
      mutate: vi.fn(),
      isPending: false,
    } as unknown as ReturnType<typeof propertyQueries.useDownloadPropertyDocument>);
  });

  it('AC8: renders property name and section headings', async () => {
    renderPage();
    expect(screen.getByRole('heading', { name: 'Test Villa' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: i18n.t('property.next.heading') })).toBeInTheDocument();
    expect(screen.getByTestId('property-status')).toHaveTextContent('Pubblicato');
    await waitFor(() => expect(screen.getByTestId('property-next-step')).toHaveAttribute('data-next-step', 'allInOrder'));
  });

  // SU-04: the mismatch between the CIN's ISTAT code and the property's comune is a note, never an error.
  it('PropertyDetailPage_CinIstatMismatch_ShowsANonBlockingNoteOnlyWhenTheApiFlagsIt', () => {
    const view = renderPage(false, '?tab=documents');
    expect(screen.queryByTestId('property-cin-istat-mismatch')).not.toBeInTheDocument();
    view.unmount();

    vi.mocked(propertyQueries.usePropertyDetail).mockReturnValue({
      data: { ...mockDetail, comuneIstatCode: '015146', cinIstatMismatch: true },
      isLoading: false,
      isError: false,
    } as ReturnType<typeof propertyQueries.usePropertyDetail>);
    renderPage(false, '?tab=documents');

    const note = screen.getByTestId('property-cin-istat-mismatch');
    expect(note).toHaveAttribute('role', 'note');
    expect(note).toHaveTextContent(i18n.t('property.cin.istatMismatchShort'));
    expect(note).not.toHaveTextContent(i18n.t('property.cin.istatMismatch'));
    fireEvent.click(within(note).getByRole('button', { name: `Cos'è: ${i18n.t('property.drawer.cin')}` }));
    expect(screen.getByRole('dialog')).toHaveTextContent(i18n.t('property.cin.istatMismatch'));
    expect(screen.getByRole('link', { name: i18n.t('manual.open') })).toHaveAttribute('href', '/guida/cin-identificazione-ticino.html#cin-cosa-e-e-cosa-controlla-casazen');
  });

  it('PropertyDetailPage_PausedProperty_ShowsPausedBadgeAndAnActivateAction', () => {
    vi.mocked(propertyQueries.usePropertyDetail).mockReturnValue({
      data: { ...mockDetail, isPaused: true, pausedAt: '2026-09-20T10:00:00Z' },
      isLoading: false,
      isError: false,
    } as ReturnType<typeof propertyQueries.usePropertyDetail>);

    renderPage();

    expect(screen.getByTestId('property-status')).toHaveTextContent(i18n.t('property.table.paused'));
    expect(screen.getByTestId('property-next-step')).toHaveAttribute('data-next-step', 'reactivate');
    fireEvent.click(screen.getByTestId('property-next-reactivate'));
    expect(activateMutation.mutate).toHaveBeenCalledWith(PROPERTY_ID);
    expect(pauseMutation.mutate).not.toHaveBeenCalled();
  });

  it('PropertyDetailPage_ActiveProperty_PauseButtonCallsTheDedicatedPauseEndpoint', async () => {
    renderPage();

    fireEvent.click(within(await openTheMenu()).getByTestId('property-pause-toggle'));

    expect(pauseMutation.mutate).toHaveBeenCalledWith(PROPERTY_ID);
    expect(activateMutation.mutate).not.toHaveBeenCalled();
  });

  it('PropertyDetailPage_HostWithBookingWrite_LinksNewBookingAndBookingsOfThisProperty', () => {
    renderPage(false, '?tab=activity');
    expect(screen.getByTestId('property-new-booking')).toHaveAttribute(
      'href',
      `/app/short-rent/bookings/create?propertyId=${PROPERTY_ID}`,
    );
    expect(screen.getByTestId('property-bookings-link')).toHaveAttribute(
      'href',
      `/app/short-rent/bookings?propertyId=${PROPERTY_ID}`,
    );
  });

  it('edits the CIN from Documents while the overview shows its status', () => {
    renderPage();
    expect(screen.getByTestId('property-header-cin')).toHaveTextContent('CIN valido');
    fireEvent.click(screen.getByTestId('property-tab-documents'));
    expect(screen.queryByTestId('property-next-step')).not.toBeInTheDocument();
    const documents = within(screen.getByRole('tabpanel'));
    fireEvent.click(documents.getByRole('button', { name: i18n.t('property.detail.editCin') }));
    expect(screen.getByRole('dialog', { name: 'Codice CIN' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Codice CIN' })).toHaveValue('IT058091C27G5FFZDZ');
  });

  it('AC12: does not render apiKey in OTA section', () => {
    renderPage(true);
    fireEvent.click(screen.getByRole('tab', { name: 'Canali OTA' }));
    expect(screen.getByText('Integrazioni OTA')).toBeInTheDocument();
    expect(screen.getByTestId('property-ota-summary').querySelector('[data-brand-logo="Booking.com"] img')).toHaveAttribute('src', '/integrations/ota/booking-com.svg');
    expect(screen.queryByText(/apikey/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/apisecret/i)).not.toBeInTheDocument();
  });

  it('shows only the iCal calendars, without the OTA card, when the otaPartnerApi flag is off', () => {
    renderPage(false);
    expect(screen.queryByRole('tab', { name: 'Canali OTA' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Calendari iCal' }));

    expect(screen.getByTestId('ical-settings')).toBeInTheDocument();
    expect(screen.queryByText('Integrazioni OTA')).not.toBeInTheDocument();
    expect(screen.queryByText('Booking.com')).not.toBeInTheDocument();
  });

  it('PropertyDetailPage_ServiceRequests_ListedByPropertyWithTheirStay', async () => {
    const request = {
      orgId: 'org-1',
      rentalContext: 'ShortRent' as const,
      propertyId: PROPERTY_ID,
      supplierOrgId: 'sup-1',
      category: 'cleaning',
      urgency: 'Normal' as const,
      status: 'Richiesto' as const,
      chargeToGuest: false,
      createdAt: '2026-09-24T08:00:00Z',
      updatedAt: '2026-09-24T08:00:00Z',
    };
    vi.mocked(fetchServiceRequests).mockResolvedValue({
      items: [
        { ...request, id: 'sr-stay', bookingId: 'booking-1' },
        { ...request, id: 'sr-old', bookingId: null },
      ],
      total: 2,
      page: 1,
      pageSize: 50,
    });

    renderPage(false, '?tab=activity');

    expect(await screen.findByTestId('service-request-stay-sr-stay')).toHaveAttribute(
      'href',
      '/app/short-rent/bookings/booking-1',
    );
    expect(screen.getByTestId('service-request-no-stay-sr-old')).toHaveTextContent(i18n.t('serviceRequest.noStayLegacy'));
    expect(fetchServiceRequests).toHaveBeenCalledWith({ propertyId: PROPERTY_ID, pageSize: 50 });
  });

  it('PropertyDetailPage_ServiceRequestsFail_ShowsTheErrorNotAnEmptyList', async () => {
    vi.mocked(fetchServiceRequests).mockRejectedValue(new Error('network'));

    renderPage(false, '?tab=activity');

    expect(await screen.findByTestId('service-requests-error')).toBeInTheDocument();
    expect(screen.queryByTestId('service-requests-empty')).not.toBeInTheDocument();
  });

  // A2-36: only a 404 is "not found"; any other failure is an error with a retry.
  it('PropertyDetailPage_ServerError_ShowsTheErrorWithRetryNotNotFound', () => {
    const refetch = mockDetailError(500);

    renderPage();

    expect(screen.getByTestId('property-load-error')).toHaveTextContent(i18n.t('property.detail.loadError'));
    expect(screen.queryByText(i18n.t('property.detail.notFound'))).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: i18n.t('shared.errorState.retry') }));
    expect(refetch).toHaveBeenCalled();
  });

  it('PropertyDetailPage_Forbidden_ShowsThePermissionErrorNotNotFound', () => {
    mockDetailError(403);

    renderPage();

    expect(screen.getByTestId('property-load-error')).toHaveTextContent(i18n.t('apiErrors.forbidden'));
    expect(screen.queryByTestId('property-not-found')).not.toBeInTheDocument();
  });

  it('PropertyDetailPage_NotFound_ShowsNotFound', () => {
    mockDetailError(404);

    renderPage();

    expect(screen.getByTestId('property-not-found')).toHaveTextContent(i18n.t('property.detail.notFound'));
    expect(screen.queryByTestId('property-load-error')).not.toBeInTheDocument();
  });

  it('PropertyDetailPage_TabInTheUrl_OpensTheIcalCalendars', () => {
    renderPage(false, '?tab=ical');

    expect(screen.getByTestId('ical-settings')).toBeInTheDocument();
  });

  // CRM-03: the QR of the welcome page is for who may write the property, and only where the CRM module is on (its API answers 404 otherwise).
  it('PropertyDetailPage_CrmModuleOnAndPropertyWrite_ShowsTheWelcomeQrCard', async () => {
    renderPage(false, '', true);

    expect(await screen.findByTestId('welcome-qr-card')).toBeInTheDocument();
    expect(welcomeApi.getLink).toHaveBeenCalledWith(PROPERTY_ID);
  });

  it('PropertyDetailPage_CrmModuleOff_NoWelcomeQrCardAndNoCallToItsApi', () => {
    renderPage(false, '', false);

    expect(screen.queryByTestId('welcome-qr-card')).not.toBeInTheDocument();
    expect(welcomeApi.getLink).not.toHaveBeenCalled();
  });

  it('PropertyDetailPage_CrmModuleOnWithoutPropertyWrite_NoWelcomeQrCardAndNoCallToItsApi', () => {
    workspace.permissions = ['booking.read'];

    renderPage(false, '', true);

    expect(screen.queryByTestId('welcome-qr-card')).not.toBeInTheDocument();
    expect(welcomeApi.getLink).not.toHaveBeenCalled();
  });

  // CHK-12 point 7 (E03/F03/US02/T01): the page says whether the police and ISTAT send works, for who may read the property (what its API asks).
  it('PropertyDetailPage_PropertyRead_MountsTheConnectionHealthOfThePropertyAndReadsItsApi', () => {
    workspace.permissions = ['property.read', 'property.write', 'booking.read'];
    renderPage();

    expect(screen.getByTestId('connection-health-panel')).toBeInTheDocument();
    expect(complianceHealthApi.getConnectionHealth).toHaveBeenCalledWith(PROPERTY_ID);
  });

  it('PropertyDetailPage_WithoutPropertyRead_NoConnectionHealthAndNoCallToItsApi', () => {
    workspace.permissions = ['property.write', 'booking.read'];
    renderPage();

    expect(screen.queryByTestId('connection-health-panel')).not.toBeInTheDocument();
    expect(complianceHealthApi.getConnectionHealth).not.toHaveBeenCalled();
  });

  it('PropertyDetailPage_SectionInTheUrl_ScrollsToTheConnectionHealth', () => {
    workspace.permissions = ['property.read', 'property.write', 'booking.read'];
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    renderPage(false, '?section=connection-health');

    expect(scroll).toHaveBeenCalledTimes(1);
    expect(scroll.mock.contexts[0]).toBe(document.getElementById('connection-health'));
    expect(document.getElementById('connection-health')).toHaveFocus();
  });

  // The section exists only once the whole page is there: the skeleton shows until the record is read as well as the detail. The detail may come first, and
  // the scroll must wait for the section instead of running on the skeleton and never again.
  it('PropertyDetailPage_SectionInTheUrlAndTheRecordStillComing_ScrollsAndFocusesTheSectionWhenTheRecordArrives', () => {
    workspace.permissions = ['property.read', 'property.write', 'booking.read'];
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    vi.mocked(propertyQueries.useProperty).mockReturnValue({ data: undefined, isLoading: true, isError: false } as unknown as ReturnType<typeof propertyQueries.useProperty>);
    const { again } = renderPage(false, '?section=connection-health');

    expect(screen.queryByTestId('connection-health-panel')).not.toBeInTheDocument();
    expect(scroll).not.toHaveBeenCalled();

    vi.mocked(propertyQueries.useProperty).mockReturnValue({ data: mockRecord, isLoading: false, isError: false } as ReturnType<typeof propertyQueries.useProperty>);
    again();

    expect(scroll).toHaveBeenCalledTimes(1);
    expect(scroll.mock.contexts[0]).toBe(document.getElementById('connection-health'));
    expect(document.getElementById('connection-health')).toHaveFocus();
  });

  it('PropertyDetailPage_PricesInTheUrlAndTheRecordStillComing_ScrollsToThePricesWhenTheRecordArrives', () => {
    workspace.permissions = ['property.read', 'booking.read'];
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    vi.mocked(propertyQueries.useProperty).mockReturnValue({ data: undefined, isLoading: true, isError: false } as unknown as ReturnType<typeof propertyQueries.useProperty>);
    const { again } = renderPage(false, '?tab=pricing');

    expect(scroll).not.toHaveBeenCalled();

    vi.mocked(propertyQueries.useProperty).mockReturnValue({ data: mockRecord, isLoading: false, isError: false } as ReturnType<typeof propertyQueries.useProperty>);
    again();

    expect(scroll).toHaveBeenCalledTimes(1);
    expect(scroll.mock.contexts[0]).toBe(document.getElementById(PRICING_SECTION_ID));
  });

  it('PropertyDetailPage_PricesInTheUrlAndAFailedReloadOverCachedData_ScrollsWhenThePageComesBack', () => {
    workspace.permissions = ['property.read', 'booking.read'];
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    vi.mocked(propertyQueries.useProperty).mockReturnValue({
      data: mockRecord, isLoading: false, isError: true, error: problemError(503), refetch: vi.fn(),
    } as unknown as ReturnType<typeof propertyQueries.useProperty>);
    const { again } = renderPage(false, '?tab=pricing');

    expect(screen.getByTestId('property-load-error')).toBeInTheDocument();
    expect(scroll).not.toHaveBeenCalled();

    vi.mocked(propertyQueries.useProperty).mockReturnValue({ data: mockRecord, isLoading: false, isError: false } as ReturnType<typeof propertyQueries.useProperty>);
    again();

    expect(scroll).toHaveBeenCalledTimes(1);
    expect(scroll.mock.contexts[0]).toBe(document.getElementById(PRICING_SECTION_ID));
  });

  it('PropertyDetailPage_NoSectionInTheUrl_DoesNotScroll', () => {
    workspace.permissions = ['property.read', 'property.write', 'booking.read'];
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    renderPage();

    expect(scroll).not.toHaveBeenCalled();
  });
});
