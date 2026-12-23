import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { createElement, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import i18n from '@/i18n/config';
import { AdminApi } from '@/api/admin.api';
import type { CinComplianceItem } from '@/types/admin.types';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { AdminCinPage } from '../admin-cin-page';

vi.mock('@/api/admin.api', () => ({
  AdminApi: { getCinCompliance: vi.fn() },
}));
vi.mock('@/components/layout/page-header', () => ({
  PageHeader: ({ title, action }: { title: string; action?: ReactNode }) =>
    createElement('div', null, createElement('h1', null, title), action),
}));

const validItem: CinComplianceItem = {
  propertyId: 'p-1',
  propertyName: 'Casa Verdi',
  ownerId: 'auth0|owner-1',
  ownerEmail: 'owner1@example.com',
  ownerName: 'Marco Test',
  orgName: 'Agenzia Lago Test',
  cinCode: 'IT058091C27G5FFZDZ',
  cinStatus: 'valid',
  city: 'Roma',
};

const missingItem: CinComplianceItem = {
  propertyId: 'p-2',
  propertyName: 'Casa Rossi',
  ownerId: 'auth0|owner-2',
  ownerEmail: 'owner2@example.com',
  cinCode: null,
  cinStatus: 'missing',
  city: 'Milano',
};

// The same rows are also cards, for a phone.
const table = async () => within(await screen.findByRole('table'));

function renderPage(url = "/app/admin/cin") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(createElement(QueryClientProvider, { client }, createElement(MemoryRouter, { initialEntries: [url] }, createElement(AdminCinPage))));
}

// A1-16: the admin CIN audit page was unreachable and untested; these tests cover its table, filter and error state.
describe('AdminCinPage', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await i18n.changeLanguage('it');
    vi.mocked(AdminApi.getCinCompliance).mockResolvedValue({
      items: [validItem, missingItem],
      totalCount: 2,
      page: 1,
      pageSize: 20,
    });
  });

  it('names the workspace and the owner of each home', async () => {
    renderPage();
    const rows = await table();
    expect(await rows.findByText('Agenzia Lago Test')).toBeInTheDocument();
    expect(rows.getByText('Marco Test')).toBeInTheDocument();
  });

  it('render_Items_ShowsTableRowsWithOwnerAndCin', async () => {
    renderPage();

    const rows = await table();
    expect(rows.getByText('Casa Verdi')).toBeInTheDocument();
    expect(rows.getByText('Casa Rossi')).toBeInTheDocument();
    expect(rows.getByText('owner1@example.com')).toBeInTheDocument();
    expect(rows.getByText('IT058091C27G5FFZDZ')).toBeInTheDocument();
    expect(AdminApi.getCinCompliance).toHaveBeenCalledWith({ page: 1, pageSize: 20 });
  });

  it('render_Items_ShowsEachCinStateWithAnIconAndItsWords', async () => {
    renderPage();

    const valid = (await table()).getByText('Casa Verdi').closest('tr');
    const badge = valid?.querySelector('[data-status-kind="cin"]');
    expect(badge).toHaveAttribute('data-status', 'valid');
    expect(badge).toHaveTextContent(i18n.t('status.cin.valid.label'));
    expect(badge?.querySelector('svg')).not.toBeNull();
    expect((await table()).getByText('Casa Rossi').closest('tr')?.querySelector('[data-status-kind="cin"]')).toHaveTextContent(i18n.t('status.cin.missing.label'));
  });

  it('opens the counter filter directly on the requested page', async () => {
    renderPage('/app/admin/cin?cinStatus=missing&page=2');
    await table();
    expect(screen.getByRole('button', { name: 'Mancante' })).toHaveAttribute('aria-pressed', 'true');
    expect(AdminApi.getCinCompliance).toHaveBeenCalledWith({ page: 2, pageSize: 20, cinStatus: 'missing' });
  });

  it('changeFilter_Missing_RequestsServerSideFilteredFirstPage', async () => {
    renderPage();
    await table();

    vi.mocked(AdminApi.getCinCompliance).mockResolvedValue({
      items: [missingItem],
      totalCount: 1,
      page: 1,
      pageSize: 20,
    });
    fireEvent.click(screen.getByRole('button', { name: 'Mancante' }));

    await waitFor(() =>
      expect(AdminApi.getCinCompliance).toHaveBeenLastCalledWith({ page: 1, pageSize: 20, cinStatus: 'missing' }),
    );
    await waitFor(() => expect(screen.queryByText('Casa Verdi')).not.toBeInTheDocument());
    expect((await table()).getByText('Casa Rossi')).toBeInTheDocument();
  });

  it('staffConsole_StatusPills_ShowTheCountOfEachStatus', async () => {
    vi.mocked(AdminApi.getCinCompliance).mockImplementation(async (params) => ({
      items: [validItem, missingItem],
      totalCount: params?.pageSize === 1 ? ({ valid: 1180, missing: 48, invalid: 12 } as Record<string, number>)[params.cinStatus ?? ''] ?? 1240 : 2,
      page: 1,
      pageSize: params?.pageSize ?? 20,
    }));
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(createElement(FeatureFlagsContext.Provider, { value: { flags: { ...DEFAULT_FEATURE_FLAGS, staffConsole: true }, isLoading: false } },
      createElement(QueryClientProvider, { client }, createElement(MemoryRouter, { initialEntries: ['/app/admin/cin'] }, createElement(AdminCinPage)))));

    const pills = await screen.findByTestId('list-chips');
    await waitFor(() => expect(pills).toHaveTextContent('1240'));
    expect(screen.getByRole('button', { name: /Mancante\s*48/ })).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(screen.getByRole('button', { name: /Mancante/ }));
    await waitFor(() => expect(AdminApi.getCinCompliance).toHaveBeenLastCalledWith({ page: 1, pageSize: 20, cinStatus: 'missing' }));
  });

  it('render_LoadError_ShowsErrorWithRetryNotEmptyTable', async () => {
    vi.mocked(AdminApi.getCinCompliance).mockRejectedValue(new Error('500'));

    renderPage();

    expect(await screen.findByText(i18n.t('admin.cin.loadError'))).toBeInTheDocument();
    expect(screen.queryByText(i18n.t('admin.cin.table.empty'))).not.toBeInTheDocument();

    vi.mocked(AdminApi.getCinCompliance).mockResolvedValue({
      items: [validItem],
      totalCount: 1,
      page: 1,
      pageSize: 20,
    });
    fireEvent.click(screen.getByRole('button', { name: 'Riprova' }));

    expect((await table()).getByText('Casa Verdi')).toBeInTheDocument();
  });
});
