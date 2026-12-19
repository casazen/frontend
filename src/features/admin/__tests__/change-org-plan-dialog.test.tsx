import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { AxiosError, AxiosHeaders } from 'axios';
import { toast } from 'sonner';
import i18n from '@/i18n/config';
import { ApiClient } from '@/api/client';
import { AdminWorkspacesPage } from '../admin-workspaces-page';
import { AdminApi } from '@/api/admin.api';
import type { AdminWorkspace } from '@/types/admin.types';
import { ChangeOrgPlanDialog } from '../components/change-org-plan-dialog';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/api/admin.api', () => ({ AdminApi: { updateOrgPlan: vi.fn() } }));

const workspace: AdminWorkspace = {
  id: 'org-1', name: 'Casa Test', slug: 'casa-test', orgType: 'Host', isActive: true,
  contactEmail: 'owner@example.com', createdAt: '2026-01-01T00:00:00Z', activeMembers: 2,
  planTier: 'Pro', paidTier: 'Starter', effectiveTier: 'Scale', managedByStripe: false,
  availablePlanTiers: ['Starter'], subscriptionStatus: 'Canceled', currentPeriodEnd: null,
  billingCountry: 'IT', invoiceCount: 1,
};

function renderDialog(overrides: Partial<AdminWorkspace> = {}) {
  const onClose = vi.fn();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  client.setQueryData(['admin', 'overview'], {});
  client.setQueryData(['admin', 'workspaces', { page: 1 }], {});
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <ChangeOrgPlanDialog workspace={{ ...workspace, ...overrides }} onClose={onClose} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { onClose, client };
}

function submitChange() {
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Starter' } });
  fireEvent.click(screen.getByRole('button', { name: i18n.t('admin.workspaces.save') }));
}

describe('ChangeOrgPlanDialog', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await i18n.changeLanguage('it');
  });

  it('distinguishes stored, paid and effective tiers and offers only changes allowed by the server', () => {
    renderDialog();
    for (const tier of ['Pro', 'Host Base', 'Scale']) {
      expect(screen.getByText(tier, { selector: 'dd' })).toBeVisible();
    }
    expect(screen.getByText(i18n.t('admin.workspaces.openAccess'))).toBeVisible();
    expect(screen.getByRole('link', { name: i18n.t('admin.workspaces.users') })).toHaveAttribute('href', '/app/admin/users?orgId=org-1');
    expect(screen.queryByRole('option', { name: 'Scale' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: i18n.t('admin.workspaces.save') })).toBeDisabled();
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Starter' } });
    expect(AdminApi.updateOrgPlan).not.toHaveBeenCalled();
  });

  it('does not present a manual change for an active Stripe subscription', () => {
    renderDialog({ managedByStripe: true, subscriptionStatus: 'Active' });
    expect(screen.getByText(i18n.t('admin.workspaces.managed'))).toBeVisible();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  });

  it('shows an actionable conflict and keeps the dialog open when Stripe takes control', async () => {
    const config = { headers: new AxiosHeaders() };
    vi.mocked(AdminApi.updateOrgPlan).mockRejectedValue(new AxiosError('Request failed', 'ERR_BAD_REQUEST', config, null, {
      status: 409, statusText: '', headers: {}, config, data: { status: 409, code: 'managed_by_stripe' },
    }));
    const { onClose } = renderDialog();
    submitChange();
    expect(await screen.findByRole('alert')).toHaveTextContent(i18n.t('apiErrors.codes.managedByStripe'));
    expect(toast.error).toHaveBeenCalledWith(i18n.t('apiErrors.codes.managedByStripe'));
    expect(AdminApi.updateOrgPlan).toHaveBeenCalledWith('org-1', 'Starter');
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: i18n.t('admin.workspaces.save') })).toBeEnabled();
  });

  it('closes on success and refreshes both the directory and overview', async () => {
    vi.mocked(AdminApi.updateOrgPlan).mockResolvedValue({
      orgId: 'org-1', planTier: 'Starter', limits: { maxProperties: 3 }, usage: { properties: 0 }, canAddProperty: true,
    });
    const { onClose, client } = renderDialog();
    submitChange();
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(client.getQueryState(['admin', 'workspaces', { page: 1 }])?.isInvalidated).toBe(true);
    expect(client.getQueryState(['admin', 'overview'])?.isInvalidated).toBe(true);
    expect(toast.success).toHaveBeenCalledWith(i18n.t('toast.orgPlanUpdated'));
  });
});

describe('AdminWorkspacesPage', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await i18n.changeLanguage('it');
  });

  it('flags an active agency without access separately from an unsubscribed supplier', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const get = vi.spyOn(ApiClient, 'get').mockResolvedValue({
      items: [
        { ...workspace, isAgency: true, activeMembers: 0, subscriptionStatus: 'Active' },
        { ...workspace, id: 'org-2', orgType: 'Supplier', activeMembers: 0, subscriptionStatus: 'None' },
      ], totalCount: 2, page: 1, pageSize: 20,
    });
    render(<QueryClientProvider client={client}><MemoryRouter><AdminWorkspacesPage /></MemoryRouter></QueryClientProvider>);
    const table = within(await screen.findByRole('table'));
    expect(table.getByText(/Agency ·/)).toBeVisible();
    expect(table.getByText(/Fornitore ·/)).toBeVisible();
    expect(table.getByText(i18n.t('admin.workspaces.noMembers'))).toBeVisible();
    get.mockRestore();
  });

  it('sends the directory filters to the server and links each row to that workspace’s invoices', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const get = vi.spyOn(ApiClient, 'get').mockResolvedValue({
      items: [workspace], totalCount: 45, page: 2, pageSize: 20,
    });

    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/app/admin/workspaces?q=org-1&f_planTier=Pro&f_subscriptionStatus=Canceled&page=2']}>
          <AdminWorkspacesPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    const table = within(await screen.findByRole('table'));
    expect(get).toHaveBeenCalledWith('/admin/workspaces', {
      search: 'org-1', planTier: 'Pro', subscriptionStatus: 'Canceled', page: 2, pageSize: 20,
    }, expect.anything());
    expect(table.getByRole('link', { name: /1 fattura/ })).toHaveAttribute('href', '/app/admin/billing?orgId=org-1');
    fireEvent.click(table.getByRole('button', { name: i18n.t('admin.workspaces.manage') }));
    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.getByText('owner@example.com')).toBeInTheDocument();
    fireEvent.click(dialog.getAllByRole('button', { name: i18n.t('admin.workspaces.close') })[0]);

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Rossi' } });
    fireEvent.submit(screen.getByRole('search'));
    await waitFor(() => expect(get).toHaveBeenCalledWith('/admin/workspaces', expect.objectContaining({
      search: 'Rossi', page: 1, subscriptionStatus: 'Canceled', planTier: 'Pro',
    }), expect.anything()));
    get.mockRestore();
  });

  it('asPanel_GroupsWorkspaceDataAndPlanInASidePanel', () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <ChangeOrgPlanDialog workspace={workspace} onClose={vi.fn()} asPanel />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    const panel = screen.getByTestId('admin-workspace-panel');
    expect(within(panel).getByText(i18n.t('admin.workspaces.panel.data'))).toBeVisible();
    expect(within(panel).getByText(i18n.t('admin.workspaces.panel.plan'))).toBeVisible();
    expect(within(panel).getByText('Scale', { selector: 'dd' })).toBeVisible();
    expect(within(panel).getByRole('button', { name: i18n.t('admin.workspaces.save') })).toBeDisabled();
  });
});
