import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { I18nextProvider } from 'react-i18next';
import i18n from '@/i18n/config';
import { bookingsApi } from '@/api/bookings.api';
import { alloggiatiApi } from '@/api/alloggiati.api';
import { completeCheckoutWizard, saveCheckoutProgress, startCheckoutWizard } from '@/api/compliance.api';
import { fetchServiceRequests } from '@/api/service-requests.api';
import { fetchServiceCategories } from '@/api/service-categories.api';
import { NOON_UTC, freezeClock } from '@/test/clock';
import type { Booking } from '@/types';
import type { CheckoutGuestNotification, CheckoutWizardState } from '@/types/compliance.types';
import { CheckoutWizardPage } from '../checkout-wizard';

vi.mock('@/hooks/use-commercial-profile', () => import('@/test/subscribed-workspace'));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));
vi.mock('@/queries/use-users', () => ({ useCurrentUser: () => ({ user: { id: 'user-1' }, org: { id: 'org-1' } }) }));
vi.mock('@/api/bookings.api', () => ({ bookingsApi: { getById: vi.fn() } }));
vi.mock('@/api/alloggiati.api', () => ({ alloggiatiApi: { getStatus: vi.fn() } }));
vi.mock('@/api/compliance.api', () => ({
  startCheckoutWizard: vi.fn(),
  completeCheckoutWizard: vi.fn(),
  saveCheckoutProgress: vi.fn(),
  fetchCheckoutWizard: vi.fn(),
  confirmPropertyReady: vi.fn(),
}));
vi.mock('@/api/service-requests.api', () => ({ fetchServiceRequests: vi.fn(), fetchSuppliersByProperty: vi.fn() }));
vi.mock('@/api/service-categories.api', () => ({ fetchServiceCategories: vi.fn() }));
vi.mock('@/components/layout/app-shell', () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => createElement('div', null, children),
}));
vi.mock('@/components/layout/page-header', () => ({
  PageHeader: ({ title }: { title: string }) => createElement('h1', null, title),
}));
vi.mock('@/components/shared/breadcrumb', () => ({ Breadcrumb: () => null }));
vi.mock('@/features/bookings/components/booking-swiss-notification', () => ({
  BookingSwissNotification: (props: { booking: Pick<Booking, 'id' | 'propertyId' | 'checkInDate' | 'status'>; ticino: boolean; propertyLink?: boolean }) =>
    createElement('div', {
      'data-testid': 'swiss-notification-stub',
      'data-ticino': String(props.ticino),
      'data-property-link': String(props.propertyLink),
      'data-property': props.booking.propertyId,
      'data-arrival': props.booking.checkInDate,
      'data-status': props.booking.status,
    }),
}));

const WAIT = { timeout: 5000 };
const BOOKING_ID = 'c0c1d2e3-0000-4000-8000-000000000108';
const PROPERTY_ID = 'c0c1d2e3-0000-4000-8000-0000000001aa';
const ARRIVAL = '2026-09-22T00:00:00Z';

const booking: Booking = {
  id: BOOKING_ID,
  propertyId: PROPERTY_ID,
  userId: 'auth0|host',
  checkInDate: ARRIVAL,
  checkOutDate: '2026-09-24T00:00:00Z',
  numberOfGuests: 2,
  totalPrice: 300,
  currency: 'CHF',
  status: 'CheckedIn',
  source: 'Manual',
  guest: { firstName: 'Anna', lastName: 'Keller', email: 'anna@example.com', phone: '', country: 'CH' },
  createdAt: '2026-09-20T08:00:00Z',
  updatedAt: '2026-09-20T08:00:00Z',
};

const ticinoToNotify: CheckoutGuestNotification = { kind: 'Ticino', swissState: 'ToNotify', arrivalDay: '2026-09-22', dueAt: '2026-09-23T10:00:00Z' };

function wizardState(overrides: Partial<CheckoutWizardState> = {}): CheckoutWizardState {
  return {
    bookingId: BOOKING_ID,
    bookingStatus: 'CheckedIn',
    currentStep: 'stay-summary',
    startedAt: '2026-09-24T09:00:00Z',
    completedAt: null,
    steps: [],
    stay: {
      guestName: 'Anna Keller',
      propertyId: PROPERTY_ID,
      propertyName: 'Casa Lugano',
      propertyCity: 'Lugano',
      checkInDate: ARRIVAL,
      checkOutDate: '2026-09-24T00:00:00Z',
      nights: 2,
      numberOfGuests: 2,
      numberOfAdults: 2,
      numberOfChildren: 0,
      arrivedAt: null,
      source: 'Manual',
      departureConfirmed: true,
    },
    alloggiati: { status: 'NotDue', sent: false, deadlineAt: '2026-09-22T22:00:00Z', isOverdue: false, dataComplete: false },
    cleaning: { choice: 'Skip', supplierOrgId: null, category: null, notes: null, requestId: null },
    touristTax: { recordedAmount: null, currency: 'CHF', collectedWithOnlinePayment: false, collection: 'NotDue' },
    propertyReady: { ready: true, readyAt: null, notes: null },
    guestNotification: ticinoToNotify,
    ...overrides,
  };
}

function renderPage(search = '') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    createElement(I18nextProvider, { i18n },
      createElement(QueryClientProvider, { client },
        createElement(MemoryRouter, { initialEntries: [`/app/short-rent/bookings/${BOOKING_ID}/checkout${search}`] },
          createElement(Routes, null,
            createElement(Route, { path: '/app/short-rent/bookings/:id/checkout', element: createElement(CheckoutWizardPage) }),
          )))),
  );
}

async function onStep(step: string) {
  await waitFor(() => expect(screen.getByTestId('checkout-wizard-form')).toHaveAttribute('data-step', step), WAIT);
  await act(async () => undefined);
}

beforeEach(async () => {
  vi.clearAllMocks();
  sessionStorage.clear();
  freezeClock(NOON_UTC);
  await i18n.changeLanguage('it');
  vi.mocked(bookingsApi.getById).mockResolvedValue(booking);
  vi.mocked(alloggiatiApi.getStatus).mockResolvedValue({
    bookingId: BOOKING_ID,
    status: 'NotDue',
    dataComplete: false,
    deadlineAt: '2026-09-22T22:00:00Z',
    isOverdue: false,
    guestNotification: 'Ticino',
  } as Awaited<ReturnType<typeof alloggiatiApi.getStatus>>);
  vi.mocked(startCheckoutWizard).mockResolvedValue(wizardState());
  vi.mocked(saveCheckoutProgress).mockImplementation(async (_id, command) => ({ ...wizardState(), currentStep: command.currentStep }));
  vi.mocked(fetchServiceCategories).mockResolvedValue(['cleaning']);
  vi.mocked(fetchServiceRequests).mockResolvedValue({ items: [], total: 0, page: 1, pageSize: 20 });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('CheckoutWizardPage for a stay in Switzerland', { timeout: 30000 }, () => {
  it('CheckoutWizardPage_TicinoStay_PoliceStepIsTheNotificationOfTheArrivalDayNeverAlloggiati', async () => {
    renderPage('?step=alloggiati');

    await onStep('alloggiati');
    expect(screen.getByRole('heading', { level: 2, name: i18n.t('compliance.checkout.steps.guestNotification.title') })).toBeInTheDocument();
    const panel = screen.getByTestId('checkout-step-panel-guest-notification');
    const notification = within(panel).getByTestId('swiss-notification-stub');
    expect(notification).toHaveAttribute('data-ticino', 'true');
    expect(notification).toHaveAttribute('data-property-link', 'false');
    expect(notification).toHaveAttribute('data-property', PROPERTY_ID);
    expect(notification).toHaveAttribute('data-arrival', ARRIVAL);
    expect(notification).toHaveAttribute('data-status', 'CheckedIn');
    expect(await within(panel).findByTestId('checkout-guest-notification-data-incomplete', undefined, WAIT)).toBeInTheDocument();
    expect(within(panel).getByTestId('checkout-guest-notification-complete')).toBeEnabled();
    expect(screen.queryByTestId('checkout-step-panel-alloggiati')).not.toBeInTheDocument();
    expect(screen.getByTestId('checkout-wizard-form')).not.toHaveTextContent(/alloggiati|questura/i);
  });

  it('CheckoutWizardPage_OtherCanton_PoliceStepIsTheCantonNotification', async () => {
    vi.mocked(startCheckoutWizard).mockResolvedValue(
      wizardState({ guestNotification: { kind: 'SwissCanton', swissState: 'Unknown', arrivalDay: '2026-09-22', dueAt: null } }),
    );

    renderPage('?step=alloggiati');

    await onStep('alloggiati');
    expect(screen.getByTestId('swiss-notification-stub')).toHaveAttribute('data-ticino', 'false');
    expect(screen.getByTestId('checkout-wizard-form')).not.toHaveTextContent(/alloggiati|questura/i);
  });

  it('CheckoutWizardPage_StepBeforeIt_NamesTheNotificationAsTheNextStep', async () => {
    renderPage('?step=stay-summary');

    await onStep('stay-summary');
    expect(screen.getByTestId('checkout-step-next')).toHaveTextContent(`Continua: ${i18n.t('compliance.checkout.steps.guestNotification.label')}`);
  });

  it('CheckoutWizardPage_TicinoStayClosedNotNotified_SaysSoAndLeadsToTheNotification', async () => {
    vi.mocked(startCheckoutWizard).mockResolvedValue(wizardState({ currentStep: 'property-ready' }));
    vi.mocked(completeCheckoutWizard).mockResolvedValue({
      propertyReady: true,
      bookingStatus: 'CheckedOut',
      serviceRequestId: null,
      wizard: wizardState({ bookingStatus: 'CheckedOut' }),
    });

    renderPage();
    await onStep('property-ready');
    fireEvent.click(screen.getByTestId('checkout-complete-button'));

    await screen.findByRole('heading', { level: 2, name: i18n.t('compliance.checkout.done.title') }, WAIT);
    expect(screen.getByText(i18n.t('compliance.checkout.done.swissToNotify'))).toBeInTheDocument();
    expect(screen.getByText(i18n.t('compliance.checkout.done.next.notifyGuests'))).toBeInTheDocument();
    expect(screen.getByTestId('checkout-done-guest-notification-link')).toHaveAttribute('href', `/app/short-rent/bookings/${BOOKING_ID}?tab=alloggiati`);
    expect(screen.queryByTestId('checkout-done-alloggiati-link')).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: i18n.t('wizard.done.whatNext') })).not.toHaveTextContent(/alloggiati|questura/i);
    expect(screen.getByTestId('checkout-done-next')).not.toHaveTextContent(/alloggiati|questura/i);
  });

  it('CheckoutWizardPage_TicinoStayAlreadyNotified_HasNothingLeftToDo', async () => {
    const notified = wizardState({ guestNotification: { ...ticinoToNotify, swissState: 'Notified' } });
    vi.mocked(startCheckoutWizard).mockResolvedValue({ ...notified, currentStep: 'property-ready' });
    vi.mocked(completeCheckoutWizard).mockResolvedValue({ propertyReady: true, bookingStatus: 'CheckedOut', serviceRequestId: null, wizard: notified });

    renderPage();
    await onStep('property-ready');
    fireEvent.click(screen.getByTestId('checkout-complete-button'));

    await screen.findByRole('heading', { level: 2, name: i18n.t('compliance.checkout.done.title') }, WAIT);
    expect(screen.getByText(i18n.t('compliance.checkout.done.swissNotified'))).toBeInTheDocument();
    expect(screen.getByText(i18n.t('compliance.checkout.done.next.nothing'))).toBeInTheDocument();
    expect(screen.queryByTestId('checkout-done-guest-notification-link')).not.toBeInTheDocument();
  });

  it('CheckoutWizardPage_ItalianStay_KeepsTheAlloggiatiStep', async () => {
    vi.mocked(alloggiatiApi.getStatus).mockResolvedValue({ dataComplete: true } as Awaited<ReturnType<typeof alloggiatiApi.getStatus>>);
    vi.mocked(startCheckoutWizard).mockResolvedValue(
      wizardState({
        alloggiati: { status: 'DaInviareManualmente', sent: false, deadlineAt: '2026-09-22T22:00:00Z', isOverdue: false, dataComplete: true },
        guestNotification: { kind: 'Alloggiati', swissState: null, arrivalDay: '2026-09-22', dueAt: null },
      }),
    );

    renderPage('?step=alloggiati');

    await onStep('alloggiati');
    expect(screen.getByRole('heading', { level: 2, name: i18n.t('compliance.checkout.steps.alloggiati.title') })).toBeInTheDocument();
    expect(screen.getByTestId('checkout-alloggiati-to-send')).toBeInTheDocument();
    expect(screen.queryByTestId('swiss-notification-stub')).not.toBeInTheDocument();
  });
});
