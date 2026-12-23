import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import i18n from '@/i18n/config';
import { DEFAULT_FEATURE_FLAGS, type FeatureFlags } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { addDays, todayInRome } from '@/lib/stay-dates';
import { statementRangeOf, statementsInRange, statementTotals } from '@/features/owner-portal/statements-layout-model';
import { calendarMonthOf, leadingBlanks, monthFigures, shiftCalendarMonth } from '@/features/owner-portal/owner-property-model';
import { CHF_STATEMENT, EUR_STATEMENT, statementDetail } from './owner-statement-fixtures';
import { OwnerStatements } from '../OwnerStatements';
import { OwnerProperties } from '../OwnerProperties';
import { OwnerCalendar } from '../OwnerCalendar';
import { OwnerStatementDetail } from '../OwnerStatementDetail';

vi.mock('@/api/ownerPortal.api', () => ({
  ownerPortalApi: {
    getProperties: vi.fn(), listStatements: vi.fn(), getStatement: vi.fn(), listInvoices: vi.fn(), listExternalDocuments: vi.fn(), getCalendar: vi.fn(), getWithholding: vi.fn(),
    listIssuedDocuments: vi.fn(), listStays: vi.fn(), getStayRule: vi.fn(), requestStay: vi.fn(), cancelStay: vi.fn(),
  },
}));

import { ownerPortalApi } from '@/api/ownerPortal.api';

const api = vi.mocked(ownerPortalApi);
const today = todayInRome();
const month = calendarMonthOf(today);

const PROPERTY = {
  propertyId: 'p1', propertyName: 'Villa Test', address: 'Via Esempio 1', totalBookings: 4, totalRevenue: 0, occupancyRate: 0,
  recentBookings: [{ bookingId: 'b1', checkInDate: '2026-11-02', checkOutDate: '2026-11-05', channel: 'Airbnb', status: 'Confirmed' }],
};

function renderAt(path: string, route: string, element: React.ReactElement, flags: Partial<FeatureFlags>) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, ...flags }, isLoading: false }}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path={route} element={element} />
          </Routes>
        </MemoryRouter>
      </FeatureFlagsContext.Provider>
    </QueryClientProvider>,
  );
}

beforeEach(async () => {
  vi.clearAllMocks();
  await i18n.changeLanguage('it');
  api.listStatements.mockResolvedValue([CHF_STATEMENT, EUR_STATEMENT] as never);
  api.getStatement.mockImplementation(async (id: string) => statementDetail(id === EUR_STATEMENT.statementId ? EUR_STATEMENT : CHF_STATEMENT) as never);
  api.listInvoices.mockResolvedValue([] as never);
  api.listExternalDocuments.mockResolvedValue([] as never);
  api.getProperties.mockResolvedValue([PROPERTY] as never);
  api.getCalendar.mockResolvedValue({ propertyId: 'p1', from: month.from, to: month.end, ranges: [
    { start: month.from, end: addDays(month.from, 3), kind: 'occupied' },
    { start: addDays(month.from, 3), end: addDays(month.from, 5), kind: 'ownerStay', stayId: 's1' },
    { start: addDays(month.from, 5), end: month.end, kind: 'available' },
  ] } as never);
  api.listStays.mockResolvedValue([] as never);
  api.getStayRule.mockResolvedValue({ rule: { propertyId: 'p1', minAdvanceDays: 14, minNights: 2, approvalRequired: true, blackouts: [] }, year: 2026, nightsUsed: 0 } as never);
});
afterEach(cleanup);

function asPhone() {
  const shared = window.matchMedia;
  window.matchMedia = ((query: string) => ({ matches: query === '(width < 48rem)', media: query, onchange: null, addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false })) as typeof window.matchMedia;
  return () => { window.matchMedia = shared; };
}

describe('the statement list helpers', () => {
  it('keeps only days in the address', () => {
    expect(statementRangeOf('2026-10-01', 'nonsense')).toEqual({ from: '2026-10-01', to: '' });
    expect(statementRangeOf(null, null)).toEqual({ from: '', to: '' });
  });

  it('keeps a statement whose month touches the range', () => {
    const list = [CHF_STATEMENT, EUR_STATEMENT];
    expect(statementsInRange(list, { from: '', to: '' })).toHaveLength(2);
    expect(statementsInRange(list, { from: '2026-10-31', to: '' }).map((s) => s.statementId)).toEqual(['st-chf']);
    expect(statementsInRange(list, { from: '', to: '2026-09-30' }).map((s) => s.statementId)).toEqual(['st-eur']);
  });

  it('adds the nets per currency and leaves a superseded version out', () => {
    const replaced = { ...EUR_STATEMENT, statementId: 'st-old', superseded: true };
    expect(statementTotals([CHF_STATEMENT, EUR_STATEMENT, replaced, { ...EUR_STATEMENT, statementId: 'st-eur-2' }])).toEqual([
      { currency: 'CHF', count: 1, net: 1234.5 },
      { currency: 'EUR', count: 2, net: 1975.3 },
    ]);
  });
});

describe('the property month helpers', () => {
  it('counts the occupied nights of the month and each stay of the owner once', () => {
    const november = calendarMonthOf('2026-11-15');
    expect(november).toEqual({ from: '2026-11-01', end: '2026-12-01' });
    expect(shiftCalendarMonth(november, -1)).toEqual({ from: '2026-10-01', end: '2026-11-01' });
    expect(shiftCalendarMonth(november, 1)).toEqual({ from: '2026-12-01', end: '2027-01-01' });
    expect(monthFigures(november, [
      { start: '2026-10-30', end: '2026-11-03', kind: 'occupied' },
      { start: '2026-11-28', end: '2026-12-02', kind: 'ownerStay', stayId: 's1' },
      { start: '2026-12-02', end: '2026-12-05', kind: 'ownerStay', stayId: 's2' },
    ])).toEqual({ occupiedNights: 2, ownerStays: 1 });
  });

  it('starts the grid on Monday', () => {
    expect(leadingBlanks('2026-11-01')).toBe(6);
    expect(leadingBlanks('2026-12-01')).toBe(1);
  });
});

describe('the statements with ownerPortalLayout', () => {
  it('has no filter, totals or panel with the flag off', async () => {
    renderAt('/contabilita?distinta=st-chf', '/contabilita', <OwnerStatements />, {});
    expect(await screen.findAllByTestId('owner-statement')).toHaveLength(2);
    expect(screen.queryByTestId('owner-statements-filter')).toBeNull();
    expect(screen.queryByTestId('owner-statements-totals')).toBeNull();
    expect(screen.queryByTestId('owner-statement-panel')).toBeNull();
    expect(screen.getAllByTestId('owner-statement-open')[0].getAttribute('href')).toContain('/st-chf');
  });

  it('filters by home when the statements name more than one', async () => {
    const lake = { propertyId: 'p1', name: 'TEST Villa', shortCode: 'VUL' };
    const alps = { propertyId: 'p2', name: 'TEST Baita', shortCode: null };
    api.listStatements.mockResolvedValue([{ ...CHF_STATEMENT, properties: [lake, alps] }, { ...EUR_STATEMENT, properties: [alps] }] as never);
    renderAt('/contabilita', '/contabilita', <OwnerStatements />, { ownerPortalLayout: true });
    fireEvent.click(await screen.findByTestId('owner-statements-filters-button'));
    const choice = await screen.findByTestId('owner-statements-home');
    expect(within(choice).getAllByRole('option').map((option) => option.textContent)).toEqual(['Tutti (2)', 'TEST Baita', 'VUL · TEST Villa']);
    fireEvent.change(choice, { target: { value: 'p1' } });
    fireEvent.click(screen.getByTestId('owner-statements-search'));
    expect((await screen.findByTestId('owner-statements-count')).textContent).toBe('1 distinta · dalla più recente');
    expect(screen.getByTestId('owner-statements-range').textContent).toBe('VUL · TEST Villa');
    expect(screen.queryByTestId('owner-statements-total-EUR')).toBeNull();
    expect(screen.getByTestId('owner-statements-filters-button').textContent).toBe('Filtri · 1');
  });

  it('filters by the range of the address and counts the statements in it', async () => {
    renderAt('/contabilita?from=2026-10-01&to=2026-10-31', '/contabilita', <OwnerStatements />, { ownerPortalLayout: true });
    expect(await screen.findAllByTestId('owner-statement')).toHaveLength(1);
    expect(screen.getByTestId('owner-statements-count').textContent).toBe('1 distinta · dalla più recente');
    expect(within(screen.getByTestId('owner-statements-totals')).getByText(/Totale in CHF · 1 distinta/)).toBeTruthy();
    expect(screen.queryByTestId('owner-statements-total-EUR')).toBeNull();
    fireEvent.click(screen.getByTestId('owner-statements-filters-button'));
    fireEvent.click(await screen.findByRole('button', { name: 'Azzera i filtri' }));
    expect(await screen.findAllByTestId('owner-statement')).toHaveLength(2);
  });

  it('says so when no statement falls in the range', async () => {
    renderAt('/contabilita?from=2025-01-01&to=2025-01-31', '/contabilita', <OwnerStatements />, { ownerPortalLayout: true });
    expect(await screen.findByTestId('owner-statements-none-in-range')).toBeTruthy();
  });

  it('refuses a range that ends before it starts', async () => {
    renderAt('/contabilita', '/contabilita', <OwnerStatements />, { ownerPortalLayout: true });
    await screen.findAllByTestId('owner-statement');
    fireEvent.click(screen.getByTestId('owner-statements-filters-button'));
    fireEvent.change(await screen.findByTestId('owner-statements-from'), { target: { value: '2026-10-10' } });
    fireEvent.change(screen.getByTestId('owner-statements-to'), { target: { value: '2026-10-01' } });
    expect((screen.getByTestId('owner-statements-search') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText('La data «Al» viene prima della data «Dal».')).toBeTruthy();
  });

  it('opens a statement in the side panel and moves to the next one', async () => {
    renderAt('/contabilita?distinta=st-chf', '/contabilita', <OwnerStatements />, { ownerPortalLayout: true });
    const panel = await screen.findByTestId('owner-statement-panel');
    expect(within(panel).getByTestId('owner-statement-panel-position').textContent).toBe('Distinte · 1 di 2');
    expect((within(panel).getByTestId('owner-statement-panel-previous') as HTMLButtonElement).disabled).toBe(true);
    expect(await within(panel).findByTestId('owner-statement-open-page')).toBeTruthy();
    fireEvent.click(within(panel).getByTestId('owner-statement-panel-next'));
    expect((await screen.findByTestId('owner-statement-panel-position')).textContent).toBe('Distinte · 2 di 2');
    expect(screen.getAllByTestId('owner-statement-open')[0].getAttribute('href')).toContain('distinta=st-chf');
  });
});

describe('the property page with ownerPortalLayout', () => {
  it('is the page of today with the flag off', async () => {
    renderAt('/immobili/p1', '/immobili/:propertyId', <OwnerProperties />, {});
    expect(await screen.findByTestId('owner-recent-bookings')).toBeTruthy();
    expect(screen.queryByTestId('owner-breadcrumb')).toBeNull();
    expect(screen.queryByTestId('owner-property-occupied-nights')).toBeNull();
    expect(api.getCalendar).not.toHaveBeenCalled();
  });

  it('has the breadcrumb, the month tiles and the bookings table with only dates, channel and status', async () => {
    renderAt('/immobili/p1', '/immobili/:propertyId', <OwnerProperties />, { ownerPortalLayout: true });
    const crumbs = await screen.findByTestId('owner-breadcrumb');
    expect(within(crumbs).getByRole('link', { name: 'Panoramica' })).toBeTruthy();
    expect(within(crumbs).getByText('Villa Test').getAttribute('aria-current')).toBe('page');
    expect((await screen.findByTestId('owner-property-occupied-nights')).textContent).toContain('3');
    expect(screen.getByTestId('owner-property-owner-stays').textContent).toContain('1');
    expect(screen.getByTestId('owner-property-total-bookings').textContent).toContain('4');
    const table = screen.getByTestId('owner-recent-bookings-table');
    expect(within(table).getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual(['Date', 'Canale', 'Stato']);
    expect(screen.getByTestId('owner-recent-bookings-privacy').textContent).toBe('Solo date, canale e stato: nessun dato degli ospiti.');
    expect(api.getCalendar).toHaveBeenCalledWith('p1', month.from, month.end);
  });

  it('leaves the month tiles out when the calendar cannot be read', async () => {
    api.getCalendar.mockRejectedValue(new Error('down'));
    renderAt('/immobili/p1', '/immobili/:propertyId', <OwnerProperties />, { ownerPortalLayout: true });
    expect(await screen.findByTestId('owner-recent-bookings-table')).toBeTruthy();
    expect(screen.queryByTestId('owner-property-occupied-nights')).toBeNull();
  });
});

describe('the calendar with ownerPortalLayout', () => {
  it('has no month grid with the flag off and the stay form inline', async () => {
    renderAt('/calendario/p1', '/calendario/:propertyId', <OwnerCalendar />, {});
    expect(await screen.findByRole('heading', { name: 'Chiedi un soggiorno' })).toBeTruthy();
    expect(screen.queryByTestId('owner-calendar-month')).toBeNull();
    expect(screen.queryByTestId('owner-stay-request-open')).toBeNull();
  });

  it('draws the month with a word for each night', async () => {
    renderAt('/calendario/p1', '/calendario/:propertyId', <OwnerCalendar />, { ownerPortalLayout: true });
    const grid = await screen.findByTestId('owner-calendar-month');
    const nights = await within(grid).findAllByTestId('owner-calendar-month-night');
    expect(nights).toHaveLength(Number(addDays(month.end, -1).slice(8, 10)));
    expect(nights[0].getAttribute('data-kind')).toBe('occupied');
    expect(nights[0].textContent).toContain('Occupato');
    expect(nights[3].getAttribute('data-kind')).toBe('ownerStay');
    fireEvent.click(within(grid).getByTestId('owner-calendar-month-next'));
    const next = calendarMonthOf(month.end);
    expect(api.getCalendar).toHaveBeenCalledWith('p1', next.from, next.end);
  });

  it('opens the stay request from the bottom on the phone', async () => {
    const restore = asPhone();
    try {
      renderAt('/calendario/p1', '/calendario/:propertyId', <OwnerCalendar />, { ownerPortalLayout: true });
      fireEvent.click(await screen.findByTestId('owner-stay-request-open'));
      expect(await screen.findByTestId('owner-stay-request-sheet')).toBeTruthy();
    } finally {
      restore();
    }
  });
});

describe('the statement page with ownerPortalLayout', () => {
  it('has a breadcrumb instead of the back link', async () => {
    renderAt('/distinte/st-chf', '/distinte/:statementId', <OwnerStatementDetail />, { ownerPortalLayout: true });
    const crumbs = await screen.findByTestId('owner-breadcrumb');
    expect(within(crumbs).getAllByRole('link')).toHaveLength(1);
  });

  it('puts the balance on top and folds the sections on the phone', async () => {
    const restore = asPhone();
    try {
      renderAt('/distinte/st-chf', '/distinte/:statementId', <OwnerStatementDetail />, { ownerPortalLayout: true });
      expect(await screen.findByTestId('owner-statement-balance-top')).toBeTruthy();
      expect(screen.getAllByTestId('owner-statement-section-fold').length).toBeGreaterThan(0);
    } finally {
      restore();
    }
  });
});
