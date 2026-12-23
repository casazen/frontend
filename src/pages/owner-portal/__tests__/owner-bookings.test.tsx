import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import i18n from '@/i18n/config';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import type { OwnerBookingList } from '@/types';
import { bookingsCsv, monthOf, periodOf, shiftMonth, shownCurrencies } from '@/features/owner-portal/owner-bookings-model';
import { OwnerBookings } from '../OwnerBookings';

vi.mock('@/api/ownerPortal.api', () => ({
  ownerPortalApi: { getProperties: vi.fn(), listBookings: vi.fn(), getBookingNet: vi.fn() },
}));
vi.mock('@/lib/file-download', () => ({ saveBlobAs: vi.fn() }));

import { ownerPortalApi } from '@/api/ownerPortal.api';
import { saveBlobAs } from '@/lib/file-download';

const api = vi.mocked(ownerPortalApi);

const row = (ref: string, changes: Partial<OwnerBookingList['currencies'][number]['rows'][number]> = {}) => ({
  bookingRef: ref, propertyId: 'p1', propertyName: 'Villa Test', propertyShortCode: 'VTS', arrival: '2026-12-05', departure: '2026-12-08', nights: 3, nightsInPeriod: 3,
  channel: 'Airbnb', stay: 750, channelCommission: -112.5, agencyCommission: -127.5, costs: 0, net: 510, status: 'Estimate' as const, ...changes,
});

const LIST: OwnerBookingList = {
  from: '2026-12-01', to: '2026-12-31', countBy: 'departure',
  currencies: [
    { currency: 'EUR', rows: [row('REF-A'), row('REF-B', { status: 'Final', net: 300, stay: 400, channel: 'BookingCom' })], totals: { stay: 1150, channelCommission: 0, agencyCommission: 0, costs: 0, net: 810, nights: 6 } },
    { currency: 'CHF', rows: [row('REF-C', { propertyId: 'p2', propertyName: 'Chalet Test', propertyShortCode: 'CTS', net: 1000, stay: 1400, status: 'Final', channel: 'Vrbo' })], totals: { stay: 1400, channelCommission: 0, agencyCommission: 0, costs: 0, net: 1000, nights: 3 } },
  ],
};

function Where() {
  return <output data-testid="where">{useLocation().search}</output>;
}

function renderPage(search = '', flags: Partial<typeof DEFAULT_FEATURE_FLAGS> = { agencyTier: true, ownerBookingNet: true }) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, ...flags }, isLoading: false }}>
        <MemoryRouter initialEntries={[`/portale-proprietari/prenotazioni${search}`]}>
          <Routes>
            <Route path="/portale-proprietari/prenotazioni" element={<><OwnerBookings /><Where /></>} />
            <Route path="*" element={<p>home</p>} />
          </Routes>
        </MemoryRouter>
      </FeatureFlagsContext.Provider>
    </QueryClientProvider>,
  );
}

beforeEach(async () => {
  await i18n.changeLanguage('it');
  vi.clearAllMocks();
  api.getProperties.mockResolvedValue([]);
  api.listBookings.mockResolvedValue(LIST);
});
afterEach(cleanup);

describe('owner bookings model', () => {
  it('reads a period only when both ends are days in order, otherwise the month of today', () => {
    expect(periodOf('2026-11-01', '2026-12-31', '2026-12-18')).toEqual({ from: '2026-11-01', to: '2026-12-31' });
    expect(periodOf('2026-12-31', '2026-11-01', '2026-12-18')).toEqual({ from: '2026-12-01', to: '2026-12-31' });
    expect(monthOf('2028-02-10')).toEqual({ from: '2028-02-01', to: '2028-02-29' });
    expect(shiftMonth('2026-12-01', 1)).toEqual({ from: '2027-01-01', to: '2027-01-31' });
  });

  it('never adds currencies together and sums only the rows of the state asked for', () => {
    const groups = shownCurrencies(LIST.currencies, 'Final');
    expect(groups.map((group) => [group.currency, group.totals.net])).toEqual([['EUR', 300], ['CHF', 1000]]);
    expect(shownCurrencies(LIST.currencies, 'all')[0].totals).toEqual({ stay: 1150, net: 810, estimate: 510, nights: 6 });
  });

  it('writes a CSV without any guest column', () => {
    const csv = bookingsCsv(shownCurrencies(LIST.currencies, 'all'), ['ref', 'net'], (status) => status, (channel) => channel, ';');
    expect(csv).toContain('"REF-A"');
    expect(csv).toContain('"510"');
    expect(csv).not.toMatch(/guest|ospite|@/i);
  });
});

describe('OwnerBookings', () => {
  it('shows a table per currency with its total, the net state with text and no guest data', async () => {
    renderPage('?from=2026-12-01&to=2026-12-31');
    const tables = await screen.findAllByTestId('owner-bookings-table');
    expect(tables).toHaveLength(2);
    expect(within(tables[0]).getByRole('heading')).toHaveTextContent('Soggiorni in EUR');
    expect(within(tables[0]).getByTestId('owner-bookings-total-net')).toHaveTextContent('810,00 €');
    expect(within(tables[1]).getByTestId('owner-bookings-total-net')).toHaveTextContent(/1000,00\sCHF|1\.000,00\sCHF/);
    expect(within(tables[0]).getAllByTestId('owner-booking-status').map((pill) => pill.textContent)).toEqual(['Stima', 'Definitivo']);
    expect(screen.getByTestId('owner-bookings-net-EUR')).toHaveTextContent('di cui stima 510,00 €');
    expect(within(tables[1]).getByText('Vrbo')).toBeInTheDocument();
    expect(screen.getByTestId('owner-bookings')).not.toHaveTextContent(/@example\.com/);
    expect(api.listBookings).toHaveBeenCalledWith({ from: '2026-12-01', to: '2026-12-31', countBy: 'departure', propertyId: undefined });
  });

  it('keeps the period, the count and the state in the address', async () => {
    renderPage('?from=2026-12-01&to=2026-12-31');
    await screen.findAllByTestId('owner-bookings-table');
    fireEvent.click(screen.getByTestId('owner-bookings-next'));
    expect(screen.getByTestId('where')).toHaveTextContent('from=2027-01-01&to=2027-01-31');
    fireEvent.click(screen.getByTestId('owner-bookings-filters-button'));
    fireEvent.click(screen.getByTestId('owner-bookings-count-nights'));
    expect(screen.getByTestId('where')).toHaveTextContent('countBy=nights');
    fireEvent.click(screen.getByTestId('owner-bookings-status-Final'));
    expect(screen.getByTestId('where')).toHaveTextContent('status=Final');
    await waitFor(() => expect(api.listBookings).toHaveBeenLastCalledWith({ from: '2027-01-01', to: '2027-01-31', countBy: 'nights', propertyId: undefined }));
  });

  it('opens how the net is worked out, read only', async () => {
    api.getBookingNet.mockResolvedValue({
      status: 'Estimate', currency: 'EUR', net: 510,
      lines: [
        { kind: 'Stay', label: 'Soggiorno', amount: 750 },
        { kind: 'Net', label: 'Netto proprietario', amount: 510, subtotal: true },
      ],
    });
    renderPage('?from=2026-12-01&to=2026-12-31');
    const [first] = await screen.findAllByTestId('owner-booking-detail');
    fireEvent.click(first);
    const detail = await screen.findByTestId('owner-booking-net');
    expect(api.getBookingNet).toHaveBeenCalledWith('REF-A');
    expect(await within(detail).findByText('Netto proprietario')).toBeInTheDocument();
    expect(detail).toHaveTextContent('La ritenuta si applica nella distinta mensile');
    expect(within(detail).queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('exports the rows on screen as CSV', async () => {
    renderPage('?from=2026-12-01&to=2026-12-31');
    await screen.findAllByTestId('owner-bookings-table');
    fireEvent.click(screen.getByTestId('owner-bookings-csv'));
    expect(saveBlobAs).toHaveBeenCalledWith(expect.any(Blob), 'prenotazioni-2026-12-01-2026-12-31.csv');
  });

  it('is not there without the flags', () => {
    renderPage('', { agencyTier: true });
    expect(screen.getByText('home')).toBeInTheDocument();
    expect(api.listBookings).not.toHaveBeenCalled();
  });
});

describe('OwnerBookings with ownerPortalLayout', () => {
  const layoutFlags = { agencyTier: true, ownerBookingNet: true, ownerPortalLayout: true };
  const NET = { status: 'Estimate' as const, currency: 'EUR', net: 510, lines: [{ kind: 'Net', label: 'Netto proprietario', amount: 510, subtotal: true }] };

  it('draws the table of the mockup and the phone cards, with no guest column', async () => {
    renderPage('?from=2026-12-01&to=2026-12-31', layoutFlags);
    const table = (await screen.findAllByTestId('owner-bookings-layout-table'))[0];
    const headers = within(table).getAllByRole('columnheader').map((cell) => cell.textContent ?? '');
    expect(headers.join(' ')).not.toMatch(/ospite|guest|nome|email|telefono/i);
    expect(screen.getAllByTestId('owner-booking-card').length).toBe(3);
  });

  it('opens the net on the phone full screen and moves to the next booking', async () => {
    const shared = window.matchMedia;
    window.matchMedia = ((query: string) => ({ matches: query === '(width < 48rem)', media: query, onchange: null, addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false })) as typeof window.matchMedia;
    try {
      api.getBookingNet.mockResolvedValue(NET);
      renderPage('?from=2026-12-01&to=2026-12-31', layoutFlags);
      const [first] = await screen.findAllByTestId('owner-booking-card-detail');
      fireEvent.click(first);
      const sheet = await screen.findByTestId('owner-booking-net-sheet');
      expect(within(sheet).getByTestId('owner-booking-net-position')).toHaveTextContent('1');
      fireEvent.click(within(sheet).getByTestId('owner-booking-net-next'));
      await waitFor(() => expect(api.getBookingNet).toHaveBeenCalledWith('REF-B'));
    } finally {
      window.matchMedia = shared;
    }
  });
});
