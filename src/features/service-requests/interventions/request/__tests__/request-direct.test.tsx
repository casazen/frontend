import { createElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { I18nextProvider } from 'react-i18next';
import i18n from '@/i18n/config';
import { bookingsApi } from '@/api/bookings.api';
import { fetchHostSupplierServices, fetchHostSupplierSlots } from '@/api/host-supplier-catalog.api';
import { propertiesApi } from '@/api/properties.api';
import { fetchServiceCategories } from '@/api/service-categories.api';
import {
  createServiceRequest,
  createServiceRequestPaymentSession,
  fetchIntervention,
  fetchMarketplaceSupplier,
  fetchSuppliersByProperty,
  fetchSuppliersForOrganization,
  fetchWorkProofTemplate,
} from '@/api/service-requests.api';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { NOON_UTC, freezeClock } from '@/test/clock';
import type { Property } from '@/types';
import type { ServiceRequest, SupplierPicker } from '@/types/service-request';
import { RequestInterventionPage } from '../request-page';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
const flags = vi.hoisted(() => ({ value: {} as Record<string, boolean> }));
vi.mock('@/hooks/use-feature-flags', () => ({ useFeatureFlags: () => ({ flags: flags.value, isLoading: false }) }));
vi.mock('@/queries/use-users', () => ({ useCurrentUser: () => ({ user: { id: 'user-1' }, org: { id: 'org-1' } }) }));
vi.mock('@/components/layout/page-header', () => ({
  PageHeader: ({ title, crumbs }: { title: string; crumbs?: { label: string; to?: string }[] }) =>
    createElement('header', null, createElement('h1', null, title), createElement('nav', { 'data-testid': 'crumbs' }, (crumbs ?? []).map((crumb) => crumb.label).join(' › '))),
}));
vi.mock('@/api/bookings.api', () => ({
  asBookingPage: (data: unknown) => ({ items: Array.isArray(data) ? data : [], totalCount: 0, page: 1, pageSize: 10 }),
  bookingsApi: { getAll: vi.fn(), getById: vi.fn() },
}));
vi.mock('@/api/properties.api', () => ({ propertiesApi: { getAll: vi.fn() } }));
vi.mock('@/api/service-categories.api', () => ({ fetchServiceCategories: vi.fn() }));
vi.mock('@/api/service-requests.api', () => ({
  createServiceRequest: vi.fn(),
  createServiceRequestPaymentSession: vi.fn(),
  fetchIntervention: vi.fn(),
  fetchMarketplaceSupplier: vi.fn(),
  fetchMarketplaceSuppliers: vi.fn(),
  fetchSuppliersByProperty: vi.fn(),
  fetchSuppliersForOrganization: vi.fn(),
  fetchWorkProofTemplate: vi.fn(),
}));
vi.mock('@/api/host-supplier-catalog.api', () => ({ fetchHostSupplierServices: vi.fn(), fetchHostSupplierSlots: vi.fn() }));
vi.mock('@/queries/use-marketplace', () => ({ usePartnersByServiceCategory: () => ({ partnersFor: () => [], isLoading: false }) }));
vi.mock('@/features/public-booking/components/stripe-intent-payment', () => ({
  StripeIntentPayment: ({ onSubmitted, submitLabel }: { onSubmitted: (status: string) => void; submitLabel?: string }) =>
    createElement('div', { 'data-testid': 'stripe-element' },
      createElement('button', { type: 'button', onClick: () => onSubmitted('processing') }, submitLabel ?? 'pay'),
      createElement('button', { type: 'button', onClick: () => onSubmitted('failed') }, 'decline')),
}));

const PROPERTY_ID = '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d';
const OTHER_PROPERTY_ID = '7a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4e';
const SUPPLIER_ID = '9e0f1a2b-3c4d-4e5f-8a6b-7c8d9e0f1a2b';
const SERVICE_ID = '3f2a9c1e-7b1d-4c3a-9e2f-0a1b2c3d4e5f';
const REQUEST_ID = '6c1d3f2a-9c1e-4c3a-8e2f-0a1b2c3d4e5f';
const WAIT = { timeout: 5000 };

const property = { id: PROPERTY_ID, name: 'Casa Mare', city: 'Rimini', address: 'Via Roma 1', comuneIstatCode: '099014' } as Property;
const otherProperty = { id: OTHER_PROPERTY_ID, name: 'Casa Monti', city: 'Cortina', address: 'Via Alta 2', comuneIstatCode: '025016' } as Property;
const supplier = { orgId: SUPPLIER_ID, legalName: 'Pulizie Rossi', phone: '', email: '', categories: ['cleaning'], comuni: ['Rimini'], photoUrls: [] } as SupplierPicker;
const service = {
  id: SERVICE_ID,
  name: 'Pulizia di fine soggiorno',
  category: 'cleaning',
  durationMinutes: 120,
  priceFromCents: 6000,
  priceUnit: 'PerJob' as const,
  requiresQuote: false,
  estimatedAmountCents: 6000,
  photoUrl: 'https://cdn.example.com/pulizia.jpg',
};
const created = { id: REQUEST_ID, status: 'Richiesto', supplierName: 'Pulizie Rossi', propertyId: PROPERTY_ID } as ServiceRequest;
const prepaid = { ...created, requiresPrepayment: true, paymentStatus: null, price: { amountCents: 6600 }, respondBy: '2026-09-25T18:00:00Z' } as unknown as ServiceRequest;
const session = { paymentId: 'pay-1', clientSecret: 'secret', publishableKey: 'pk_test', stripeAccountId: null, amountCents: 6600, currency: 'EUR' };

function Where() {
  const location = useLocation();
  return createElement('output', { 'data-testid': 'where' }, `${location.pathname}${location.search}`);
}

function renderPage(query: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    createElement(I18nextProvider, { i18n },
      createElement(QueryClientProvider, { client },
        createElement(MemoryRouter, { initialEntries: [`/app/short-rent/interventions/request?${query}`] },
          createElement(Routes, null,
            createElement(Route, { path: '/app/short-rent/interventions/request', element: createElement('div', null, createElement(RequestInterventionPage), createElement(Where)) }),
          )))),
  );
}

const DEEP_LINK = `type=cleaning&supplierOrgId=${SUPPLIER_ID}&serviceId=${SERVICE_ID}&date=2026-09-25`;
const send = () => fireEvent.click(screen.getByTestId('direct-request-send'));

beforeEach(async () => {
  vi.clearAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  freezeClock(NOON_UTC);
  flags.value = { ...DEFAULT_FEATURE_FLAGS };
  await i18n.changeLanguage('it');
  vi.mocked(fetchServiceCategories).mockResolvedValue(['cleaning', 'excursions']);
  vi.mocked(propertiesApi.getAll).mockResolvedValue([property]);
  vi.mocked(bookingsApi.getAll).mockResolvedValue([] as never);
  vi.mocked(fetchSuppliersByProperty).mockResolvedValue({ items: [supplier], totalCount: 1, page: 1, pageSize: 20 });
  vi.mocked(fetchSuppliersForOrganization).mockResolvedValue({ items: [supplier], totalCount: 1, page: 1, pageSize: 20 });
  vi.mocked(fetchMarketplaceSupplier).mockResolvedValue({ ...supplier, services: [service] });
  vi.mocked(fetchHostSupplierServices).mockResolvedValue({ items: [service] });
  vi.mocked(fetchWorkProofTemplate).mockImplementation(async (category) => ({
    proofKind: category === 'excursions' ? 'GuestService' : 'OnSite', items: [], requiredBeforePhotos: 0, requiredAfterPhotos: 0, maxExtras: 8, maxExtraLength: 120,
  }));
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

describe('«Richiedi il servizio» from a service card', { timeout: 30000 }, () => {
  it('DirectRequest_DeepLink_ShowsTheChosenServiceAndOnlyWhatTheSupplierNeeds', async () => {
    renderPage(DEEP_LINK);

    expect(await screen.findByRole('heading', { level: 1, name: 'Richiedi il servizio' }, WAIT)).toBeInTheDocument();
    expect(screen.getByTestId('crumbs')).toHaveTextContent('Marketplace › Richiedi il servizio');
    const chosen = await screen.findByTestId('direct-request-service', undefined, WAIT);
    await waitFor(() => expect(chosen).toHaveTextContent('Pulizia di fine soggiorno'), WAIT);
    await waitFor(() => expect(chosen).toHaveTextContent('di Pulizie Rossi'), WAIT);
    expect(chosen.querySelector('img')).toHaveAttribute('src', 'https://cdn.example.com/pulizia.jpg');
    expect(chosen).toHaveTextContent('2 ore');
    expect(screen.getByTestId('direct-request-property')).toHaveValue(PROPERTY_ID);
    expect(await screen.findByTestId('request-slot-10:00', undefined, WAIT)).toBeInTheDocument();
    expect(screen.getByTestId('request-notes')).toBeInTheDocument();
    expect(screen.getByTestId('direct-request-stay')).not.toHaveAttribute('open');
    expect(screen.queryByTestId('request-wizard')).not.toBeInTheDocument();
    expect(screen.queryByTestId('request-urgency-Normal')).not.toBeInTheDocument();
    expect(screen.queryByTestId('request-location')).not.toBeInTheDocument();
    expect(screen.queryByTestId('direct-request-guarantee')).not.toBeInTheDocument();
    expect(screen.getByTestId('direct-request-send')).toHaveTextContent('Invia la richiesta');
    expect(screen.getByTestId('request-page')).not.toHaveTextContent(/intervent/i);
  });

  it('DirectRequest_WithAProperty_SendsTheServiceAndTheSlot', async () => {
    vi.mocked(createServiceRequest).mockResolvedValue(created);
    renderPage(DEEP_LINK);

    fireEvent.click(await screen.findByTestId('request-slot-10:00', undefined, WAIT));
    send();

    await waitFor(() => expect(createServiceRequest).toHaveBeenCalledTimes(1), WAIT);
    const sent = vi.mocked(createServiceRequest).mock.calls[0][0];
    expect(sent).toMatchObject({ propertyId: PROPERTY_ID, supplierOrgId: SUPPLIER_ID, category: 'cleaning', serviceListingId: SERVICE_ID, scheduledStartUtc: '2026-09-25T08:00:00.000Z' });
    expect(sent.location).toBeUndefined();
    expect(await screen.findByTestId('request-done', undefined, WAIT)).toHaveTextContent('Richiesta inviata a Pulizie Rossi');
    expect(screen.getByTestId('wizard-done-secondary')).toHaveAttribute('href', `/app/short-rent/marketplace?propertyId=${PROPERTY_ID}`);
    expect(createServiceRequestPaymentSession).not.toHaveBeenCalled();
  });

  it('distinguishes a four-hour departure at 17:00 from the slot ending at 17:00', async () => {
    freezeClock('2026-12-18T14:40:00Z');
    const trip = { ...service, category: 'excursions', durationMinutes: 240, name: 'Gita in barca' };
    vi.mocked(fetchHostSupplierServices).mockResolvedValue({ items: [trip] });
    vi.mocked(fetchMarketplaceSupplier).mockResolvedValue({ ...supplier, services: [trip] });
    vi.mocked(fetchHostSupplierSlots).mockResolvedValue({
      serviceId: SERVICE_ID, durationMinutes: 240, from: '2026-12-21', to: '2026-12-21',
      slots: [
        { startUtc: '2026-12-21T12:00:00Z', endUtc: '2026-12-21T16:00:00Z' },
        { startUtc: '2026-12-21T16:00:00Z', endUtc: '2026-12-21T20:00:00Z' },
      ],
    });
    vi.mocked(createServiceRequest).mockResolvedValue(created);
    renderPage(`propertyId=${PROPERTY_ID}&type=excursions&supplierOrgId=${SUPPLIER_ID}&serviceId=${SERVICE_ID}&date=2026-12-21`);
    fireEvent.click(await screen.findByRole('button', { name: 'Inizio 13:00 · Fine 17:00' }, WAIT));
    expect(screen.getByTestId('service-schedule')).toHaveTextContent('Inizio13:00Fine17:00Durata4 ore');
    fireEvent.click(screen.getByRole('button', { name: 'Inizio 17:00 · Fine 21:00' }));
    expect(screen.getByTestId('service-schedule')).toHaveTextContent('Inizio17:00Fine21:00Durata4 ore');
    send();
    await waitFor(() => expect(createServiceRequest).toHaveBeenCalledTimes(1), WAIT);
    expect(vi.mocked(createServiceRequest).mock.calls[0][0].scheduledStartUtc).toBe('2026-12-21T16:00:00.000Z');
  });

  it('DirectRequest_NoTime_SaysSoAndSendsNothing', async () => {
    renderPage(DEEP_LINK);

    await screen.findByTestId('request-slot-10:00', undefined, WAIT);
    send();

    expect(await screen.findByText(i18n.t('requestWizard.errors.slotRequired'), undefined, WAIT)).toBeInTheDocument();
    expect(createServiceRequest).not.toHaveBeenCalled();
  });

  it('DirectRequest_WithoutAProperty_AsksWhereForACleaning_ThenSendsTheLocationAndNoProperty', async () => {
    flags.value = { ...DEFAULT_FEATURE_FLAGS, serviceRequestWithoutProperty: true };
    vi.mocked(propertiesApi.getAll).mockResolvedValue([property, otherProperty]);
    vi.mocked(createServiceRequest).mockResolvedValue({ ...created, propertyId: null });
    renderPage(DEEP_LINK);

    const select = await screen.findByTestId('direct-request-property', undefined, WAIT);
    expect(screen.getByTestId('direct-request-pick-property')).toBeInTheDocument();
    fireEvent.change(select, { target: { value: 'none' } });
    expect(await screen.findByTestId('request-location', undefined, WAIT)).toBeInTheDocument();
    expect(screen.queryByTestId('direct-request-stay')).not.toBeInTheDocument();
    fireEvent.click(await screen.findByTestId('request-slot-10:00', undefined, WAIT));
    send();

    expect(await screen.findByText(i18n.t('requestWizard.errors.locationRequired'), undefined, WAIT)).toBeInTheDocument();
    expect(createServiceRequest).not.toHaveBeenCalled();

    fireEvent.change(screen.getByTestId('request-location'), { target: { value: 'Darsena, pontile B' } });
    send();

    await waitFor(() => expect(createServiceRequest).toHaveBeenCalledTimes(1), WAIT);
    const sent = vi.mocked(createServiceRequest).mock.calls[0][0];
    expect(sent).toMatchObject({ supplierOrgId: SUPPLIER_ID, serviceListingId: SERVICE_ID, location: 'Darsena, pontile B' });
    expect(sent).not.toHaveProperty('propertyId');
    expect(fetchHostSupplierSlots).toHaveBeenCalledWith(SUPPLIER_ID, SERVICE_ID, expect.objectContaining({ propertyId: undefined }));
  });

  it('DirectRequest_WithoutAProperty_Excursion_WhereIsOptional', async () => {
    flags.value = { ...DEFAULT_FEATURE_FLAGS, serviceRequestWithoutProperty: true };
    const trip = { ...service, category: 'excursions', name: 'Gita in barca' };
    vi.mocked(fetchHostSupplierServices).mockResolvedValue({ items: [trip] });
    vi.mocked(fetchMarketplaceSupplier).mockResolvedValue({ ...supplier, services: [trip] });
    vi.mocked(createServiceRequest).mockResolvedValue({ ...created, propertyId: null });
    renderPage(`propertyId=none&type=excursions&supplierOrgId=${SUPPLIER_ID}&serviceId=${SERVICE_ID}&date=2026-09-25`);

    await waitFor(() => expect(screen.getByTestId('request-location').closest('div')?.parentElement).toHaveTextContent(i18n.t('requestWizard.location.hintOptional')), WAIT);
    fireEvent.click(await screen.findByTestId('request-slot-10:00', undefined, WAIT));
    send();

    await waitFor(() => expect(createServiceRequest).toHaveBeenCalledTimes(1), WAIT);
    const sent = vi.mocked(createServiceRequest).mock.calls[0][0];
    expect(sent).toMatchObject({ category: 'excursions' });
    expect(sent).not.toHaveProperty('propertyId');
    expect(sent.location).toBeUndefined();
  });
});

describe('«Prenota e paga» for a prepaid service', { timeout: 30000 }, () => {
  beforeEach(() => {
    flags.value = { ...DEFAULT_FEATURE_FLAGS, supplierOnlinePayments: true };
    vi.mocked(createServiceRequest).mockResolvedValue(prepaid);
    vi.mocked(fetchIntervention).mockResolvedValue(prepaid);
    vi.mocked(createServiceRequestPaymentSession).mockResolvedValue(session);
  });

  it('BookAndPay_OpensThePaymentAtOnce_ThenSaysTheServiceIsBooked', async () => {
    renderPage(DEEP_LINK);

    const chosen = await screen.findByTestId('direct-request-service', undefined, WAIT);
    await waitFor(() => expect(chosen).toHaveTextContent(i18n.t('serviceGuarantee.guarantee')), WAIT);
    await waitFor(() => expect(screen.getByTestId('direct-request-send')).toHaveTextContent('Prenota e paga'), WAIT);
    fireEvent.click(await screen.findByTestId('request-slot-10:00', undefined, WAIT));
    send();

    expect(await screen.findByTestId('stripe-element', undefined, WAIT)).toBeInTheDocument();
    expect(createServiceRequestPaymentSession).toHaveBeenCalledWith(REQUEST_ID);
    expect(screen.queryByTestId('request-done')).not.toBeInTheDocument();
    expect(screen.getByTestId('where')).toHaveTextContent(`booked=${REQUEST_ID}`);

    vi.mocked(fetchIntervention).mockResolvedValue({ ...prepaid, paymentStatus: 'Authorized' } as ServiceRequest);
    fireEvent.click(screen.getByRole('button', { name: /Autorizza/ }));

    const booked = await screen.findByTestId('service-booked', undefined, WAIT);
    expect(booked).toHaveTextContent('Servizio prenotato');
    expect(booked).toHaveTextContent(i18n.t('requestService.booked.charge'));
    expect(booked).toHaveTextContent(i18n.t('requestService.booked.release'));
    expect(booked).toHaveTextContent('Il fornitore conferma entro');
    expect(screen.getByTestId('wizard-done-primary')).toHaveAttribute('href', `/app/short-rent/interventions/${REQUEST_ID}`);
    expect(screen.getByTestId('wizard-done-primary')).toHaveTextContent('Vedi il servizio');
    expect(createServiceRequest).toHaveBeenCalledTimes(1);
  });

  it('BookAndPay_PaymentClosedOrDeclined_OffersARetryForTheSameRequest', async () => {
    renderPage(DEEP_LINK);

    fireEvent.click(await screen.findByTestId('request-slot-10:00', undefined, WAIT));
    send();
    await screen.findByTestId('stripe-element', undefined, WAIT);
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });

    const retry = await screen.findByTestId('service-booking-retry', undefined, WAIT);
    expect(retry).toHaveTextContent(i18n.t('requestService.booking.closedPayment'));
    expect(retry).toHaveTextContent(i18n.t('requestService.booking.supplierWaits'));

    fireEvent.click(screen.getByTestId('service-booking-pay-again'));
    await screen.findByTestId('stripe-element', undefined, WAIT);
    expect(createServiceRequestPaymentSession).toHaveBeenCalledTimes(2);
    expect(createServiceRequestPaymentSession).toHaveBeenLastCalledWith(REQUEST_ID);
    expect(createServiceRequest).toHaveBeenCalledTimes(1);
  });

  it('BookAndPay_BackFrom3DSecure_LandsOnTheBookedScreen_OrOnTheRetry', async () => {
    vi.mocked(fetchIntervention).mockResolvedValue({ ...prepaid, paymentStatus: 'Processing' } as ServiceRequest);
    renderPage(`${DEEP_LINK}&booked=${REQUEST_ID}&redirect_status=succeeded&payment_intent=pi_1&payment_intent_client_secret=pi_1_secret`);

    expect(await screen.findByTestId('service-booked', undefined, WAIT)).toHaveTextContent(i18n.t('requestService.booked.processing'));
    await waitFor(() => expect(screen.getByTestId('where')).not.toHaveTextContent('client_secret'), WAIT);
    expect(createServiceRequest).not.toHaveBeenCalled();
    expect(createServiceRequestPaymentSession).not.toHaveBeenCalled();
  });

  it('BookAndPay_BackFrom3DSecureRefused_ShowsTheRetry', async () => {
    renderPage(`${DEEP_LINK}&booked=${REQUEST_ID}&redirect_status=failed`);

    expect(await screen.findByTestId('service-booking-retry', undefined, WAIT)).toHaveTextContent(i18n.t('requestService.booking.failed'));
    expect(createServiceRequestPaymentSession).not.toHaveBeenCalled();
  });

  it('BookAndPay_OwnSupplierPaidOutsideCasaZen_KeepsTheRequestFlow', async () => {
    vi.mocked(fetchSuppliersByProperty).mockResolvedValue({ items: [{ ...supplier, hostOrigin: true }], totalCount: 1, page: 1, pageSize: 20 });
    vi.mocked(createServiceRequest).mockResolvedValue(created);
    renderPage(DEEP_LINK);

    await screen.findByTestId('request-slot-10:00', undefined, WAIT);
    expect(screen.getByTestId('direct-request-send')).toHaveTextContent('Invia la richiesta');
    fireEvent.click(screen.getByTestId('request-slot-10:00'));
    send();

    expect(await screen.findByTestId('request-done', undefined, WAIT)).toBeInTheDocument();
    expect(createServiceRequestPaymentSession).not.toHaveBeenCalled();
  });
});
