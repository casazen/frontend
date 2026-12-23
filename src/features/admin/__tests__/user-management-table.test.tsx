import { MemoryRouter } from 'react-router-dom';
import { AxiosError } from 'axios';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { toast } from 'sonner';
import i18n from '@/i18n/config';
import { UsersApi } from '@/api/users.api';
import type { UserActivationResponse, UserSummary } from '@/types';
import { UserManagementTable } from '../components/user-management-table';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));
vi.mock('@/api/users.api', () => ({
  UsersApi: {
    getUsers: vi.fn(),
    deactivateUser: vi.fn(),
    reactivateUser: vi.fn(),
    deleteRegisteredUser: vi.fn(),
    getRoles: vi.fn(),
    updateRoles: vi.fn(),
  },
}));

const active: UserSummary = {
  id: 'auth0|active',
  email: 'attivo@example.com',
  firstName: 'Anna',
  lastName: 'Attiva',
  role: 'PropertyOwner',
  isActive: true,
  createdAt: '2026-09-01T00:00:00Z',
};

const inactive: UserSummary = { ...active, id: 'auth0|inactive', email: 'inattivo@example.com', isActive: false };

function outcome(overrides: Partial<UserActivationResponse> = {}): UserActivationResponse {
  return {
    id: 'auth0|active',
    isActive: false,
    changed: true,
    auth0Synced: true,
    auth0SyncError: null,
    message: 'server message',
    rolesRestored: [],
    ...overrides,
  };
}

async function renderTable(users: UserSummary[], viewerId?: string, search = '', canManage = true) {
  vi.mocked(UsersApi.getUsers).mockResolvedValue({ items: users, totalCount: users.length, page: 1, pageSize: 20 });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/app/admin/users' + search]}>
        <UserManagementTable viewerId={viewerId} canManage={canManage} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await screen.findByRole('table');
}

async function menuAction(name: string) {
  const more = within(screen.getByRole('table')).getByRole('button', { name: i18n.t('listView.row.more', { name: 'Anna Attiva' }) });
  fireEvent.keyDown(more, { key: 'Enter' });
  fireEvent.click(await screen.findByRole('menuitem', { name }));
}

async function deactivateThroughDialog() {
  await menuAction(i18n.t('admin.users.table.deactivateAction'));
  const dialog = await screen.findByRole('dialog');
  fireEvent.click(within(dialog).getByRole('button', { name: i18n.t('admin.users.deactivateDialog.confirm') }));
}

describe('UserManagementTable deactivation and reactivation (PL-03)', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await i18n.changeLanguage('it');
  });

  it('shows workspace access separately from platform roles', async () => {
    await renderTable([{ ...active, role: 'None', directoryRoles: ['Agency', 'WorkspaceAdmin', 'Supplier'] }]);
    const table = within(screen.getByRole('table'));
    for (const label of ['Agency', 'Admin', 'Fornitore']) expect(table.getByText(label)).toBeVisible();
    expect(table.queryByText('Da attivare')).toBeNull();
  });

  it('filters the server directory by workspace and role and carries the correct workspace link', async () => {
    await renderTable([{ ...active, orgId: 'org-1', orgName: 'Casa Test' }], undefined, '?orgId=org-1&f_role=Admin&chip=inactive');
    expect(UsersApi.getUsers).toHaveBeenCalledWith(expect.objectContaining({ orgId: 'org-1', role: 'Admin', isActive: false }));
    const table = within(screen.getByRole('table'));
    expect(table.getByRole('link', { name: 'Casa Test' })).toHaveAttribute('href', '/app/admin/workspaces?q=org-1');
    fireEvent.click(screen.getByRole('button', { name: 'Filtri · 2' }));
    fireEvent.change(await screen.findByRole('combobox', { name: 'Workspace' }), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: i18n.t('listView.filters.show') }));
    await waitFor(() => expect(UsersApi.getUsers).toHaveBeenLastCalledWith(expect.objectContaining({ orgId: undefined, role: 'Admin' })));
  });

  it('hides destructive actions for the current admin', async () => {
    await renderTable([active], active.id);
    expect(within(screen.getByRole('table')).queryByRole('button', { name: /Anna Attiva/ })).not.toBeInTheDocument();
  });

  it('deactivate_auth0Synced_showsSuccess', async () => {
    vi.mocked(UsersApi.deactivateUser).mockResolvedValue(outcome());
    await renderTable([active]);

    await deactivateThroughDialog();

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith(i18n.t('toast.userDeactivated')));
    expect(UsersApi.deactivateUser).toHaveBeenCalledWith('auth0|active');
    expect(toast.warning).not.toHaveBeenCalled();
  });

  it('deactivate_auth0NotSynced_warnsThatAuth0MustBeRetried', async () => {
    vi.mocked(UsersApi.deactivateUser).mockResolvedValue(
      outcome({ auth0Synced: false, auth0SyncError: 'auth0_management_error' }),
    );
    await renderTable([active]);

    await deactivateThroughDialog();

    await waitFor(() =>
      expect(toast.warning).toHaveBeenCalledWith(i18n.t('toast.userDeactivatedAuth0NotSynced')),
    );
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('inactiveUser_reactivateButton_callsReactivationAndReportsIt', async () => {
    vi.mocked(UsersApi.reactivateUser).mockResolvedValue(
      outcome({ id: 'auth0|inactive', isActive: true, rolesRestored: ['PropertyOwner'] }),
    );
    await renderTable([inactive]);

    expect(screen.queryByRole('button', { name: i18n.t('admin.users.table.deactivateAction') })).not.toBeInTheDocument();
    fireEvent.click(within(screen.getByRole('table')).getByRole('button', { name: i18n.t('admin.users.table.reactivateAction') }));

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith(i18n.t('toast.userReactivated')));
    expect(UsersApi.reactivateUser).toHaveBeenCalledWith('auth0|inactive');
  });

  it('reactivate_auth0NotSynced_warnsThatTheUserCannotSignInYet', async () => {
    vi.mocked(UsersApi.reactivateUser).mockResolvedValue(
      outcome({ id: 'auth0|inactive', isActive: true, auth0Synced: false, auth0SyncError: 'auth0_rate_limited' }),
    );
    await renderTable([inactive]);

    fireEvent.click(within(screen.getByRole('table')).getByRole('button', { name: i18n.t('admin.users.table.reactivateAction') }));

    await waitFor(() =>
      expect(toast.warning).toHaveBeenCalledWith(i18n.t('toast.userReactivatedAuth0NotSynced')),
    );
  });

  it('remove_confirmed_deletesTheAccount', async () => {
    vi.mocked(UsersApi.deleteRegisteredUser).mockResolvedValue(undefined);
    await renderTable([active]);

    await menuAction(i18n.t('admin.users.table.removeAction'));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('Anna Attiva');
    expect(dialog).toHaveTextContent('attivo@example.com');
    fireEvent.click(within(dialog).getByRole('button', { name: i18n.t('admin.users.deleteDialog.confirm') }));

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith(i18n.t('toast.userRemoved')));
    expect(UsersApi.deleteRegisteredUser).toHaveBeenCalledWith('auth0|active');
  });

  it('remove_rejectedConfiguration_keepsDialogOpenWithActionableError', async () => {
    vi.mocked(UsersApi.deleteRegisteredUser).mockRejectedValue(new AxiosError('failed', undefined, undefined, undefined, {
      status: 502, statusText: 'Bad Gateway', headers: {}, config: {} as never,
      data: { code: 'auth0_management_credentials_rejected' },
    }));
    await renderTable([active]);

    await menuAction(i18n.t('admin.users.table.removeAction'));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: i18n.t('admin.users.deleteDialog.confirm') }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(i18n.t('userRemoval.credentialsRejected'));
    expect(dialog).toHaveTextContent(i18n.t('userRemoval.alternative'));
    expect(toast.success).not.toHaveBeenCalled();
    expect(within(dialog).getByRole('button', { name: i18n.t('admin.users.deleteDialog.confirm') })).toBeEnabled();
  });

  it('remove_whilePending_cannotDismissOrSubmitTwice', async () => {
    vi.mocked(UsersApi.deleteRegisteredUser).mockReturnValue(new Promise(() => {}));
    await renderTable([active]);
    await menuAction(i18n.t('admin.users.table.removeAction'));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: i18n.t('admin.users.deleteDialog.confirm') }));
    await waitFor(() => expect(within(dialog).getByRole('button', { name: i18n.t('admin.users.deleteDialog.removing') })).toBeDisabled());
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(UsersApi.deleteRegisteredUser).toHaveBeenCalledTimes(1);
  });

  it('remove_cancel_doesNotDelete', async () => {
    await renderTable([active]);

    await menuAction(i18n.t('admin.users.table.removeAction'));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: i18n.t('admin.users.deleteDialog.cancel') }));

    expect(UsersApi.deleteRegisteredUser).not.toHaveBeenCalled();
  });
});

it('keeps the directory read-only without management permission', async () => {
  await renderTable([{ ...active, orgId: 'w1', orgName: 'Aurora' }], undefined, '', false);
  const table = within(screen.getByRole('table'));
  expect(table.getByText('Aurora')).toBeVisible();
  expect(table.queryByRole('link', { name: 'Aurora' })).toBeNull();
  expect(table.queryByRole('button', { name: i18n.t('admin.users.table.roleAction') })).toBeNull();
  expect(table.queryByRole('button', { name: i18n.t('listView.row.more', { name: 'Anna Attiva' }) })).toBeNull();
});
