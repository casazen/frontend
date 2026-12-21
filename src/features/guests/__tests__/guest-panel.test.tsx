import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import i18n from '@/i18n/config';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { guestsApi } from '@/api/guests.api';
import { bookingsApi } from '@/api/bookings.api';
import { gdprApi } from '@/api/gdpr.api';
import type { Booking, Guest, GuestSummary } from '@/types';
import { GuestDrawerContent } from '../guest-drawer';

vi.mock('@/api/guests.api', () => ({ guestsApi: { getAll: vi.fn(), getById: vi.fn() } }));
vi.mock('@/api/bookings.api', async (original) => ({ ...(await original<typeof import('@/api/bookings.api')>()), bookingsApi: { getByGuestId: vi.fn() } }));
vi.mock('@/api/gdpr.api', () => ({ gdprApi: { getSummary: vi.fn() } }));
vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: () => ({ hasPermission: () => true }) }));
vi.mock('@/queries/use-properties', () => ({ useProperties: () => ({ data: [] }) }));

const summary = (id: string, firstName: string): GuestSummary => ({
  id, firstName, lastName: 'Test', email: `${id}@example.com`, phoneNumber: '', city: 'Roma', country: 'Svezia', createdAt: '2026-01-10T10:00:00Z',
});

const guest = (id: string): Guest => ({
  ...summary(id, 'Greta'), address: '', postalCode: '', placeOfBirth: '', nationality: '', documentNumberMasked: null, documentIssuingCountry: '', hasDocumentScan: false,
  notes: '', consentVersion: '', marketingConsent: true, dataProcessingPurpose: '', erasureRequested: false, isDeleted: false, deletionReason: '', updatedAt: '2026-01-10T10:00:00Z',
});

const stay = (id: string, checkInDate: string, checkOutDate: string, status: Booking['status']) =>
  ({ id, bookingCode: `TEST-${id}`, propertyId: 'p1', propertyName: 'Villa Test', checkInDate, checkOutDate, status, totalPrice: 500, currency: 'EUR', numberOfGuests: 2, source: 'Direct' }) as unknown as Booking;

function wrap(ui: ReactNode, path: string) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, unifiedNavigation: true }, isLoading: false }}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="*" element={ui} />
          </Routes>
        </MemoryRouter>
      </FeatureFlagsContext.Provider>
    </QueryClientProvider>,
  );
}

beforeEach(async () => {
  vi.clearAllMocks();
  await i18n.changeLanguage('it');
  vi.mocked(guestsApi.getAll).mockResolvedValue({ items: [summary('g1', 'Anna'), summary('g2', 'Greta'), summary('g3', 'Carla')], totalCount: 45, page: 1, pageSize: 20 } as never);
  vi.mocked(guestsApi.getById).mockImplementation(async (id: string) => guest(id));
  vi.mocked(gdprApi.getSummary).mockReturnValue(new Promise(() => {}) as never);
  vi.mocked(bookingsApi.getByGuestId).mockResolvedValue([
    stay('s1', '2020-07-11', '2020-07-14', 'CheckedOut'),
    stay('s2', '2020-12-18', '2099-12-21', 'CheckedIn'),
  ] as never);
});
afterEach(cleanup);

describe('the guest panel over Ospiti', () => {
  it('says where the guest is in the list, with the arrows, the state and the stays with their codes', async () => {
    wrap(<GuestDrawerContent id="g2" close={vi.fn()} />, '/app/short-rent/guests?detail=guest:g2');
    expect(await screen.findByTestId('guest-panel-position')).toHaveTextContent('Ospiti · 2 di 45');
    expect(screen.getByTestId('guest-panel-previous')).toBeEnabled();
    expect(screen.getByTestId('guest-panel-next')).toBeEnabled();
    expect(screen.getByTestId('guest-panel-summary')).toHaveTextContent('Svezia · ospite dal 2026');
    expect(await screen.findByText('Ospite ricorrente · 2 soggiorni')).toBeInTheDocument();
    expect(screen.getByText('Consenso marketing')).toBeInTheDocument();
    expect(screen.getByTestId('guest-panel-open-stay')).toHaveTextContent('Apri la prenotazione in corso');
    expect(screen.getByTestId('guest-stay-s2-code')).toHaveTextContent('TEST-s2');
  });

  it('has no arrows for a guest who is not on the page of the list', async () => {
    wrap(<GuestDrawerContent id="g9" close={vi.fn()} />, '/app/short-rent/guests?detail=guest:g9');
    await screen.findByTestId('guest-panel');
    expect(screen.queryByTestId('guest-panel-position')).toBeNull();
  });
});
