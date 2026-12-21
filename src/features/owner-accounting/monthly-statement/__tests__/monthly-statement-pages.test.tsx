import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createElement, type ReactElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { AxiosError, AxiosHeaders } from 'axios';
import i18n from '@/i18n/config';
import { DEFAULT_FEATURE_FLAGS, type FeatureFlags } from '@/config/feature-flags';
import { getNavChildren } from '@/config/route-manifest';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { OwnerStatementPage } from '../owner-statement-page';
import { PayoutSchedulePage } from '../payout-schedule-page';
import { PropertyBalancesPage } from '../property-balances-page';
import { BALANCES, OWNER_ID, scheduleFixture, statementFixture, VUL_ID } from './monthly-statement-fixtures';

const api = vi.hoisted(() => ({ getStatement: vi.fn(), getPortalStatements: vi.fn(), getPayoutSchedule: vi.fn(), getPropertyBalances: vi.fn() }));
const accounting = vi.hoisted(() => ({ listOwners: vi.fn() }));
vi.mock('@/api/owner-monthly-statement.api', () => ({ ownerMonthlyStatementApi: api }));
vi.mock('@/api/owner-accounting.api', () => ({ ownerAccountingApi: accounting }));
vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: () => ({ contexts: [{ contextKey: 'account', roleKey: 'org_owner' }], hasPermission: () => true }) }));
vi.mock('@/hooks/use-agency-plan', () => ({ useAgencyPlan: () => ({ isAgency: true, isLoading: false, failed: false, retry: vi.fn() }) }));
vi.mock('@/components/layout/page-header', () => ({
  PageHeader: ({ title, action }: { title: string; action?: ReactElement }) => createElement('div', null, createElement('h1', null, title), action ?? null),
}));

function problem(status: number, code: string) {
  const config = { headers: new AxiosHeaders() };
  return new AxiosError('failed', 'ERR_BAD_REQUEST', config, null, { status, statusText: '', headers: {}, config, data: { status, code } });
}

function renderAt(element: ReactElement, path: string, flags: Partial<FeatureFlags> = { agencyTier: true, ownerMonthlyStatement: true }) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, ...flags }, isLoading: false }}>
        <MemoryRouter initialEntries={[path]}>{element}</MemoryRouter>
      </FeatureFlagsContext.Provider>
    </QueryClientProvider>,
  );
}

beforeEach(async () => {
  vi.clearAllMocks();
  await i18n.changeLanguage('it');
  accounting.listOwners.mockResolvedValue([{ id: OWNER_ID, firstName: 'Paola', lastName: 'Neri' }]);
});
afterEach(cleanup);

describe('the flag ownerMonthlyStatement', () => {
  const allowAll = () => true;
  it('is off by default and the month-end close keeps the tabs of today', () => {
    expect(DEFAULT_FEATURE_FLAGS.ownerMonthlyStatement).toBe(false);
    const tabs = getNavChildren('/app/account/owner-close', allowAll, { agencyTier: true }).map((entry) => entry.path);
    expect(tabs).not.toContain('/app/account/owner-close/statement');
    expect(tabs).not.toContain('/app/account/owner-close/payouts');
    expect(tabs).not.toContain('/app/account/owner-close/balances');
  });

  it('adds the three tabs only with the agency plan flag too', () => {
    const on = getNavChildren('/app/account/owner-close', allowAll, { agencyTier: true, ownerMonthlyStatement: true }).map((entry) => entry.path);
    expect(on).toEqual(expect.arrayContaining(['/app/account/owner-close/statement', '/app/account/owner-close/payouts', '/app/account/owner-close/balances']));
    expect(getNavChildren('/app/account/owner-close', allowAll, { ownerMonthlyStatement: true }).map((entry) => entry.path)).toEqual([]);
  });
});

describe('Estratto del proprietario', () => {
  it('asks for an owner before reading anything', async () => {
    renderAt(<OwnerStatementPage />, '/app/account/owner-close/statement?period=2026-11');
    expect(await screen.findByTestId('owner-statement-choose')).toBeInTheDocument();
    expect(api.getStatement).not.toHaveBeenCalled();
  });

  it('renders one section per property, the net per currency and the saldo apart', async () => {
    api.getStatement.mockResolvedValue(statementFixture());
    renderAt(<OwnerStatementPage />, `/app/account/owner-close/statement?period=2026-11&owner=${OWNER_ID}`);
    const view = await screen.findByTestId('owner-monthly-statement');
    expect(api.getStatement).toHaveBeenCalledWith(OWNER_ID, '2026-11');
    expect(within(view).getByTestId('statement-summary')).toHaveTextContent('Paola Neri');
    expect(within(view).getByTestId('statement-status')).toHaveTextContent('Stima');
    const vul = within(view).getByTestId(`statement-property-${VUL_ID}`);
    expect(vul).toHaveTextContent('TEST-BK-0412');
    expect(vul).toHaveTextContent('Booking.com');
    expect(within(vul).getByTestId('statement-line-art15')).toHaveTextContent('art. 15');
    expect(within(vul).getByTestId('statement-property-net-EUR')).toHaveTextContent(/1\.?046,00/);
    expect(within(view).getByTestId('statement-net-total-EUR')).toHaveTextContent(/1\.?034,00/);
    expect(within(view).getByTestId('statement-net-total-CHF')).toHaveTextContent('409,20');
    expect(within(view).getByTestId('statement-saldo-EUR')).toHaveTextContent('677,00');
    expect(within(view).getByTestId('statement-withholding-EUR')).toHaveTextContent('357,00');
    expect(within(view).getByTestId('statement-no-transfers-CHF')).toBeInTheDocument();
    expect(within(view).queryByTestId('statement-saldo-CHF')).toBeNull();
    expect(within(view).getByTestId('statement-own-stays')).toHaveTextContent('VUL');
    expect(within(view).getByTestId('statement-owner-lines')).toHaveTextContent('Spedizione chiavi');
  });

  it('draws the stays as cards on the phone and as a table from 640 px', async () => {
    api.getStatement.mockResolvedValue(statementFixture());
    renderAt(<OwnerStatementPage />, `/app/account/owner-close/statement?period=2026-11&owner=${OWNER_ID}`);
    const vul = await screen.findByTestId(`statement-property-${VUL_ID}`);
    expect(within(vul).getByTestId('statement-bookings-cards')).toHaveClass('sm:hidden');
    expect(within(vul).getByTestId('statement-bookings-table').parentElement).toHaveClass('hidden', 'sm:block');
  });

  it('shows a 422 owner_period_invalid inline', async () => {
    api.getStatement.mockRejectedValue(problem(422, 'owner_period_invalid'));
    renderAt(<OwnerStatementPage />, `/app/account/owner-close/statement?period=2026-11&owner=${OWNER_ID}`);
    expect(await screen.findByTestId('owner-statement-period-invalid')).toHaveTextContent('Il mese non è valido.');
  });

  it('moves to the previous month', async () => {
    api.getStatement.mockResolvedValue(statementFixture());
    renderAt(<OwnerStatementPage />, `/app/account/owner-close/statement?period=2026-11&owner=${OWNER_ID}`);
    await screen.findByTestId('owner-monthly-statement');
    fireEvent.click(screen.getByTestId('monthly-period-previous'));
    await waitFor(() => expect(api.getStatement).toHaveBeenCalledWith(OWNER_ID, '2026-10'));
  });
});

describe('Calendario dei bonifici', () => {
  it('reads the month and draws one table per currency with the cards and the past ones apart', async () => {
    api.getPayoutSchedule.mockResolvedValue(scheduleFixture());
    renderAt(<PayoutSchedulePage />, '/app/account/owner-close/payouts?period=2027-01');
    expect(await screen.findByTestId('payouts-upcoming-EUR')).toBeInTheDocument();
    expect(api.getPayoutSchedule).toHaveBeenCalledWith({ from: '2027-01-01', to: '2027-01-31' });
    expect(screen.getByTestId('payouts-upcoming-CHF')).toBeInTheDocument();
    expect(screen.getByTestId('payouts-upcoming-EUR-total')).toHaveTextContent(/4\.?426,30/);
    expect(screen.getByTestId('payouts-past-EUR')).toHaveTextContent('Pagato');
    expect(screen.getByTestId('payout-card-EUR')).toBeInTheDocument();
    expect(screen.getByTestId('payout-next')).toHaveTextContent('Paola Neri');
    expect(screen.getByTestId('payouts-upcoming-EUR-list')).toHaveClass('sm:hidden');
  });

  it('filters by state on the page and clears the filter', async () => {
    api.getPayoutSchedule.mockResolvedValue(scheduleFixture());
    renderAt(<PayoutSchedulePage />, '/app/account/owner-close/payouts?period=2027-01&state=Scheduled');
    const table = await screen.findByTestId('payouts-upcoming-EUR-table');
    expect(within(table).getByTestId('payout-row-p-lag')).toBeInTheDocument();
    expect(within(table).queryByTestId('payout-row-p-vul')).toBeNull();
    expect(screen.queryByTestId('payouts-upcoming-CHF')).toBeNull();
    fireEvent.click(screen.getByTestId('payout-schedule-clear'));
    expect(await screen.findByTestId('payouts-upcoming-CHF')).toBeInTheDocument();
  });

  it('says when the month has no transfer', async () => {
    api.getPayoutSchedule.mockResolvedValue(scheduleFixture({ rows: [], totals: [] }));
    renderAt(<PayoutSchedulePage />, '/app/account/owner-close/payouts?period=2027-02');
    expect(await screen.findByTestId('payout-schedule-empty')).toHaveTextContent('febbraio 2027');
  });

  it('shows a 422 owner_payout_schedule_invalid inline', async () => {
    api.getPayoutSchedule.mockRejectedValue(problem(422, 'owner_payout_schedule_invalid'));
    renderAt(<PayoutSchedulePage />, '/app/account/owner-close/payouts?period=2027-01');
    expect(await screen.findByTestId('payout-schedule-invalid')).toHaveTextContent('Il periodo dei bonifici non è valido');
  });
});

describe('Saldo per immobile', () => {
  it('draws one table per currency, marks a debit and labels the row without a property', async () => {
    api.getPropertyBalances.mockResolvedValue(BALANCES);
    renderAt(<PropertyBalancesPage />, '/app/account/owner-close/balances');
    const eur = await screen.findByTestId('balances-EUR-table');
    expect(api.getPropertyBalances).toHaveBeenCalledWith(undefined);
    const ownerLevel = within(eur).getByTestId(`balance-row-${OWNER_ID}-owner`);
    expect(ownerLevel).toHaveTextContent('Senza immobile · bonifici e ritenuta');
    expect(within(ownerLevel).getByTestId('balance-debit')).toHaveTextContent('A debito');
    expect(screen.getByTestId('balances-EUR-total')).toHaveTextContent('450,50');
    expect(screen.getByTestId('balances-CHF-total')).toHaveTextContent(/3\.?410,00/);
    expect(screen.getByTestId('balance-card-due-EUR')).toHaveTextContent(/1\.?098,50/);
    expect(screen.getByTestId('balance-card-debit-EUR')).toHaveTextContent('648,00');
    expect(screen.queryByTestId('balance-card-debit-CHF')).toBeNull();
    expect(screen.getByTestId('balances-EUR-list')).toHaveClass('sm:hidden');
  });

  it('reads the balances of one owner when the filter names one', async () => {
    api.getPropertyBalances.mockResolvedValue([]);
    renderAt(<PropertyBalancesPage />, `/app/account/owner-close/balances?owner=${OWNER_ID}`);
    expect(await screen.findByTestId('balances-empty')).toHaveTextContent('Nessun saldo aperto per questo proprietario');
    expect(api.getPropertyBalances).toHaveBeenCalledWith(OWNER_ID);
  });
});
