import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AxiosError, AxiosHeaders } from 'axios';
import i18n from '@/i18n/config';
import { DEFAULT_FEATURE_FLAGS, type FeatureFlags } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { OwnerMonthlyStatementPage } from '@/features/owner-portal/owner-monthly-statement-page';
import { OwnerStatements } from '@/pages/owner-portal/OwnerStatements';
import { statementFixture } from '@/features/owner-accounting/monthly-statement/__tests__/monthly-statement-fixtures';

const monthly = vi.hoisted(() => ({ getPortalStatements: vi.fn(), getStatement: vi.fn(), getPayoutSchedule: vi.fn(), getPropertyBalances: vi.fn() }));
vi.mock('@/api/owner-monthly-statement.api', () => ({ ownerMonthlyStatementApi: monthly }));
vi.mock('@/api/ownerPortal.api', () => ({
  ownerPortalApi: new Proxy({}, { get: (target: Record<string, unknown>, key: string) => (target[key] ??= vi.fn().mockResolvedValue([])) }),
}));

const ON = { agencyTier: true, ownerMonthlyStatement: true };

function problem(status: number, code: string) {
  const config = { headers: new AxiosHeaders() };
  return new AxiosError('failed', 'ERR_BAD_REQUEST', config, null, { status, statusText: '', headers: {}, config, data: { status, code } });
}

function renderPortal(path: string, flags: Partial<FeatureFlags>) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, ...flags }, isLoading: false }}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/portale-proprietari/contabilita" element={<OwnerStatements />} />
            <Route path="/portale-proprietari/contabilita/estratto" element={<OwnerMonthlyStatementPage />} />
          </Routes>
        </MemoryRouter>
      </FeatureFlagsContext.Provider>
    </QueryClientProvider>,
  );
}

beforeEach(async () => {
  vi.clearAllMocks();
  await i18n.changeLanguage('it');
});
afterEach(cleanup);

describe('the monthly statement in the owner portal', () => {
  it('flag off: Distinte e rendiconti has no link and the address goes back to it without reading anything', async () => {
    renderPortal('/portale-proprietari/contabilita/estratto?mese=2026-11', { agencyTier: true });
    expect(await screen.findByTestId('owner-statements-empty')).toBeInTheDocument();
    expect(screen.queryByTestId('owner-monthly-statement-link')).toBeNull();
    expect(monthly.getPortalStatements).not.toHaveBeenCalled();
  });

  it('flag on: Distinte e rendiconti links to the statement of the month', async () => {
    renderPortal('/portale-proprietari/contabilita', ON);
    expect(await screen.findByTestId('owner-monthly-statement-link')).toHaveAttribute('href', '/portale-proprietari/contabilita/estratto');
  });

  it('shows the statement of the month with its saldo', async () => {
    monthly.getPortalStatements.mockResolvedValue({ year: 2026, month: 11, statements: [{ agencyId: 'a1', agencyName: 'Agenzia Demo Test', statement: statementFixture() }] });
    renderPortal('/portale-proprietari/contabilita/estratto?mese=2026-11', ON);
    const view = await screen.findByTestId('owner-monthly-statement');
    expect(monthly.getPortalStatements).toHaveBeenCalledWith('2026-11');
    expect(view).toHaveAttribute('data-audience', 'owner');
    expect(within(view).getByTestId('statement-summary')).not.toHaveTextContent('Paola Neri');
    expect(within(view).getByTestId('statement-saldo-EUR')).toHaveTextContent('677,00');
    expect(within(view).queryByTestId('statement-no-transfers-CHF')).toBeNull();
    expect(screen.getByTestId('owner-monthly-agency')).toHaveTextContent('Agenzia Demo Test');
  });

  it('under a partial grant shows no saldo, no transfers and no withholding, never a zero', async () => {
    const partial = statementFixture({ ownerLines: [], transfers: [], saldo: [], totals: statementFixture().totals.map((total) => ({ ...total, withholding: 0, adjustments: 0 })) });
    monthly.getPortalStatements.mockResolvedValue({ year: 2026, month: 11, statements: [{ agencyId: 'a1', agencyName: 'Agenzia Demo Test', statement: partial }] });
    renderPortal('/portale-proprietari/contabilita/estratto?mese=2026-11', ON);
    const view = await screen.findByTestId('owner-monthly-statement');
    for (const currency of ['EUR', 'CHF']) {
      expect(within(view).queryByTestId(`statement-after-net-${currency}`)).toBeNull();
      expect(within(view).queryByTestId(`statement-saldo-${currency}`)).toBeNull();
      expect(within(view).queryByTestId(`statement-withholding-${currency}`)).toBeNull();
      expect(within(view).queryByTestId(`statement-no-transfers-${currency}`)).toBeNull();
    }
    expect(within(view).queryAllByTestId('statement-transfer')).toHaveLength(0);
    expect(within(view).queryByTestId('statement-owner-lines')).toBeNull();
    expect(within(view).getByTestId('statement-net-total-EUR')).toBeInTheDocument();
  });

  it('shows a 422 owner_period_invalid inline', async () => {
    monthly.getPortalStatements.mockRejectedValue(problem(422, 'owner_period_invalid'));
    renderPortal('/portale-proprietari/contabilita/estratto?mese=2026-11', ON);
    expect(await screen.findByTestId('owner-monthly-period-invalid')).toHaveTextContent('Il mese non è valido.');
  });

  it('says when there is no statement for the month', async () => {
    monthly.getPortalStatements.mockResolvedValue({ year: 2026, month: 11, statements: [] });
    renderPortal('/portale-proprietari/contabilita/estratto?mese=2026-11', ON);
    expect(await screen.findByTestId('owner-monthly-empty')).toHaveTextContent('novembre 2026');
  });
});
