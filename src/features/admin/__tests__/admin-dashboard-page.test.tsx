import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminBillingApi } from '@/api/admin-billing.api';
import { AdminApi } from '@/api/admin.api';
import { AdminConsoleApi } from '@/api/admin-console.api';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import i18n from '@/i18n/config';
import { stubViewportWidth } from '@/test/viewport';
import { AdminDashboardPage } from '../admin-dashboard-page';

vi.mock('@/api/admin-billing.api', async (original) => ({ ...(await original<object>()), AdminBillingApi: { counts: vi.fn() } }));
vi.mock('@/api/admin.api', () => ({ AdminApi: { getOverview: vi.fn() } }));
vi.mock('@/api/admin-console.api', () => ({ AdminConsoleApi: { getDashboard: vi.fn(), getNavCounts: vi.fn() } }));

const overview = {
  totalUsers: 120, activeUsers: 104, totalWorkspaces: 71, activeWorkspaces: 65,
  activeSubscriptions: 50, trialingSubscriptions: 10, pastDueSubscriptions: 3, unpaidSubscriptions: 2,
  sdiQueued: 0, sdiReady: 0, sdiReview: 0, sdiRejected: 0, sdiDelivered: 0, totalInvoices: 198, taxReview: 6, sdiManualRequired: 5, sdiFailed: 2, sdiPending: 10,
  sdiSubmitted: 167, sdiManualIssued: 14, monthInvoices: 13, monthGrossEur: 483.41,
};

function setup(staffConsole = false, platformFiscalAutomation = false) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <MemoryRouter initialEntries={['/app/admin']}>
      <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, staffConsole, platformFiscalAutomation }, isLoading: false }}>
        <QueryClientProvider client={client}><AdminDashboardPage /></QueryClientProvider>
      </FeatureFlagsContext.Provider>
    </MemoryRouter>,
  );
}

describe('AdminDashboardPage', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
    vi.mocked(AdminApi.getOverview).mockReset().mockResolvedValue(overview);
    vi.mocked(AdminBillingApi.counts).mockReset().mockRejectedValue(new Error('404'));
  });

  afterEach(() => vi.unstubAllGlobals());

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

  it('reads the new workspaces and the CasaZen invoicing only with the staff console', async () => {
    vi.mocked(AdminConsoleApi.getDashboard).mockReset().mockResolvedValue({
      newWorkspaces: [
        { orgId: 'o1', name: 'Agenzia Lago Test', contactEmail: 'admin@example.com', createdAt: '2026-12-18T09:00:00Z', properties: 2, activationState: 'channels_to_connect' },
        { orgId: 'o2', name: 'Casa Monti Test', createdAt: '2026-12-17T09:00:00Z', properties: 1, activationState: 'active' },
      ],
      platformInvoicing: { sandbox: true, channelReady: true, sendingEnabled: true, toCheck: 0, rejected: 2, lastSentAt: null },
    });
    setup(true, true);
    const workspaces = await screen.findByTestId('staff-new-workspaces');
    expect(workspaces).toHaveTextContent('Agenzia Lago Test');
    expect(workspaces).toHaveTextContent('Canali da collegare');
    expect(workspaces).toHaveTextContent('admin@example.com');
    expect(workspaces).toHaveTextContent('18/12');
    expect(screen.getByRole('link', { name: /Tutti i workspace/ })).toHaveAttribute('href', '/app/admin/workspaces');
    const invoicing = screen.getByTestId('staff-platform-invoicing');
    expect(invoicing).toHaveTextContent('Ambiente di prova');
    expect(invoicing).toHaveTextContent('Nessun invio');
    expect(screen.getByRole('link', { name: '2' })).toHaveAttribute('href', '/app/admin/billing?chip=rejected');
    expect(screen.getByRole('link', { name: /Configura/ })).toHaveAttribute('href', '/app/admin/settings/invoicing');
  });

  it('shows a supplier with its own state, never with properties to add', async () => {
    vi.mocked(AdminConsoleApi.getDashboard).mockReset().mockResolvedValue({
      newWorkspaces: [
        { orgId: 'o1', name: 'Lavanderia Test', contactEmail: 'lavanderia@example.com', createdAt: '2026-12-18T09:00:00Z', orgType: 'Supplier', properties: 0, activationState: 'supplier_to_activate' },
        { orgId: 'o2', name: 'Escursioni Test', contactEmail: 'escursioni@example.com', createdAt: '2026-12-17T09:00:00Z', orgType: 'Supplier', properties: 0, activationState: 'supplier_suspended' },
      ],
    });
    setup(true, true);
    const rows = await screen.findAllByTestId('staff-new-workspace');
    expect(rows[0]).toHaveTextContent('Fornitore');
    expect(rows[0]).toHaveTextContent('Da attivare');
    expect(rows[1]).toHaveTextContent('Sospeso');
    expect(screen.queryByText('Nessun immobile')).not.toBeInTheDocument();
  });

  it('keeps the overview whole without the staff console or when the extra read fails', async () => {
    vi.mocked(AdminConsoleApi.getDashboard).mockReset().mockRejectedValue(new Error('404'));
    setup(true);
    expect(await screen.findByText(/483,41/)).toBeVisible();
    expect(screen.queryByTestId('staff-new-workspaces')).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('puts the figures first, then the queues from the most urgent, with the other statuses open', async () => {
    vi.mocked(AdminApi.getOverview).mockResolvedValue({ ...overview, sdiRejected: 1, sdiReview: 4 });
    setup();
    await screen.findByText(/483,41/);
    const links = screen.getAllByRole('link').map(link => link.getAttribute('href'));
    expect(links.slice(0, 11)).toEqual([
      '/app/admin/users', '/app/admin/workspaces', '/app/admin/workspaces?f_subscriptionStatus=Active', '/app/admin/billing',
      '/app/admin/billing?chip=failed', '/app/admin/billing?chip=rejected',
      '/app/admin/workspaces?f_subscriptionStatus=Unpaid', '/app/admin/workspaces?f_subscriptionStatus=PastDue',
      '/app/admin/billing?f_taxReview=true', '/app/admin/billing?chip=manual_required', '/app/admin/billing?chip=review',
    ]);
    expect(screen.getByText('dal più urgente')).toBeVisible();
    expect(screen.getByRole('link', { name: /In attesa 10/ })).toBeVisible();
    expect(screen.getByRole('link', { name: /In prova 10/ })).toBeVisible();
  });

  it('counts the invoices by the state the register shows, so a number and its list agree', async () => {
    vi.mocked(AdminBillingApi.counts).mockResolvedValue({ all: 9, states: { delivered: 3, simulated: 4, uncertain: 1, draft: 1 } });
    vi.mocked(AdminApi.getOverview).mockResolvedValue({ ...overview, sdiDelivered: 7, sdiReview: 1 });
    setup(true);
    expect(await screen.findByRole('link', { name: /Esito incerto/ })).toHaveAttribute('href', '/app/admin/billing?chip=uncertain');
    expect(screen.getByRole('link', { name: /Simulazione riuscita\s*4/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Emessa\s*3/ })).toBeInTheDocument();
  });

  it('names the page each queue opens on a phone', async () => {
    stubViewportWidth(390);
    setup();
    expect(await screen.findByRole('link', { name: 'Invio non riuscito · 2 · Fatturazione e SDI' })).toHaveAttribute('href', '/app/admin/billing?chip=failed');
    expect(screen.getByRole('link', { name: 'Insoluti · 2 · Workspace' })).toHaveAttribute('href', '/app/admin/workspaces?f_subscriptionStatus=Unpaid');
    expect(screen.getByRole('link', { name: /Lordo del mese · 13 fatture/ })).toBeVisible();
    expect(screen.getByRole('heading', { level: 1, name: 'Panoramica CasaZen' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Aggiorna' })).toBeVisible();
  });
});
