import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import { DEFAULT_FEATURE_FLAGS, type FeatureFlags } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { addDays, todayInRome } from '@/lib/stay-dates';
import { documentsByReaderState } from '@/features/owner-portal/owner-summary-model';
import { placeOwnStays, withOwnStays } from '@/features/owner-portal/owner-bookings-model';
import { OwnerDashboard } from '../OwnerDashboard';
import { OwnerBookings } from '../OwnerBookings';
import { OwnerDocuments } from '../OwnerDocuments';

vi.mock('@/api/ownerPortal.api', () => ({
  ownerPortalApi: {
    getProperties: vi.fn(), listStatements: vi.fn(), getCalendar: vi.fn(), listBookings: vi.fn(), listStays: vi.fn(), getSummary: vi.fn(),
    listDocuments: vi.fn(), downloadDocument: vi.fn(), markDocumentRead: vi.fn(), getBookingNet: vi.fn(),
  },
}));
vi.mock('@/hooks/use-auth', () => ({ useAuth: () => ({ user: { name: 'Paola Neri' } }) }));
vi.mock('@/lib/file-download', async (original) => ({ ...(await original<object>()), saveBlobAs: vi.fn() }));

import { ownerPortalApi } from '@/api/ownerPortal.api';

const api = vi.mocked(ownerPortalApi);
const today = todayInRome();
const ALL: Partial<FeatureFlags> = { ownerPortalLayout: true, ownerBookingNet: true, agencyTier: true };

const PROPERTIES = [
  { propertyId: 'p1', propertyName: 'Villa Test', address: 'Via Esempio 1', totalBookings: 4, totalRevenue: 0, occupancyRate: 0, recentBookings: [] },
  { propertyId: 'p2', propertyName: 'Chalet Test', address: 'Via Prova 2', totalBookings: 1, totalRevenue: 0, occupancyRate: 0, recentBookings: [] },
];

const SUMMARY = {
  year: 2026, month: 12,
  currencies: [
    { currency: 'EUR', yearNet: 23419.18, yearNetEstimate: 2396.4,
      lastStatement: { statementId: 's-eur', agencyId: 'a1', agencyName: 'Agenzia Test', year: 2026, month: 11, net: 1598.5, paid: true, paidOn: '2026-12-05', paidAmount: 596.6 },
      nextPayoutEstimate: { year: 2026, month: 12, net: 2396.4 } },
    { currency: 'CHF', yearNet: 10317.2, yearNetEstimate: 3827.6,
      lastStatement: { statementId: 's-chf', agencyId: 'a1', agencyName: 'Agenzia Test', year: 2026, month: 11, net: 806.4, paid: false, paidOn: null, paidAmount: null },
      nextPayoutEstimate: { year: 2026, month: 12, net: 3827.6 } },
  ],
  nights: { monthBooked: 21, monthOwnStays: 2, monthAvailable: 62, monthOccupancy: 0.6774, yearBooked: 214, yearOwnStays: 9 },
  properties: [
    { propertyId: 'p1', agencyId: 'a1', name: 'Villa Test', shortCode: 'VTS', city: 'Bellagio (CO)', currency: 'EUR', monthBooked: 22, monthOwnStays: 2, monthOccupancy: 0.71, monthNet: 2396.4, isFinal: false },
  ],
};

function doc(id: string, readerState: string | undefined, updatedAt: string) {
  return {
    id, orgId: 'o1', propertyOwnerId: 'po1', type: 'Mandate', title: `Mandato ${id} · DOCUMENTO DI TEST`, expiryState: 'none', updatedAt, readerState,
    versions: [{ id: `v-${id}`, versionNumber: 1, fileName: 'mandato.pdf', contentType: 'application/pdf', sizeBytes: 1000, sha256: 'x', state: 'current', uploadedAt: updatedAt }],
  };
}

function wrap(ui: React.ReactNode, flags: Partial<FeatureFlags>, path = '/portale-proprietari') {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, ...flags }, isLoading: false }}>
        <MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>
      </FeatureFlagsContext.Provider>
    </QueryClientProvider>,
  );
}

beforeEach(async () => {
  vi.clearAllMocks();
  await i18n.changeLanguage('it');
  api.getProperties.mockResolvedValue(PROPERTIES as never);
  api.listStatements.mockResolvedValue([] as never);
  api.getCalendar.mockResolvedValue({ propertyId: 'p1', from: today, to: addDays(today, 14), ranges: [] } as never);
  api.listBookings.mockResolvedValue({ from: today, to: addDays(today, 30), countBy: 'arrival', currencies: [], ownStays: [] } as never);
  api.listStays.mockResolvedValue([] as never);
  api.getSummary.mockResolvedValue(SUMMARY as never);
  api.listDocuments.mockResolvedValue({ documents: [doc('d1', 'downloaded', '2026-12-01'), doc('d2', 'new', '2026-11-01')], statements: [] } as never);
  api.downloadDocument.mockResolvedValue(new Blob(['x']) as never);
  api.markDocumentRead.mockResolvedValue(undefined as never);
});
afterEach(cleanup);

describe('the owner overview with the summary', () => {
  it('shows the last statement net apart from the balance, the next transfer, the year per currency and the month per property', async () => {
    wrap(<OwnerDashboard />, ALL);
    const last = await screen.findByTestId('owner-home-last-statement');
    expect(within(last).getAllByTestId('owner-home-last-net').map((item) => item.textContent)).toEqual([expect.stringContaining('1598,50'), expect.stringContaining('806,40')]);
    const balances = within(last).getAllByTestId('owner-home-last-balance');
    expect(balances[0]).toHaveTextContent('Saldo 596,60 € pagato il 05/12/2026');
    expect(balances[1]).toHaveTextContent('Saldo da pagare');

    expect(await screen.findByTestId('owner-home-next-payout')).toHaveTextContent('Prossimo bonifico · dicembre');
    expect(screen.getByTestId('owner-home-year-net-EUR')).toHaveTextContent('di cui stima 2396,40');
    expect(screen.getByTestId('owner-home-year-net-CHF')).toHaveTextContent('10.317,20');
    expect(screen.getByTestId('owner-home-occupancy')).toHaveTextContent('68%');
    expect(screen.getByTestId('owner-home-occupancy')).toHaveTextContent('media dei tuoi 2 immobili');
    expect(screen.getByTestId('owner-home-year-nights')).toHaveTextContent('più 9 tuoi soggiorni');

    const rows = await screen.findAllByTestId('owner-property-month-row');
    expect(rows[0]).toHaveTextContent('VTS');
    expect(rows[0]).toHaveTextContent('71%');
    expect(rows[0]).toHaveTextContent('Stima');
    expect(rows[1]).toHaveTextContent('Chalet Test');
    expect(rows[1]).toHaveTextContent('—');
    expect(api.getSummary).toHaveBeenCalledWith(Number(today.slice(0, 4)), Number(today.slice(5, 7)));
  });

  it('keeps the previous blocks when the summary is not offered', async () => {
    api.getSummary.mockRejectedValue(Object.assign(new Error('not found'), { response: { status: 404 } }));
    wrap(<OwnerDashboard />, ALL);
    expect(await screen.findByTestId('owner-properties')).toBeInTheDocument();
    expect(screen.queryByTestId('owner-home-next-payout')).toBeNull();
    expect(screen.queryByTestId('owner-home-figures')).toBeNull();
  });

  it('does not ask for the summary without the layout flag', async () => {
    wrap(<OwnerDashboard />, { ownerBookingNet: true, agencyTier: true });
    await screen.findByTestId('owner-properties');
    expect(api.getSummary).not.toHaveBeenCalled();
  });

  it('lists the documents to read first and marks one read when the owner opens it', async () => {
    wrap(<OwnerDashboard />, ALL);
    const items = await screen.findAllByTestId('owner-home-document');
    expect(items[0]).toHaveTextContent('Da leggere');
    expect(items[1]).toHaveTextContent('Scaricato');
    fireEvent.click(within(items[0]).getByRole('button'));
    await waitFor(() => expect(api.markDocumentRead).toHaveBeenCalledWith('d2'));
    expect(api.downloadDocument).toHaveBeenCalledWith('d2', 'v-d2');
  });
});

describe('the documents page with the reader state', () => {
  it('shows the state and marks the document read after a download', async () => {
    wrap(<OwnerDocuments />, ALL);
    const states = await screen.findAllByTestId('owner-document-reader-state');
    expect(states.map((item) => item.getAttribute('data-state'))).toEqual(['downloaded', 'new']);
    fireEvent.click(screen.getAllByTestId('owner-document-download')[1]);
    await waitFor(() => expect(api.markDocumentRead).toHaveBeenCalledWith('d2'));
  });

  it('marks nothing when the server sends no reader state', async () => {
    api.listDocuments.mockResolvedValue({ documents: [doc('d1', undefined, '2026-12-01')], statements: [] } as never);
    wrap(<OwnerDocuments />, ALL);
    fireEvent.click(await screen.findByTestId('owner-document-download'));
    await waitFor(() => expect(api.downloadDocument).toHaveBeenCalled());
    expect(api.markDocumentRead).not.toHaveBeenCalled();
    expect(screen.queryByTestId('owner-document-reader-state')).toBeNull();
  });
});

const BOOKING = {
  bookingRef: 'TEST-BK-1', propertyId: 'p1', propertyName: 'Villa Test', propertyShortCode: 'VTS', arrival: '2026-12-05', departure: '2026-12-08', nights: 3, nightsInPeriod: 3,
  channel: 'Airbnb', stay: 750, channelCommission: 0, agencyCommission: 0, costs: 0, net: 517.8, status: 'Estimate',
};
const OWN = { stayId: 'st1', propertyId: 'p1', propertyName: 'Villa Test', propertyShortCode: 'VTS', arrival: '2026-12-11', departure: '2026-12-13', nights: 2, nightsInPeriod: 2 };

describe('own stays and withholding in Prenotazioni', () => {
  beforeEach(() => {
    api.listBookings.mockResolvedValue({
      from: '2026-12-01', to: '2026-12-31', countBy: 'departure', ownStays: [OWN, { ...OWN, stayId: 'st2', propertyId: 'p2', propertyName: 'Chalet Test', propertyShortCode: 'CHT' }],
      currencies: [{ currency: 'EUR', rows: [BOOKING], totals: { stay: 750, channelCommission: 0, agencyCommission: 0, costs: 0, net: 517.8, nights: 3 } }],
    } as never);
    api.getBookingNet.mockResolvedValue({ status: 'Estimate', currency: 'EUR', lines: [], net: 517.8, withholding: { applies: true, ratePercent: 21, withheldByPortal: true } } as never);
  });

  it('puts the own stay without amounts in its property table and the other one apart', async () => {
    wrap(<OwnerBookings />, ALL, '/portale-proprietari/prenotazioni?from=2026-12-01&to=2026-12-31');
    expect(await screen.findByTestId('owner-bookings-own-count')).toHaveTextContent('più 2 tuoi soggiorni');
    const table = screen.getByTestId('owner-bookings-layout-table');
    const own = within(table).getByTestId('owner-own-stay-row');
    expect(own).toHaveTextContent('Tuo soggiorno');
    expect(own.textContent).not.toMatch(/€/);
    expect(table).toHaveTextContent('senza il tuo soggiorno');
    expect(within(screen.getByTestId('owner-own-stays-apart')).getByText('CHT')).toBeInTheDocument();
  });

  it('hides own stays when filtering on the state of the net', async () => {
    wrap(<OwnerBookings />, ALL, '/portale-proprietari/prenotazioni?from=2026-12-01&to=2026-12-31&status=Estimate');
    await screen.findByTestId('owner-bookings-layout-table');
    expect(screen.queryByTestId('owner-own-stay-row')).toBeNull();
  });

  it('writes the withholding rate of the owner and that the channel already withholds', async () => {
    wrap(<OwnerBookings />, ALL, '/portale-proprietari/prenotazioni?from=2026-12-01&to=2026-12-31&detail=TEST-BK-1');
    const text = await screen.findByTestId('owner-booking-net-withholding');
    await waitFor(() => expect(text).toHaveTextContent('La ritenuta del 21% si applica nella distinta mensile'));
    expect(text).toHaveTextContent('la trattiene già il canale');
  });
});

describe('models', () => {
  it('orders the documents to read first and drops those without a state', () => {
    const list = documentsByReaderState([doc('a', 'read', '2026-12-02'), doc('b', 'new', '2026-11-01'), doc('c', undefined, '2026-12-03')] as never, 3);
    expect(list.map((item) => item.id)).toEqual(['b', 'a']);
  });

  it('places own stays in the currency of their property and sorts by arrival', () => {
    const groups = [{ currency: 'EUR', rows: [BOOKING as never] }];
    const placed = placeOwnStays(groups, [OWN, { ...OWN, stayId: 'x', propertyId: 'p9' }]);
    expect(placed.byCurrency.get('EUR')?.map((stay) => stay.stayId)).toEqual(['st1']);
    expect(placed.apart.map((stay) => stay.stayId)).toEqual(['x']);
    expect(withOwnStays([BOOKING as never], [{ ...OWN, arrival: '2026-12-01' }]).map((item) => item.own)).toEqual([true, false]);
  });
});
