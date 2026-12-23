import { createElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { I18nextProvider } from 'react-i18next';
import { AxiosError, type AxiosResponse } from 'axios';
import i18n from '@/i18n/config';
import { bookingsApi } from '@/api/bookings.api';
import { fetchHostSupplierServices, fetchHostSupplierSlots } from '@/api/host-supplier-catalog.api';
import { propertiesApi } from '@/api/properties.api';
import { fetchServiceCategories } from '@/api/service-categories.api';
import { addRequestPhoto, createServiceRequest, fetchMarketplaceSuppliers, fetchSuppliersByProperty, fetchSuppliersForOrganization, fetchWorkProofTemplate } from '@/api/service-requests.api';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { getServiceRequestStatusLabel } from '@/lib/i18n-labels';
import { NOON_UTC, freezeClock } from '@/test/clock';
import type { Booking, MarketplaceCatalogEntry, Property } from '@/types';
import type { ServiceRequest, SupplierPicker } from '@/types/service-request';
import { RequestInterventionPage } from '../request-page';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
const flags = vi.hoisted(() => ({ value: {} as Record<string, boolean> }));
vi.mock('@/hooks/use-feature-flags', () => ({ useFeatureFlags: () => ({ flags: flags.value, isLoading: false }) }));
vi.mock('@/queries/use-users', () => ({
  useCurrentUser: () => ({ user: { id: 'user-1' }, org: { id: 'org-1' } }),
}));
vi.mock('@/components/layout/page-header', () => ({
  PageHeader: ({ title }: { title: string }) => createElement('h1', null, title),
}));
vi.mock('@/api/bookings.api', () => ({
  asBookingPage: (data: unknown) => ({ items: Array.isArray(data) ? data : [], totalCount: 0, page: 1, pageSize: 10 }),
  bookingsApi: { getAll: vi.fn(), getById: vi.fn() },
}));
vi.mock('@/api/properties.api', () => ({ propertiesApi: { getAll: vi.fn() } }));
vi.mock('@/api/service-categories.api', () => ({ fetchServiceCategories: vi.fn() }));
vi.mock('@/api/service-requests.api', () => ({
  addRequestPhoto: vi.fn(),
  createServiceRequest: vi.fn(),
  fetchSuppliersByProperty: vi.fn(),
  fetchSuppliersForOrganization: vi.fn(),
  fetchMarketplaceSuppliers: vi.fn(),
  fetchWorkProofTemplate: vi.fn(),
}));
vi.mock('@/api/host-supplier-catalog.api', () => ({ fetchHostSupplierServices: vi.fn(), fetchHostSupplierSlots: vi.fn() }));

const catalog = vi.hoisted(() => ({ partners: [] as unknown[], loading: false }));
vi.mock('@/queries/use-marketplace', () => ({
  usePartnersByServiceCategory: () => {
    const partners = catalog.partners as MarketplaceCatalogEntry[];
    return {
      partnersFor: (category: string) => partners.filter((partner) => partner.serviceCategories?.includes(category)),
      isLoading: catalog.loading,
    };
  },
}));

const PROPERTY_ID = '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d';
const OTHER_PROPERTY_ID = '7a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4e';
const SUPPLIER_ID = '9e0f1a2b-3c4d-4e5f-8a6b-7c8d9e0f1a2b';
const SERVICE_ID = '3f2a9c1e-7b1d-4c3a-9e2f-0a1b2c3d4e5f';
const STAY_ID = '5b1d3f2a-9c1e-4c3a-8e2f-0a1b2c3d4e5f';
const WAIT = { timeout: 5000 };

const property = { id: PROPERTY_ID, name: 'Casa Mare', city: 'Rimini', address: 'Via Roma 1', comuneIstatCode: '099014' } as Property;
const otherProperty = { id: OTHER_PROPERTY_ID, name: 'Casa Monti', city: 'Cortina', address: 'Via Alta 2', comuneIstatCode: '025016' } as Property;
const supplier = {
  orgId: SUPPLIER_ID,
  legalName: 'Pulizie Rossi',
  phone: '',
  email: '',
  categories: ['cleaning'],
  comuni: ['Rimini'],
  photoUrls: [],
  priceFromCents: 6000,
  priceFromUnit: 'PerJob',
  medianResponseMinutes: 120,
} as SupplierPicker;
const service = {
  id: SERVICE_ID,
  name: 'Pulizia di fine soggiorno',
  category: 'cleaning',
  durationMinutes: 120,
  priceFromCents: 6000,
  priceUnit: 'PerJob' as const,
  requiresQuote: false,
  estimatedAmountCents: 6000,
};
const stay = {
  id: STAY_ID,
  propertyId: PROPERTY_ID,
  checkInDate: '2026-09-26T00:00:00Z',
  checkOutDate: '2026-09-28T00:00:00Z',
  status: 'Confirmed',
  guest: { firstName: 'Mario', lastName: 'Rossi' },
} as Booking;

const cleaningPartner = {
  kind: 'Partner',
  code: 'test-cleaning',
  name: 'TEST Cleaning',
  logoUrl: null,
  benefit: 'Cleaning for short stays.',
  cost: { text: null, invoicedBy: 'Unknown' },
  status: 'NotActive',
  statusScope: 'Org',
  canActivate: true,
  reason: null,
  job: 'Cleaning',
  websiteUrl: 'https://example.com/cleaning',
  serviceCategories: ['cleaning'],
} as MarketplaceCatalogEntry;
const checkinPartner = {
  ...cleaningPartner,
  code: 'test-checkin',
  name: 'TEST Check-in',
  benefit: 'Welcomes the guests.',
  job: 'AccessProperty',
  websiteUrl: 'https://example.com/checkin',
  serviceCategories: ['check-in'],
} as MarketplaceCatalogEntry;

function refusal(status: number, code: string) {
  return new AxiosError('failed', AxiosError.ERR_BAD_REQUEST, undefined, undefined, { status, data: { code }, statusText: '', headers: {}, config: {} } as unknown as AxiosResponse);
}

function renderPage(query = `propertyId=${PROPERTY_ID}&type=cleaning&date=2026-09-25`) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const url = `/app/short-rent/interventions/request${query ? `?${query}` : ''}`;
  return render(
    createElement(I18nextProvider, { i18n },
      createElement(QueryClientProvider, { client },
        createElement(MemoryRouter, { initialEntries: [url] },
          createElement(Routes, null,
            createElement(Route, { path: '/app/short-rent/interventions/request', element: createElement(RequestInterventionPage) }),
          )))),
  );
}

const next = () => fireEvent.click(screen.getByTestId('request-next'));
const stepIs = (id: string) => waitFor(() => expect(screen.getByTestId('request-wizard')).toHaveAttribute('data-step', id), WAIT);

async function reachSummary() {
  fireEvent.click(await screen.findByTestId(`request-supplier-${SUPPLIER_ID}`, undefined, WAIT));
  next();
  fireEvent.click(await screen.findByTestId('request-slot-10:00', undefined, WAIT));
  next();
  await screen.findByTestId('request-supplier-sees', undefined, WAIT);
}

beforeEach(async () => {
  vi.clearAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  freezeClock(NOON_UTC);
  flags.value = { ...DEFAULT_FEATURE_FLAGS };
  await i18n.changeLanguage('it');
  catalog.partners = [cleaningPartner, checkinPartner];
  catalog.loading = false;
  vi.mocked(fetchServiceCategories).mockResolvedValue(['cleaning', 'plumbing']);
  vi.mocked(propertiesApi.getAll).mockResolvedValue([property]);
  vi.mocked(bookingsApi.getAll).mockResolvedValue([] as never);
  vi.mocked(fetchSuppliersByProperty).mockResolvedValue({ items: [supplier], totalCount: 1, page: 1, pageSize: 20 });
  vi.mocked(fetchMarketplaceSuppliers).mockResolvedValue({ items: [supplier], totalCount: 1, page: 1, pageSize: 20 });
  vi.mocked(fetchSuppliersForOrganization).mockResolvedValue({ items: [supplier], totalCount: 1, page: 1, pageSize: 20 });
  vi.mocked(fetchHostSupplierServices).mockResolvedValue({ items: [service] });
  vi.mocked(fetchWorkProofTemplate).mockResolvedValue(null);
  vi.mocked(fetchHostSupplierSlots).mockImplementation(async (_supplier, _service, params) => ({
    serviceId: SERVICE_ID,
    durationMinutes: 120,
    from: params.date ?? null,
    to: params.date ?? null,
    slots: [{ startUtc: `${params.date}T08:00:00Z`, endUtc: `${params.date}T10:00:00Z` }],
  }));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('RequestInterventionPage (SR-08b)', { timeout: 30000 }, () => {
  it('RequestInterventionPage_PropertyAndKindOfWorkInTheAddress_OpensOnTheProposals_AndSendsARequestForTheHouseAlone', async () => {
    vi.mocked(createServiceRequest).mockResolvedValue({ id: 'sr-1', status: 'Richiesto' } as ServiceRequest);
    renderPage();

    await stepIs('proposals');
    await reachSummary();
    expect(screen.getByText(/Totale stimato 66\s*€.*fornitore 60\s*€.*10%.*6\s*€/)).toBeInTheDocument();
    expect(screen.getByTestId('request-supplier-sees')).toHaveTextContent('Non vede mai i dati dei tuoi ospiti');
    fireEvent.click(screen.getByTestId('request-finish'));

    await waitFor(() => expect(createServiceRequest).toHaveBeenCalledTimes(1), WAIT);
    const sent = vi.mocked(createServiceRequest).mock.calls[0][0];
    expect(sent).toMatchObject({
      propertyId: PROPERTY_ID,
      supplierOrgId: SUPPLIER_ID,
      category: 'cleaning',
      urgency: 'Normal',
      serviceListingId: SERVICE_ID,
      scheduledStartUtc: '2026-09-25T08:00:00.000Z',
    });
    expect(sent.durationMinutes).toBeUndefined();
    expect(sent.bookingId).toBeUndefined();
    expect(sent.checklistExtras).toBeUndefined();
    expect(screen.queryByTestId('request-checklist')).toBeNull();
    expect(await screen.findByTestId('wizard-done-primary', undefined, WAIT)).toHaveAttribute('href', '/app/short-rent/interventions/sr-1');
  });

  it('RequestInterventionPage_PhotosWithTheFlag_FollowTheRequestOnceItIsSent', async () => {
    flags.value = { ...DEFAULT_FEATURE_FLAGS, serviceRequestPhotos: true };
    vi.mocked(createServiceRequest).mockResolvedValue({ id: 'sr-9', status: 'Richiesto' } as ServiceRequest);
    vi.mocked(addRequestPhoto).mockResolvedValue(undefined);
    renderPage();

    await stepIs('proposals');
    fireEvent.click(await screen.findByTestId(`request-supplier-${SUPPLIER_ID}`, undefined, WAIT));
    next();
    fireEvent.click(await screen.findByTestId('request-slot-10:00', undefined, WAIT));
    const file = new File(['x'], 'macchia.jpg', { type: 'image/jpeg' });
    fireEvent.change(screen.getByTestId('request-photos-input'), { target: { files: [file] } });
    next();
    expect(await screen.findByTestId('request-summary', undefined, WAIT)).toHaveTextContent('Foto1 foto');
    expect(addRequestPhoto).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('request-finish'));

    await waitFor(() => expect(addRequestPhoto).toHaveBeenCalledWith('sr-9', 'host', file, 'macchia'), WAIT);
    expect(vi.mocked(createServiceRequest).mock.calls[0][0]).not.toHaveProperty('photos');
  });

  it('RequestInterventionPage_ProofOfWorkOn_ShowsTheDefaultListAndSendsThePointsTheHostAdds', async () => {
    vi.mocked(fetchWorkProofTemplate).mockResolvedValue({
      proofKind: 'OnSite',
      items: ['cleaning.rooms', 'cleaning.bathrooms'],
      requiredBeforePhotos: 1,
      requiredAfterPhotos: 2,
      maxExtras: 8,
      maxExtraLength: 120,
    });
    vi.mocked(createServiceRequest).mockResolvedValue({ id: 'sr-2', status: 'Richiesto' } as ServiceRequest);
    renderPage();

    await stepIs('proposals');
    fireEvent.click(await screen.findByTestId(`request-supplier-${SUPPLIER_ID}`, undefined, WAIT));
    next();
    const list = await screen.findByTestId('request-checklist', undefined, WAIT);
    expect(list).toHaveTextContent('Bagni puliti e igienizzati');
    expect(screen.getByTestId('request-checklist-proof')).toHaveTextContent('1 foto all’arrivo e 2 foto del lavoro finito');
    fireEvent.change(screen.getByTestId('request-checklist-input'), { target: { value: '  Bagna   le piante ' } });
    fireEvent.click(screen.getByTestId('request-checklist-add'));
    fireEvent.change(screen.getByTestId('request-checklist-input'), { target: { value: 'bagna le piante' } });
    fireEvent.click(screen.getByTestId('request-checklist-add'));
    expect(screen.getByRole('alert')).toHaveTextContent('Questo punto è già nella lista.');
    expect(screen.getByTestId('request-checklist-extras')).toHaveTextContent('Bagna le piante');
    fireEvent.click(await screen.findByTestId('request-slot-10:00', undefined, WAIT));
    next();
    await screen.findByTestId('request-supplier-sees', undefined, WAIT);
    expect(screen.getByText('2 voci predefinite + 1 tuo punto: Bagna le piante')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('request-finish'));

    await waitFor(() => expect(createServiceRequest).toHaveBeenCalledTimes(1), WAIT);
    expect(vi.mocked(createServiceRequest).mock.calls[0][0].checklistExtras).toEqual(['Bagna le piante']);
  });

  it('RequestInterventionPage_CasaZenSupplierPaidInTheApp_SaysWhatHappensToTheMoneyBeforeSending', async () => {
    flags.value = { ...DEFAULT_FEATURE_FLAGS, supplierOnlinePayments: true };
    renderPage();

    await stepIs('proposals');
    await reachSummary();

    const notice = screen.getByTestId('request-payment-notice');
    expect(notice).toHaveTextContent(i18n.t('requestWizard.review.payment.title'));
    expect(notice).toHaveTextContent('si addebita quando il fornitore accetta');
    expect(notice).toHaveTextContent('24 ore');
    expect(within(notice).getAllByRole('listitem')).toHaveLength(4);
  });

  it('RequestInterventionPage_OwnSupplierOrPaymentsOff_ShowsNoInAppPaymentNotice', async () => {
    flags.value = { ...DEFAULT_FEATURE_FLAGS, supplierOnlinePayments: true };
    vi.mocked(fetchSuppliersByProperty).mockResolvedValue({ items: [{ ...supplier, hostOrigin: true }], totalCount: 1, page: 1, pageSize: 20 });
    renderPage();
    await stepIs('proposals');
    await reachSummary();
    expect(screen.queryByTestId('request-payment-notice')).toBeNull();

    flags.value = { ...DEFAULT_FEATURE_FLAGS };
    vi.mocked(fetchSuppliersByProperty).mockResolvedValue({ items: [supplier], totalCount: 1, page: 1, pageSize: 20 });
    cleanup();
    renderPage();
    await stepIs('proposals');
    await reachSummary();
    expect(screen.queryByTestId('request-payment-notice')).toBeNull();
  });

  it('keeps the addressed departure beyond the first page of stays', async () => {
    vi.mocked(bookingsApi.getById).mockResolvedValue({ ...stay, checkInDate: '2026-09-24T00:00:00Z' } as Booking);
    vi.mocked(createServiceRequest).mockResolvedValue({ id: 'sr-linked', status: 'PresoInCarico' } as ServiceRequest);
    renderPage(`propertyId=${PROPERTY_ID}&bookingId=${STAY_ID}&type=cleaning&date=2026-09-25`);
    expect(await screen.findByTestId('cleaning-brief', undefined, WAIT)).toHaveTextContent('Soggiorno collegato');
    await reachSummary();
    fireEvent.click(screen.getByTestId('request-finish'));
    expect(await screen.findByTestId('wizard-done-secondary', undefined, WAIT)).toHaveAttribute('href', `/app/short-rent/bookings/${STAY_ID}`);
    expect(screen.getByTestId('request-done')).toHaveTextContent(i18n.t('requestWizard.housekeeping.status', { status: getServiceRequestStatusLabel('PresoInCarico', i18n.t) }));
    expect(vi.mocked(createServiceRequest).mock.calls[0][0]).toMatchObject({ bookingId: STAY_ID, propertyId: PROPERTY_ID, category: 'cleaning' });
  });

  it('does not turn a cancelled or mismatched stay into a property-only request', async () => {
    vi.mocked(bookingsApi.getById).mockResolvedValue({ ...stay, propertyId: OTHER_PROPERTY_ID } as Booking);
    renderPage(`propertyId=${PROPERTY_ID}&bookingId=${STAY_ID}&type=cleaning`);
    expect(await screen.findByText(i18n.t('requestWizard.housekeeping.stayUnavailable'), undefined, WAIT)).toBeInTheDocument();
    expect(screen.queryByTestId('request-finish')).not.toBeInTheDocument();
  });

  it('opens the requests list instead of claiming success from an address without a receipt', async () => {
    renderPage('step=fatto');
    expect(await screen.findByText(i18n.t('requestWizard.housekeeping.verifyTitle'), undefined, WAIT)).toBeInTheDocument();
    expect(createServiceRequest).not.toHaveBeenCalled();
  });

  it('limits the scheduled date to the linked stay and lets the host explicitly unlink to book later', async () => {
    vi.mocked(bookingsApi.getById).mockResolvedValue(stay);
    vi.mocked(bookingsApi.getAll).mockResolvedValue([stay] as never);
    vi.mocked(createServiceRequest).mockResolvedValue({ id: 'sr-free', status: 'Richiesto' } as ServiceRequest);
    renderPage(`propertyId=${PROPERTY_ID}&type=cleaning&date=2026-09-29&bookingId=${STAY_ID}`);
    fireEvent.click(await screen.findByTestId(`request-supplier-${SUPPLIER_ID}`, undefined, WAIT));
    next();
    await screen.findByTestId('request-outside-stay', undefined, WAIT);
    expect(screen.getByTestId('request-day')).toHaveAttribute('min', '2026-09-26');
    expect(screen.getByTestId('request-day')).toHaveAttribute('max', '2026-09-28');
    expect(screen.queryByTestId('request-slot-10:00')).toBeNull();
    next();
    await stepIs('details');
    fireEvent.change(screen.getByTestId('request-stay'), { target: { value: '' } });
    fireEvent.click(await screen.findByTestId('request-slot-10:00', undefined, WAIT));
    next();
    await screen.findByTestId('request-supplier-sees', undefined, WAIT);
    fireEvent.click(screen.getByTestId('request-finish'));
    await waitFor(() => expect(createServiceRequest).toHaveBeenCalledTimes(1), WAIT);
    const sent = vi.mocked(createServiceRequest).mock.calls[0][0];
    expect(sent.bookingId).toBeUndefined();
    expect(sent.scheduledStartUtc).toBe('2026-09-29T08:00:00.000Z');
  });

  it('RequestInterventionPage_AStayIsOnlyALink_ChosenAtTheEnd', async () => {
    vi.mocked(bookingsApi.getAll).mockResolvedValue([stay] as never);
    vi.mocked(createServiceRequest).mockResolvedValue({ id: 'sr-2', status: 'Richiesto' } as ServiceRequest);
    renderPage();

    fireEvent.click(await screen.findByTestId(`request-supplier-${SUPPLIER_ID}`, undefined, WAIT));
    next();
    const select = await screen.findByTestId('request-stay', undefined, WAIT);
    await waitFor(() => expect(within(select).getAllByRole('option').length).toBeGreaterThan(1), WAIT);
    fireEvent.change(select, { target: { value: STAY_ID } });
    await waitFor(() => expect(screen.getByTestId('request-day')).toHaveValue('2026-09-28'), WAIT);
    fireEvent.click(await screen.findByTestId('request-slot-10:00', undefined, WAIT));
    next();
    await screen.findByTestId('request-supplier-sees', undefined, WAIT);
    fireEvent.click(screen.getByTestId('request-finish'));

    await waitFor(() => expect(createServiceRequest).toHaveBeenCalledTimes(1), WAIT);
    expect(vi.mocked(createServiceRequest).mock.calls[0][0]).toMatchObject({ bookingId: STAY_ID, scheduledStartUtc: '2026-09-28T08:00:00.000Z' });
  });

  it('RequestInterventionPage_NoAddress_TwoProperties_StartsWithTheProperty_ThenWhoThenTheService', async () => {
    vi.mocked(propertiesApi.getAll).mockResolvedValue([property, otherProperty]);
    renderPage('');

    await stepIs('property');
    fireEvent.click(await screen.findByTestId(`request-property-${OTHER_PROPERTY_ID}`, undefined, WAIT));
    next();
    await stepIs('channel');
    expect(await screen.findByTestId('request-channel-casazen', undefined, WAIT)).toBeChecked();
    expect(screen.getByTestId('request-channel-casazen').closest('label')).toHaveTextContent('Consigliato');
    next();
    await stepIs('service');
    const cleaning = await screen.findByTestId('request-category-cleaning', undefined, WAIT);
    await waitFor(() => expect(cleaning.closest('label')).toHaveTextContent('1 fornitore'), WAIT);
    expect(screen.getByTestId('request-category-plumbing').closest('label')).toHaveTextContent('Ancora nessun fornitore');
    expect(fetchMarketplaceSuppliers).toHaveBeenCalledWith(expect.objectContaining({ propertyId: OTHER_PROPERTY_ID }));
    fireEvent.click(cleaning);
    next();
    await stepIs('proposals');
    expect(await screen.findByTestId(`request-supplier-${SUPPLIER_ID}`, undefined, WAIT)).toBeInTheDocument();
  });

  it('RequestInterventionPage_Properties_AreNamedWithTheirComuneAndAddress', async () => {
    vi.mocked(propertiesApi.getAll).mockResolvedValue([property, otherProperty]);
    renderPage('');

    const choice = (await screen.findByTestId(`request-property-${OTHER_PROPERTY_ID}`, undefined, WAIT)).closest('label');
    expect(choice).toHaveTextContent('Casa MontiCortina · Via Alta 2');
  });

  it('RequestInterventionPage_Suppliers_SayHowTheyCoverThePropertyAndWhichOneIsChosen', async () => {
    const byRadius = { ...supplier, orgId: 'b1b2c3d4-0000-4000-8000-000000000002', legalName: 'Pulizie Bianchi', comuni: [], coverage: { regions: [], radiusAreas: [{ comuneIstatCode: '099014', radiusKm: 20 }] } } as SupplierPicker;
    vi.mocked(fetchSuppliersByProperty).mockResolvedValue({ items: [supplier, byRadius], totalCount: 2, page: 1, pageSize: 20 });
    renderPage();

    const first = await screen.findByTestId(`request-supplier-${SUPPLIER_ID}`, undefined, WAIT);
    expect(first.closest('label')).toHaveTextContent('Serve direttamente il comune');
    expect(first.closest('label')).toHaveTextContent('Scegli');
    expect(screen.getByRole('radio', { name: /Pulizie Bianchi/ }).closest('label')).toHaveTextContent('Copre il comune nel suo raggio');
    fireEvent.click(first);
    await waitFor(() => expect(first.closest('label')).toHaveTextContent('Scelto'));
  });

  it('RequestInterventionPage_OnePropertyAndNoAddress_StartsOnWho', async () => {
    renderPage('');

    await stepIs('channel');
    expect(screen.queryByTestId('request-property-0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d')).not.toBeInTheDocument();
  });

  it('RequestInterventionPage_NextWithoutAnAnswer_StaysOnTheStepAndSaysWhatIsMissing', async () => {
    vi.mocked(propertiesApi.getAll).mockResolvedValue([property, otherProperty]);
    renderPage('');

    await screen.findByTestId(`request-property-${PROPERTY_ID}`, undefined, WAIT);
    next();

    expect((await screen.findAllByText('Scegli l\'immobile.', undefined, WAIT)).length).toBeGreaterThan(0);
    expect(screen.getByTestId('request-wizard')).toHaveAttribute('data-step', 'property');
  });

  it('RequestInterventionPage_TheBestRankedSupplier_IsMarkedRecommended_AndOnlyThatOne', async () => {
    const other = { ...supplier, orgId: 'b1b2c3d4-0000-4000-8000-000000000002', legalName: 'Pulizie Bianchi', hostOrigin: false } as SupplierPicker;
    vi.mocked(fetchSuppliersByProperty).mockResolvedValue({ items: [{ ...supplier, recommended: true, hostOrigin: true }, other], totalCount: 2, page: 1, pageSize: 20 });
    renderPage();

    const first = await screen.findByTestId(`request-supplier-${SUPPLIER_ID}`, undefined, WAIT);

    const badge = await screen.findByTestId('supplier-recommended-badge', undefined, WAIT);
    expect(screen.getAllByTestId('supplier-recommended-badge')).toHaveLength(1);
    expect(badge).toHaveTextContent('Consigliato');
    expect(first.closest('label')).toContainElement(badge);
    expect(first.closest('label')).toHaveTextContent('Fornitore di fiducia');
    expect(screen.getByTestId('request-supplier-b1b2c3d4-0000-4000-8000-000000000002').closest('label')).toHaveTextContent('Marketplace CasaZen');
    expect(screen.getByTestId('request-supplier-b1b2c3d4-0000-4000-8000-000000000002').closest('label')).not.toContainElement(badge);
    expect(screen.getByText(/prima chi serve direttamente il comune.*a parità di vicinanza contano affidabilità e disponibilità/i)).toBeInTheDocument();
  });

  it('RequestInterventionPage_NoSupplierForTheService_SaysSoAndProposesThePartnersOfThatService', async () => {
    vi.mocked(fetchSuppliersByProperty).mockResolvedValue({ items: [], totalCount: 0, page: 1, pageSize: 20 });
    renderPage();

    const empty = await screen.findByTestId('request-no-suppliers', undefined, WAIT);
    expect(empty).toHaveTextContent("In questo territorio non c'è ancora una rete CasaZen per questa categoria.");
    expect(within(empty).getByTestId('marketplace-partner-test-cleaning-link')).toHaveAttribute('href', 'https://example.com/cleaning');
    expect(within(empty).getByTestId('marketplace-partner-test-cleaning')).toHaveTextContent('Cleaning for short stays.');
    expect(within(empty).queryByTestId('marketplace-partner-test-checkin')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('request-go-partners'));
    await stepIs('partners');
    expect(await screen.findByTestId('request-partners')).toHaveTextContent('CasaZen non lo gestisce');
  });

  it('RequestInterventionPage_NoCasazenSupplierAroundTheProperty_StepsAsideToThePartnersAndSendsNothing', async () => {
    vi.mocked(fetchMarketplaceSuppliers).mockResolvedValue({ items: [], totalCount: 0, page: 1, pageSize: 20 });
    renderPage(`propertyId=${PROPERTY_ID}`);

    await stepIs('channel');
    expect(await screen.findByTestId('request-no-network', undefined, WAIT)).toHaveTextContent('Non ci sono ancora fornitori disponibili');
    await waitFor(() => expect(screen.getByTestId('request-channel-external')).toBeChecked(), WAIT);
    expect(screen.getByTestId('request-channel-casazen')).toBeDisabled();
    next();

    await stepIs('service');
    const cleaning = await screen.findByTestId('request-category-cleaning', undefined, WAIT);
    expect(cleaning.closest('label')).toHaveTextContent('TEST Cleaning');
    fireEvent.click(cleaning);
    expect(screen.queryByTestId('request-category-plumbing')).not.toBeInTheDocument();
    next();

    await stepIs('partners');
    expect(await screen.findByTestId('marketplace-partner-test-cleaning-link', undefined, WAIT)).toHaveAttribute('target', '_blank');
    fireEvent.click(screen.getByTestId('request-finish'));
    expect(await screen.findByText('Ora tocca al servizio esterno', undefined, WAIT)).toBeInTheDocument();
    expect(createServiceRequest).not.toHaveBeenCalled();
    expect(screen.getByTestId('wizard-done-primary')).toHaveAttribute('href', `/app/short-rent/marketplace?propertyId=${PROPERTY_ID}`);
  });

  it('RequestInterventionPage_NoPartnerInTheCatalog_TheExternalChannelIsNotOffered_AndNobodyIsSteeredToIt', async () => {
    catalog.partners = [];
    vi.mocked(fetchMarketplaceSuppliers).mockResolvedValue({ items: [], totalCount: 0, page: 1, pageSize: 20 });
    renderPage(`propertyId=${PROPERTY_ID}`);

    await stepIs('channel');
    const note = await screen.findByTestId('request-no-network', undefined, WAIT);
    expect(note).toHaveTextContent('Non ci sono ancora fornitori disponibili');
    expect(note).not.toHaveTextContent('servizi esterni');
    expect(screen.queryByTestId('request-channel-external')).not.toBeInTheDocument();
    expect(screen.getByTestId('request-channel-casazen')).toBeDisabled();
  });

  const PARTNERS_COVERING_NOTHING: Array<[string, string[] | null]> = [
    ['NoServiceListed', null],
    ['AnEmptyListOfServices', []],
    ['OnlyAServiceTheWizardDoesNotOffer', ['pool']],
  ];

  it.each(PARTNERS_COVERING_NOTHING)(
    'RequestInterventionPage_PartnerWith%s_TheExternalChannelIsNotOffered_AndNobodyIsSteeredToIt',
    async (_name, serviceCategories) => {
      catalog.partners = [{ ...cleaningPartner, serviceCategories }];
      vi.mocked(fetchMarketplaceSuppliers).mockResolvedValue({ items: [], totalCount: 0, page: 1, pageSize: 20 });
      renderPage(`propertyId=${PROPERTY_ID}`);

      await stepIs('channel');
      const note = await screen.findByTestId('request-no-network', undefined, WAIT);
      expect(note).toHaveTextContent('Non ci sono ancora fornitori disponibili');
      expect(note).not.toHaveTextContent('servizi esterni');
      expect(screen.queryByTestId('request-channel-external')).not.toBeInTheDocument();
      expect(screen.getByTestId('request-channel-casazen')).toBeDisabled();
    },
  );

  it('RequestInterventionPage_PartnersStillLoading_KeepsTheExternalChannelAndDoesNotSteerToItYet', async () => {
    catalog.partners = [];
    catalog.loading = true;
    vi.mocked(fetchMarketplaceSuppliers).mockResolvedValue({ items: [], totalCount: 0, page: 1, pageSize: 20 });
    renderPage(`propertyId=${PROPERTY_ID}`);

    await stepIs('channel');
    expect(await screen.findByTestId('request-channel-external', undefined, WAIT)).not.toBeChecked();
  });

  it('offers a way to check recorded work after an uncertain send and never repeats the submission itself', async () => {
    vi.mocked(createServiceRequest).mockRejectedValue(new AxiosError('Network Error', AxiosError.ERR_NETWORK));
    renderPage();
    await reachSummary();
    fireEvent.click(screen.getByTestId('request-finish'));
    expect(await screen.findByRole('link', { name: i18n.t('requestWizard.housekeeping.checkList') }, WAIT))
      .toHaveAttribute('href', '/app/short-rent/interventions');
    expect(screen.getByTestId('request-finish-error')).toHaveTextContent(i18n.t('requestWizard.housekeeping.unknown'));
    expect(createServiceRequest).toHaveBeenCalledTimes(1);
  });

  it('RequestInterventionPage_SlotTakenMeanwhile_BringsTheHostBackToTheDetailsWithTheAnswersKept', async () => {
    vi.mocked(createServiceRequest).mockRejectedValue(refusal(409, 'supplier_slot_unavailable'));
    renderPage();

    await reachSummary();
    fireEvent.click(screen.getByTestId('request-finish'));

    expect(await screen.findByTestId('request-finish-error', undefined, WAIT)).toHaveTextContent('Questo orario è appena stato preso');
    await stepIs('details');
    expect(screen.getByTestId('request-chosen-supplier')).toHaveTextContent('Pulizie Rossi');
    expect(await screen.findByTestId(`request-service-${SERVICE_ID}`, undefined, WAIT)).toBeChecked();
    expect(screen.queryByTestId('wizard-done-primary')).not.toBeInTheDocument();
  });

  it('RequestInterventionPage_PropertiesCannotBeRead_SaysSoWithRetry_AndDoesNotOpenOnEmptyLists', async () => {
    vi.mocked(propertiesApi.getAll).mockRejectedValueOnce(new Error('boom')).mockResolvedValue([property]);
    renderPage();

    expect(await screen.findByText('Non riesco a preparare la richiesta.', undefined, WAIT)).toBeInTheDocument();
    expect(screen.queryByTestId('request-wizard')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Riprova' }));
    await stepIs('proposals');
  });

  it('RequestInterventionPage_ChangeSupplier_GoesBackToTheProposals', async () => {
    renderPage();

    fireEvent.click(await screen.findByTestId(`request-supplier-${SUPPLIER_ID}`, undefined, WAIT));
    next();
    fireEvent.click(await screen.findByTestId('request-change-supplier', undefined, WAIT));

    await stepIs('proposals');
    expect(await screen.findByTestId(`request-supplier-${SUPPLIER_ID}`, undefined, WAIT)).toBeChecked();
  });
});

describe('RequestInterventionPage without a property', { timeout: 30000 }, () => {
  const template = (proofKind: 'OnSite' | 'GuestService') => ({ proofKind, items: [], requiredBeforePhotos: 0, requiredAfterPhotos: 0, maxExtras: 8, maxExtraLength: 120 });

  beforeEach(() => {
    flags.value = { ...DEFAULT_FEATURE_FLAGS, serviceRequestWithoutProperty: true };
    vi.mocked(fetchServiceCategories).mockResolvedValue(['cleaning', 'plumbing', 'excursions']);
    vi.mocked(fetchWorkProofTemplate).mockImplementation(async (category) => template(category === 'excursions' ? 'GuestService' : 'OnSite'));
  });

  it('RequestWizard_NoProperty_SkipsTheStay_AsksWhereForACleaning_AndSendsNoProperty', async () => {
    vi.mocked(propertiesApi.getAll).mockResolvedValue([property, otherProperty]);
    vi.mocked(createServiceRequest).mockResolvedValue({ id: 'sr-none', status: 'Richiesto' } as ServiceRequest);
    renderPage('date=2026-09-25');

    await stepIs('property');
    fireEvent.click(await screen.findByTestId('request-property-none', undefined, WAIT));
    expect(screen.getByTestId('request-property-none').closest('label')).toHaveTextContent(i18n.t('requestWizard.property.none.text'));
    next();
    await stepIs('channel');
    await waitFor(() => expect(fetchMarketplaceSuppliers).toHaveBeenCalledWith(expect.objectContaining({ accountScope: true })), WAIT);
    expect(screen.queryByTestId('request-no-comune')).not.toBeInTheDocument();
    next();
    await stepIs('service');
    fireEvent.click(await screen.findByTestId('request-category-cleaning', undefined, WAIT));
    next();
    await stepIs('proposals');
    fireEvent.click(await screen.findByTestId(`request-supplier-${SUPPLIER_ID}`, undefined, WAIT));
    expect(fetchSuppliersForOrganization).toHaveBeenCalledWith('cleaning');
    expect(fetchSuppliersByProperty).not.toHaveBeenCalled();
    next();
    await stepIs('details');
    expect(await screen.findByTestId('request-location', undefined, WAIT)).toBeInTheDocument();
    expect(screen.queryByTestId('request-stay')).not.toBeInTheDocument();
    fireEvent.click(await screen.findByTestId('request-slot-10:00', undefined, WAIT));
    next();
    expect((await screen.findAllByText(i18n.t('requestWizard.errors.locationRequired'), undefined, WAIT)).length).toBeGreaterThan(0);
    await stepIs('details');
    fireEvent.change(screen.getByTestId('request-location'), { target: { value: '  Porto di Rimini, molo 3 ' } });
    next();
    await screen.findByTestId('request-supplier-sees', undefined, WAIT);
    expect(screen.getByText('Senza immobile · Porto di Rimini, molo 3')).toBeInTheDocument();
    expect(vi.mocked(fetchHostSupplierServices).mock.calls.at(-1)?.[1]).toEqual({ propertyId: undefined, category: 'cleaning' });
    fireEvent.click(screen.getByTestId('request-finish'));

    await waitFor(() => expect(createServiceRequest).toHaveBeenCalledTimes(1), WAIT);
    const sent = vi.mocked(createServiceRequest).mock.calls[0][0];
    expect(sent).toMatchObject({ supplierOrgId: SUPPLIER_ID, category: 'cleaning', location: 'Porto di Rimini, molo 3', serviceListingId: SERVICE_ID });
    expect(sent).not.toHaveProperty('propertyId');
    expect(sent.bookingId).toBeUndefined();
  });

  it('RequestWizard_NoProperty_Excursion_WhereIsOptional_AndNotSent', async () => {
    vi.mocked(fetchHostSupplierServices).mockResolvedValue({ items: [{ ...service, category: 'excursions', name: 'Gita in barca' }] });
    vi.mocked(createServiceRequest).mockResolvedValue({ id: 'sr-trip', status: 'Richiesto' } as ServiceRequest);
    renderPage(`propertyId=none&type=excursions&supplierOrgId=${SUPPLIER_ID}&date=2026-09-25`);

    await stepIs('details');
    const where = await screen.findByTestId('request-location', undefined, WAIT);
    await waitFor(() => expect(where.closest('div')?.parentElement).toHaveTextContent(i18n.t('requestWizard.location.hintOptional')), WAIT);
    fireEvent.click(await screen.findByTestId('request-slot-10:00', undefined, WAIT));
    next();
    await screen.findByTestId('request-supplier-sees', undefined, WAIT);
    fireEvent.click(screen.getByTestId('request-finish'));

    await waitFor(() => expect(createServiceRequest).toHaveBeenCalledTimes(1), WAIT);
    const sent = vi.mocked(createServiceRequest).mock.calls[0][0];
    expect(sent).toMatchObject({ category: 'excursions' });
    expect(sent).not.toHaveProperty('propertyId');
    expect(sent.location).toBeUndefined();
  });

  it('RequestWizard_NoPropertyAtAll_DoesNotBlock_AndStartsOnWho', async () => {
    vi.mocked(propertiesApi.getAll).mockResolvedValue([]);
    renderPage('');

    await stepIs('channel');
    expect(screen.queryByText(i18n.t('requestWizard.noProperty.title'))).not.toBeInTheDocument();
  });

  it('RequestWizard_FlagOff_OffersNoChoiceWithoutAProperty', async () => {
    flags.value = { ...DEFAULT_FEATURE_FLAGS };
    vi.mocked(propertiesApi.getAll).mockResolvedValue([property, otherProperty]);
    renderPage('propertyId=none');

    await stepIs('property');
    expect(screen.queryByTestId('request-property-none')).not.toBeInTheDocument();
  });
});
