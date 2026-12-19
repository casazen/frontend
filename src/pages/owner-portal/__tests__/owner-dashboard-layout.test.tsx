import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import { DEFAULT_FEATURE_FLAGS, type FeatureFlags } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { addDays, todayInRome } from '@/lib/stay-dates';
import { firstNameOf, greetingPlaces, latestStatements, stripDays, upcomingStays } from '@/features/owner-portal/owner-dashboard-model';
import { OwnerDashboard } from '../OwnerDashboard';

vi.mock('@/api/ownerPortal.api', () => ({
  ownerPortalApi: { getProperties: vi.fn(), listStatements: vi.fn(), getCalendar: vi.fn(), listBookings: vi.fn(), listStays: vi.fn() },
}));
vi.mock('@/hooks/use-auth', () => ({ useAuth: () => ({ user: { name: 'Paola Neri', email: 'paola.neri@example.com' } }) }));

import { ownerPortalApi } from '@/api/ownerPortal.api';

const api = vi.mocked(ownerPortalApi);
const today = todayInRome();

function statement(id: string, month: number, net: number, changes: Record<string, unknown> = {}) {
  return {
    statementId: id, agencyId: 'a1', agencyName: 'Agenzia Test', year: 2026, month, version: 1, currency: 'EUR', publishedAt: '2026-12-03T10:00:00Z', superseded: false, hasPdf: true,
    totals: { gross: 0, channelFees: 0, withholding: 0, commission: 0, charges: 0, corrections: 0, net, payments: 0, openingBalance: 0, closingBalance: 0 },
    ...changes,
  };
}

const PROPERTY = { propertyId: 'p1', propertyName: 'Villa Test', address: 'Via Esempio 1', totalBookings: 4, totalRevenue: 0, occupancyRate: 0, recentBookings: [] };

function row(ref: string, arrival: string, changes: Record<string, unknown> = {}) {
  return {
    bookingRef: ref, propertyId: 'p1', propertyName: 'Villa Test', propertyShortCode: 'VTS', arrival, departure: addDays(arrival, 3), nights: 3, nightsInPeriod: 3,
    channel: 'BookingCom', stay: 870, channelCommission: -130.5, agencyCommission: -147.9, costs: -65, net: 526.6, status: 'Estimate', ...changes,
  };
}

function ownStay(state: string, start: string) {
  return {
    id: `s-${state}`, orgId: 'o1', propertyId: 'p1', propertyName: 'Villa Test', propertyOwnerId: 'po1', startDate: start, endDate: addDays(start, 2), nights: 2,
    status: 'Approved', state, syncState: 'Acknowledged', releaseSyncState: 'None', requestedAt: '2026-11-10T10:00:00Z', requestedByContact: false,
  };
}

function renderDashboard(flags: Partial<FeatureFlags>) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, ...flags }, isLoading: false }}>
        <MemoryRouter initialEntries={['/portale-proprietari']}>
          <OwnerDashboard />
        </MemoryRouter>
      </FeatureFlagsContext.Provider>
    </QueryClientProvider>,
  );
}

beforeEach(async () => {
  vi.clearAllMocks();
  await i18n.changeLanguage('it');
  api.getProperties.mockResolvedValue([PROPERTY] as never);
  api.listStatements.mockResolvedValue([
    statement('s-old', 10, 2140.2),
    statement('s-new', 11, 1598.5, { payoutSlips: [{ payoutId: 'pay1', number: 1, paidOn: '2026-12-05', currency: 'EUR', netAmount: 596.6 }] }),
  ] as never);
  api.getCalendar.mockResolvedValue({ propertyId: 'p1', from: today, to: addDays(today, 14), ranges: [
    { start: today, end: addDays(today, 2), kind: 'occupied' },
    { start: addDays(today, 2), end: addDays(today, 4), kind: 'ownerStay' },
    { start: addDays(today, 4), end: addDays(today, 14), kind: 'available' },
  ] } as never);
  api.listBookings.mockResolvedValue({ from: today, to: addDays(today, 30), countBy: 'arrival', currencies: [
    { currency: 'EUR', rows: [row('TEST-BK-0488', addDays(today, 5))], totals: { stay: 870, channelCommission: 0, agencyCommission: 0, costs: 0, net: 526.6, nights: 3 } },
  ] } as never);
  api.listStays.mockResolvedValue([ownStay('confirmed', addDays(today, 2)), ownStay('rejected', addDays(today, 8))] as never);
});
afterEach(cleanup);

describe('the owner overview with ownerPortalLayout', () => {
  it('is the overview of today with the flag off', async () => {
    renderDashboard({ ownerBookingNet: true, agencyTier: true });
    expect(await screen.findByRole('heading', { level: 1, name: 'Portale Proprietari' })).toBeInTheDocument();
    expect(await screen.findByTestId('owner-home-focus')).toBeInTheDocument();
    expect(screen.queryByTestId('owner-home-strip')).toBeNull();
    expect(screen.queryByTestId('owner-home-upcoming')).toBeNull();
    expect(api.listBookings).not.toHaveBeenCalled();
  });

  it('greets the owner and shows the last statement, the 14 nights and the upcoming stays, without any guest', async () => {
    const { container } = renderDashboard({ ownerPortalLayout: true, ownerBookingNet: true, agencyTier: true });
    expect(await screen.findByRole('heading', { level: 1, name: 'Panoramica' })).toBeInTheDocument();
    expect(await screen.findByText(/^Buongiorno Paola: ecco come vanno Villa Test a /)).toBeInTheDocument();

    const last = await screen.findByTestId('owner-home-last-statement');
    expect(last).toHaveTextContent('Ultima distinta · novembre 2026');
    expect(within(last).getByTestId('owner-home-last-net')).toHaveTextContent('1598,50');
    expect(within(last).getByTestId('owner-home-last-transfer')).toHaveTextContent('596,60');

    const days = await screen.findAllByTestId('owner-home-strip-day');
    expect(days).toHaveLength(14);
    expect(days[0]).toHaveAttribute('data-kind', 'occupied');
    expect(days[2]).toHaveTextContent('Tuo soggiorno');

    const rows = await screen.findAllByTestId('owner-home-upcoming-row');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveAttribute('data-own', 'true');
    expect(rows[1]).toHaveTextContent('Booking.com');
    expect(rows[1]).toHaveTextContent('526,60');
    expect(container.textContent).not.toMatch(/@example\.com/);
  });

  it('does not ask for the bookings when Prenotazioni is off', async () => {
    renderDashboard({ ownerPortalLayout: true });
    await screen.findByTestId('owner-home-strip');
    expect(screen.queryByTestId('owner-home-upcoming')).toBeNull();
    expect(api.listBookings).not.toHaveBeenCalled();
  });
});

describe('the model of the overview', () => {
  it('cuts the 14 nights on the ranges, end excluded, and leaves a night with no range without a state', () => {
    const days = stripDays('2026-12-14', [{ start: '2026-12-14', end: '2026-12-16', kind: 'occupied' }], 3);
    expect(days.map((day) => day.kind)).toEqual(['occupied', 'occupied', null]);
  });

  it('takes the statements in force of the last month only', () => {
    const list = latestStatements([statement('a', 11, 1), statement('b', 11, 2, { superseded: true, version: 2 }), statement('c', 10, 3)] as never);
    expect(list.map((item) => item.statementId)).toEqual(['a']);
  });

  it('merges bookings and approved own stays by arrival, and leaves out rejected ones', () => {
    const rows = upcomingStays(
      [{ currency: 'EUR', rows: [row('R1', '2026-12-20') as never], totals: { stay: 0, channelCommission: 0, agencyCommission: 0, costs: 0, net: 0, nights: 0 } }],
      [ownStay('confirmed', '2026-12-18'), ownStay('rejected', '2026-12-19')] as never,
      '2026-12-14',
      '2027-01-13',
    );
    expect(rows.map((item) => item.key)).toEqual(['s-s-confirmed', 'b-R1']);
  });

  it('names up to three properties and the first name only', () => {
    expect(greetingPlaces(['A', 'B'], 'it', 'i tuoi immobili')).toBe('A e B');
    expect(greetingPlaces(['A', 'B', 'C', 'D'], 'it', 'i tuoi immobili')).toBe('i tuoi immobili');
    expect(firstNameOf({ name: 'Paola Neri' })).toBe('Paola');
    expect(firstNameOf({ name: 'paola@example.com' })).toBe('');
  });
});
