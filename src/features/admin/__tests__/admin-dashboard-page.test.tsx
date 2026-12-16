import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminApi } from '@/api/admin.api';
import i18n from '@/i18n/config';
import { AdminDashboardPage } from '../admin-dashboard-page';

vi.mock('@/api/admin.api', () => ({ AdminApi: { getOverview: vi.fn() } }));

const overview = {
  totalUsers: 120, activeUsers: 104, totalWorkspaces: 71, activeWorkspaces: 65,
  activeSubscriptions: 50, trialingSubscriptions: 10, pastDueSubscriptions: 3, unpaidSubscriptions: 2,
  sdiQueued: 0, sdiReady: 0, sdiReview: 0, sdiRejected: 0, sdiDelivered: 0, totalInvoices: 198, taxReview: 6, sdiManualRequired: 5, sdiFailed: 2, sdiPending: 10,
  sdiSubmitted: 167, sdiManualIssued: 14, monthInvoices: 13, monthGrossEur: 483.41,
};

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <MemoryRouter initialEntries={['/app/admin']}>
      <QueryClientProvider client={client}><AdminDashboardPage /></QueryClientProvider>
    </MemoryRouter>,
  );
}

describe('AdminDashboardPage', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
    vi.mocked(AdminApi.getOverview).mockReset().mockResolvedValue(overview);
  });

  it('only shows platform figures and opens the corresponding filtered queues', async () => {
    setup();
    expect(await screen.findByText(/483,41/)).toBeVisible();
    expect(screen.getByRole('link', { name: /Invio non riuscito 2/ })).toHaveAttribute('href', '/app/admin/billing?chip=failed');
    expect(screen.getByRole('link', { name: /verificare per motivi fiscali 6/ })).toHaveAttribute('href', '/app/admin/billing?f_taxReview=true');
    expect(screen.getByRole('link', { name: /Pagamento in ritardo 3/ })).toHaveAttribute('href', '/app/admin/workspaces?f_subscriptionStatus=PastDue');
    expect(screen.getByText(i18n.t('admin.dashboard.overdue', { count: 5 }))).toBeVisible();
    expect(screen.queryByText(/prenotazioni|immobili|interventi|check-in/i)).not.toBeInTheDocument();
  });

  it('allows a retry and renders zero invoices without an invalid chart', async () => {
    vi.mocked(AdminApi.getOverview).mockRejectedValueOnce(new Error()).mockResolvedValueOnce({
      ...overview, sdiQueued: 0, sdiReady: 0, sdiReview: 0, sdiRejected: 0, sdiDelivered: 0, totalInvoices: 0, monthInvoices: 0, monthGrossEur: 0, taxReview: 0,
      sdiFailed: 0, sdiSubmitted: 0, sdiPending: 0, sdiManualRequired: 0, sdiManualIssued: 0,
    });
    setup();
    expect(await screen.findByRole('alert')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Riprova' }));
    expect(await screen.findByText(/0,00/)).toBeVisible();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
