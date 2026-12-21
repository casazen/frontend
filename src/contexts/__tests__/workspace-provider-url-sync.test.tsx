import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import { contextsApi, type ContextBootstrapDto } from '@/api/contexts';
import { useAuth } from '@/hooks/use-auth';
import { useWorkspace } from '@/hooks/use-workspace';
import { contextOf as context } from '@/test/org-contexts';
import { ACTIVE_CONTEXT_STORAGE_KEY } from '../workspace-context';
import { WorkspaceProvider } from '../workspace-provider';

vi.mock('@/hooks/use-auth', () => ({ useAuth: vi.fn() }));
vi.mock('@/api/contexts', () => ({ contextsApi: { getContexts: vi.fn() } }));

type AuthResult = ReturnType<typeof useAuth>;

const getAccessToken = vi.fn();

const ALL_AREAS = [context('short-rent'), context('long-rent'), context('admin'), context('supplier')];

function Probe() {
  const { isReady, activeContext } = useWorkspace();
  const navigate = useNavigate();
  if (!isReady) return <p>loading</p>;
  return (
    <>
      <p data-testid="active">{activeContext ?? 'none'}</p>
      <button type="button" onClick={() => navigate('/app/supplier/dashboard')}>
        open supplier
      </button>
      <button type="button" onClick={() => navigate('/app/short-rent/bookings')}>
        open short-rent
      </button>
    </>
  );
}

function renderAt(entry: string, contexts: ContextBootstrapDto[], stored: string, roles: string[] = []) {
  window.localStorage.setItem(ACTIVE_CONTEXT_STORAGE_KEY, stored);
  vi.mocked(useAuth).mockReturnValue({
    user: { sub: 'u1', roles },
    isAuthenticated: true,
    isLoading: false,
    getAccessToken,
  } as unknown as AuthResult);
  vi.mocked(contextsApi.getContexts).mockResolvedValue({ userId: 'u1', contexts });
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <WorkspaceProvider>
        <Probe />
      </WorkspaceProvider>
    </MemoryRouter>,
  );
}

/** Lets the effects that follow the first ready render run, so that a "nothing changed" check is not made too early. */
async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

describe('WorkspaceProvider follows the area of the address (UI-00)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  it.each([
    ['/app/short-rent/bookings', 'short-rent'],
    ['/app/long-rent/leases', 'long-rent'],
    ['/app/admin/users', 'admin'],
    ['/app/supplier/inbox', 'supplier'],
    ['/app/supplier', 'supplier'],
  ])('WorkspaceProvider_AddressInArea_%s_ActivatesThatArea', async (path, area) => {
    renderAt(path, ALL_AREAS, area === 'short-rent' ? 'long-rent' : 'short-rent');

    expect(await screen.findByText(area)).toBeInTheDocument();
    expect(screen.getByTestId('active')).toHaveTextContent(area);
    expect(window.localStorage.getItem(ACTIVE_CONTEXT_STORAGE_KEY)).toBe(area);
  });

  it('WorkspaceProvider_SupplierAddressForADualRoleUser_ActivatesTheSupplierArea', async () => {
    renderAt('/app/supplier/inbox', [context('short-rent'), context('supplier')], 'short-rent');

    expect(await screen.findByText('supplier')).toBeInTheDocument();
    expect(window.localStorage.getItem(ACTIVE_CONTEXT_STORAGE_KEY)).toBe('supplier');
  });

  it('WorkspaceProvider_AddressInAnAreaTheUserDoesNotHave_KeepsTheActiveArea', async () => {
    renderAt('/app/supplier/inbox', [context('short-rent')], 'short-rent');

    expect(await screen.findByText('short-rent')).toBeInTheDocument();
    await settle();
    expect(screen.getByTestId('active')).toHaveTextContent('short-rent');
    expect(window.localStorage.getItem(ACTIVE_CONTEXT_STORAGE_KEY)).toBe('short-rent');
  });

  it('does not restore staff from the URL, stored area or profile when the API no longer grants it', async () => {
    renderAt('/app/admin/billing', [], 'admin', ['Admin', 'PropertyOwner']);
    expect(await screen.findByTestId('active')).toHaveTextContent('short-rent');
  });

  it('does not restore staff from a stale token on a failed bootstrap', async () => {
    vi.mocked(contextsApi.getContexts).mockRejectedValueOnce(new Error('bootstrap unavailable'));
    renderAt('/app/admin', [], 'admin', ['Admin']);
    expect(await screen.findByTestId('active')).toHaveTextContent('none');
  });

  it('requires the platform role even if an org administrator is returned in a staff context', async () => {
    renderAt('/app/admin/workspaces', [
      context('admin', 'org_admin', ['admin.users.manage']),
      context('short-rent'),
    ], 'admin');
    expect(await screen.findByTestId('active')).toHaveTextContent('short-rent');
  });

  it('hides staff while reloading contexts for another account with the same profile roles', async () => {
    const { rerender } = renderAt('/app/admin', [context('admin')], 'admin');
    expect(await screen.findByTestId('active')).toHaveTextContent('admin');
    vi.mocked(useAuth).mockReturnValue({
      user: { sub: 'u2', roles: [] },
      isAuthenticated: true,
      isLoading: false,
      getAccessToken,
    } as unknown as AuthResult);
    vi.mocked(contextsApi.getContexts).mockResolvedValue({ userId: 'u2', contexts: [context('short-rent')] });
    rerender(
      <MemoryRouter initialEntries={['/app/admin']}>
        <WorkspaceProvider>
          <Probe />
        </WorkspaceProvider>
      </MemoryRouter>,
    );
    expect(screen.getByText('loading')).toBeInTheDocument();
    expect(await screen.findByTestId('active')).toHaveTextContent('short-rent');
  });

  it('WorkspaceProvider_AddressOutsideTheAreas_KeepsTheActiveArea', async () => {
    renderAt('/app/choose-context', [context('short-rent'), context('supplier')], 'supplier');

    expect(await screen.findByText('supplier')).toBeInTheDocument();
    await settle();
    expect(screen.getByTestId('active')).toHaveTextContent('supplier');
    expect(window.localStorage.getItem(ACTIVE_CONTEXT_STORAGE_KEY)).toBe('supplier');
  });

  it('WorkspaceProvider_UserMovesBetweenAreas_FollowsTheAddress', async () => {
    renderAt('/app/short-rent/bookings', [context('short-rent'), context('supplier')], 'short-rent');
    expect(await screen.findByText('short-rent')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'open supplier' }));
    expect(await screen.findByText('supplier')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'open short-rent' }));
    expect(await screen.findByText('short-rent')).toBeInTheDocument();
  });
});
