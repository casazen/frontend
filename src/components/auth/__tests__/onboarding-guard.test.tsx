import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AxiosError, type AxiosResponse } from 'axios';
import i18n from '@/i18n/config';
import type { UserDetail } from '@/types';

const demo = vi.hoisted(() => ({ enabled: false }));

vi.mock('@/hooks/use-auth', () => ({ useAuth: vi.fn() }));
vi.mock('@/api/users.api', () => ({ UsersApi: { getMe: vi.fn() } }));
vi.mock('@/config/demo.config', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/config/demo.config')>();
  return {
    ...actual,
    get isDemoMode() {
      return demo.enabled;
    },
  };
});

import { useAuth } from '@/hooks/use-auth';
import { UsersApi } from '@/api/users.api';
import { OnboardingGuard } from '../onboarding-guard';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';

const ROLES_CLAIM = 'https://casazen.app/roles';
const forceReauth = vi.fn();

function mockAuth(options: { roles?: string[]; tokenRoles?: Promise<string[]> } = {}) {
  const getAccessToken = vi.fn(async () => {
    const roles = options.tokenRoles ? await options.tokenRoles : [];
    return accessToken(roles);
  });
  vi.mocked(useAuth).mockReturnValue({
    isLoading: false,
    isAuthenticated: true,
    user: options.roles ? { [ROLES_CLAIM]: options.roles } : { name: 'No roles in the ID token' },
    getAccessToken,
    refreshAccessToken: getAccessToken,
    forceReauth,
    login: vi.fn(),
    logout: vi.fn(),
    logoutToLogin: vi.fn(),
  } as unknown as ReturnType<typeof useAuth>);
}

function accessToken(roles: string[]): string {
  const encode = (value: object) => btoa(JSON.stringify(value)).replace(/=+$/, '');
  return `${encode({ alg: 'none' })}.${encode({ [ROLES_CLAIM]: roles })}.signature`;
}

function profile(overrides: Partial<UserDetail> = {}): UserDetail {
  return {
    id: 'auth0|user',
    email: 'user@example.com',
    firstName: 'Mario',
    lastName: 'Rossi',
    role: 'PropertyOwner',
    rentalType: null,
    isActive: true,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    onboardingCompletedAt: null,
    orgId: null,
    org: null,
    ...overrides,
  };
}

function httpError(status: number): AxiosError {
  return new AxiosError('request failed', 'ERR_BAD_RESPONSE', undefined, undefined, {
    status,
    data: {},
  } as AxiosResponse);
}

function OnboardingProbe() {
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '';
  return <p data-testid="onboarding-page">onboarding from {from}</p>;
}

function WorkspaceProbe() {
  const location = useLocation();
  return (
    <>
      <p data-testid="workspace">workspace {location.pathname}</p>
      <p data-testid="workspace-search">{location.search}</p>
    </>
  );
}

function renderGuard(path = '/app/short-rent/properties', guidedSetup = false) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, octorateOnboarding: guidedSetup }, isLoading: false }}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/onboarding" element={<OnboardingProbe />} />
            <Route path="/register/claim" element={<p data-testid="claim-page">claim</p>} />
            <Route path="/account-inactive" element={<p data-testid="account-inactive-page">account disabled</p>} />
            <Route element={<OnboardingGuard />}>
              <Route path="/app/*" element={<WorkspaceProbe />} />
              <Route path="/admin/*" element={<WorkspaceProbe />} />
            </Route>
          </Routes>
        </MemoryRouter>
      </FeatureFlagsContext.Provider>
    </QueryClientProvider>,
  );
}

describe('OnboardingGuard (PL-01)', () => {
  it.each([
    ['/app/supplier/inbox', 'workspace'],
    ['/app/choose-context', 'workspace'],
    ['/app/short-rent', 'onboarding-page'],
    ['/app/long-rent', 'onboarding-page'],
  ])('keeps linked supplier access independent of pending host payment at %s', async (path, expected) => {
    mockAuth({ roles: ['PropertyOwner', 'Supplier'] });
    vi.mocked(UsersApi.getMe).mockResolvedValue(profile({
      orgId: 'host', supplierOrgId: 'supplier', commercialSetupRequired: true, workspaceSubscriptionActive: false,
    }));
    renderGuard(path);
    expect(await screen.findByTestId(expected)).toBeInTheDocument();
  });

  it('opens guided setup for a new short-term host and allows its pages to load', async () => {
    mockAuth({ roles: ['PropertyOwner'] });
    vi.mocked(UsersApi.getMe).mockResolvedValue(profile({
      orgId: 'org-1',
      onboardingCompletedAt: '2026-06-16T12:00:00Z',
      rentalType: 'ShortTerm',
      hasProperties: false,
      workspaceSubscriptionActive: true,
    }));
    renderGuard('/app/short-rent', true);
    expect(await screen.findByTestId('workspace')).toHaveTextContent('/app/short-rent/onboarding');
  });
  beforeEach(() => {
    demo.enabled = false;
    sessionStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('OnboardingGuard_HostWithOrgAndRolesButOnboardingRequired_RedirectsToOnboarding (PL-02)', async () => {
    mockAuth({ roles: ['PropertyOwner'] });
    vi.mocked(UsersApi.getMe).mockResolvedValue(
      profile({ orgId: 'org-legacy', onboardingRequired: true, consentsAccepted: false }),
    );

    renderGuard('/app/short-rent/guests');

    expect(await screen.findByTestId('onboarding-page')).toHaveTextContent('onboarding from /app/short-rent/guests');
    expect(screen.queryByTestId('workspace')).not.toBeInTheDocument();
  });

  it('OnboardingGuard_OnboardedHostWithoutProperties_OpensTheFirstPropertyCreation', async () => {
    mockAuth({ roles: ['PropertyOwner'] });
    vi.mocked(UsersApi.getMe).mockResolvedValue(
      profile({
        orgId: 'org-1',
        rentalType: 'ShortTerm',
        onboardingCompletedAt: '2026-06-16T12:00:00Z',
        onboardingRequired: false,
        consentsAccepted: true,
        hasProperties: false,
        workspaceSubscriptionActive: true,
      }),
    );

    renderGuard('/app/short-rent');

    expect(await screen.findByTestId('workspace')).toHaveTextContent('workspace /app/short-rent/properties/create');
    expect(screen.queryByTestId('onboarding-page')).not.toBeInTheDocument();
  });

  it('OnboardingGuard_HostWithoutPropertiesOnTheCreationPage_StaysThereWithoutLooping', async () => {
    mockAuth({ roles: ['PropertyOwner'] });
    vi.mocked(UsersApi.getMe).mockResolvedValue(
      profile({
        orgId: 'org-1',
        rentalType: 'ShortTerm',
        onboardingCompletedAt: '2026-06-16T12:00:00Z',
        onboardingRequired: false,
        hasProperties: false,
        workspaceSubscriptionActive: true,
      }),
    );

    renderGuard('/app/short-rent/properties/create');

    expect(await screen.findByTestId('workspace')).toHaveTextContent('workspace /app/short-rent/properties/create');
  });

  it('OnboardingGuard_HostWithoutPropertiesOnTheConnectWizard_OpensItAndLeavesTheCallbackInTheAddress', async () => {
    mockAuth({ roles: ['PropertyOwner'] });
    vi.mocked(UsersApi.getMe).mockResolvedValue(
      profile({
        orgId: 'org-1',
        rentalType: 'ShortTerm',
        onboardingCompletedAt: '2026-06-16T12:00:00Z',
        onboardingRequired: false,
        consentsAccepted: true,
        hasProperties: false,
        workspaceSubscriptionActive: true,
      }),
    );

    renderGuard('/app/short-rent/integrations/octorate?code=the-code&state=the-state');

    expect(await screen.findByTestId('workspace')).toHaveTextContent('workspace /app/short-rent/integrations/octorate');
    expect(screen.getByTestId('workspace-search')).toHaveTextContent('?code=the-code&state=the-state');
  });

  it.each([
    ['ShortTerm', 'PropertyOwner'],
    ['LongTerm', 'LongTermLandlord'],
  ] as const)('OnboardingGuard_%sOwnerWithoutPropertiesOnThePageOfThePluginForWordPress_OpensItAndKeepsEveryParameter', async (rentalType, role) => {
    mockAuth({ roles: [role] });
    vi.mocked(UsersApi.getMe).mockResolvedValue(
      profile({
        orgId: 'org-1',
        rentalType,
        onboardingCompletedAt: '2026-06-16T12:00:00Z',
        onboardingRequired: false,
        consentsAccepted: true,
        hasProperties: false,
        workspaceSubscriptionActive: true,
      }),
    );
    const search = new URLSearchParams({
      site: 'https://www.quokka360.test',
      return: 'https://www.quokka360.test/wp-admin/options-general.php?page=casazen',
      state: 'test-state-0123456789',
      challenge: 'A'.repeat(43),
      method: 'S256',
    }).toString();

    renderGuard(`/app/connect/wordpress?${search}`);

    expect(await screen.findByTestId('workspace')).toHaveTextContent('workspace /app/connect/wordpress');
    expect(screen.getByTestId('workspace-search').textContent).toBe(`?${search}`);
    expect(screen.queryByTestId('onboarding-page')).not.toBeInTheDocument();
  });

  it('OnboardingGuard_CallbackOfTheChannelManagerBeforeTheOnboarding_RemembersThePageWithoutTheCodeAndTheState', async () => {
    mockAuth({ roles: ['PropertyOwner'] });
    vi.mocked(UsersApi.getMe).mockResolvedValue(profile({ onboardingCompletedAt: '2026-06-16T12:00:00Z' }));

    renderGuard('/app/short-rent/integrations/octorate?code=the-code&state=the-state&step=consent');

    const onboarding = await screen.findByTestId('onboarding-page');
    expect(onboarding).toHaveTextContent('onboarding from /app/short-rent/integrations/octorate?step=consent');
    expect(onboarding).not.toHaveTextContent('the-code');
    expect(onboarding).not.toHaveTextContent('the-state');
  });

  it('OnboardingGuard_AdminWithoutProperties_DoesNotOpenTheFirstPropertyCreation', async () => {
    mockAuth({ roles: ['Admin'] });
    vi.mocked(UsersApi.getMe).mockResolvedValue(
      profile({
        role: 'Admin',
        orgId: 'org-admin',
        rentalType: 'ShortTerm',
        onboardingCompletedAt: '2026-06-16T12:00:00Z',
        onboardingRequired: false,
        hasProperties: false,
        workspaceSubscriptionActive: true,
      }),
    );

    renderGuard('/app/admin');

    expect(await screen.findByTestId('workspace')).toHaveTextContent('workspace /app/admin');
  });

  it('OnboardingGuard_AdminWithOnboardingRequired_RendersAdminRoutes (PL-02)', async () => {
    mockAuth({ roles: ['Admin'] });
    vi.mocked(UsersApi.getMe).mockResolvedValue(
      profile({ role: 'Admin', orgId: 'org-admin', onboardingRequired: true, consentsAccepted: false }),
    );

    renderGuard('/app/admin');

    expect(await screen.findByTestId('workspace')).toBeInTheDocument();
  });

  it('OnboardingGuard_AdminWithoutOrg_RendersAdminRoutes', async () => {
    mockAuth({ roles: ['Admin'] });
    vi.mocked(UsersApi.getMe).mockResolvedValue(profile({ role: 'Admin' }));

    renderGuard('/app/admin');

    expect(await screen.findByTestId('workspace')).toBeInTheDocument();
    expect(screen.queryByTestId('onboarding-page')).not.toBeInTheDocument();
  });

  it.each(['/app/admin', '/app/admin/workspaces', '/app/admin/billing', '/app/choose-context', '/admin/users'])(
    'lets an admin reach %s despite a separate unpaid customer signup',
    async (path) => {
      mockAuth({ roles: ['PropertyOwner', 'Admin'] });
      vi.mocked(UsersApi.getMe).mockResolvedValue(profile({ orgId: 'org-1', commercialSetupRequired: true }));
      renderGuard(path);
      expect(await screen.findByTestId('workspace')).toHaveTextContent(path);
    },
  );

  it('still requires the customer setup on a host route of a multi-role admin', async () => {
    mockAuth({ roles: ['PropertyOwner', 'Admin'] });
    vi.mocked(UsersApi.getMe).mockResolvedValue(profile({ orgId: 'org-1', commercialSetupRequired: true }));
    renderGuard('/app/short-rent');
    expect(await screen.findByTestId('onboarding-page')).toBeInTheDocument();
  });

  it('OnboardingGuard_AdminRoleOnlyInAccessToken_WaitsForRolesThenRendersAdminRoutes', async () => {
    let resolveRoles: (roles: string[]) => void = () => {};
    mockAuth({ tokenRoles: new Promise<string[]>((resolve) => (resolveRoles = resolve)) });
    vi.mocked(UsersApi.getMe).mockResolvedValue(profile());

    renderGuard('/app/admin');

    await waitFor(() => expect(UsersApi.getMe).toHaveBeenCalled());
    expect(screen.queryByTestId('onboarding-page')).not.toBeInTheDocument();
    expect(screen.queryByTestId('workspace')).not.toBeInTheDocument();

    resolveRoles(['Admin']);

    expect(await screen.findByTestId('workspace')).toBeInTheDocument();
    expect(screen.queryByTestId('onboarding-page')).not.toBeInTheDocument();
  });

  it('OnboardingGuard_HostRolesWithoutOrg_RedirectsToOnboardingWithOrigin', async () => {
    mockAuth({ roles: ['PropertyOwner'] });
    vi.mocked(UsersApi.getMe).mockResolvedValue(profile({ onboardingCompletedAt: '2026-06-16T12:00:00Z' }));

    renderGuard('/app/short-rent/properties');

    expect(await screen.findByTestId('onboarding-page')).toHaveTextContent('onboarding from /app/short-rent/properties');
  });

  it('OnboardingGuard_OnboardedHost_RendersWorkspace', async () => {
    mockAuth({ roles: ['PropertyOwner'] });
    vi.mocked(UsersApi.getMe).mockResolvedValue(
      profile({ orgId: 'org-1', onboardingCompletedAt: '2026-06-16T12:00:00Z' }),
    );

    renderGuard();

    expect(await screen.findByTestId('workspace')).toBeInTheDocument();
  });

  it('OnboardingGuard_ServerError_ShowsRetryInsteadOfOnboarding', async () => {
    mockAuth({ roles: ['PropertyOwner'] });
    vi.mocked(UsersApi.getMe)
      .mockRejectedValueOnce(httpError(503))
      .mockResolvedValueOnce(profile({ orgId: 'org-1', onboardingCompletedAt: '2026-06-16T12:00:00Z' }));

    renderGuard();

    expect(await screen.findByTestId('profile-load-error')).toBeInTheDocument();
    expect(screen.getByText(i18n.t('shared.profileLoadError.title'))).toBeInTheDocument();
    expect(screen.queryByTestId('onboarding-page')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('profile-load-retry'));

    expect(await screen.findByTestId('workspace')).toBeInTheDocument();
    expect(UsersApi.getMe).toHaveBeenCalledTimes(2);
    expect(screen.queryByTestId('onboarding-page')).not.toBeInTheDocument();
  });

  it('OnboardingGuard_NetworkError_ShowsNetworkMessageAndRetry', async () => {
    mockAuth({ roles: ['LongTermLandlord'] });
    vi.mocked(UsersApi.getMe).mockRejectedValue(new AxiosError('Network Error', AxiosError.ERR_NETWORK));

    renderGuard('/app/long-rent/leases');

    expect(await screen.findByTestId('profile-load-error')).toBeInTheDocument();
    expect(screen.getByText(i18n.t('apiErrors.network'))).toBeInTheDocument();
    expect(screen.getByTestId('profile-load-retry')).toBeEnabled();
    expect(screen.queryByTestId('onboarding-page')).not.toBeInTheDocument();
  });

  it('OnboardingGuard_SessionExpired_OffersSignInAgain', async () => {
    mockAuth({ roles: ['PropertyOwner'] });
    vi.mocked(UsersApi.getMe).mockRejectedValue(httpError(401));

    renderGuard();

    fireEvent.click(await screen.findByText(i18n.t('shared.profileLoadError.signInAgain')));
    expect(forceReauth).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('onboarding-page')).not.toBeInTheDocument();
  });

  it('OnboardingGuard_ProfileNotFound_RedirectsToOnboarding', async () => {
    mockAuth({ roles: ['PropertyOwner'] });
    vi.mocked(UsersApi.getMe).mockRejectedValue(httpError(404));

    renderGuard();

    expect(await screen.findByTestId('onboarding-page')).toBeInTheDocument();
  });

  it('OnboardingGuard_DemoModeWithoutApi_UsesPersonaProfileWithoutLoop', async () => {
    demo.enabled = true;
    sessionStorage.setItem('casazen:demo-profile', 'short-stay');
    mockAuth({ roles: ['PropertyOwner'] });
    vi.mocked(UsersApi.getMe).mockRejectedValue(new AxiosError('Network Error', AxiosError.ERR_NETWORK));

    renderGuard();

    expect(await screen.findByTestId('workspace')).toBeInTheDocument();
    expect(screen.queryByTestId('onboarding-page')).not.toBeInTheDocument();
    expect(screen.queryByTestId('profile-load-error')).not.toBeInTheDocument();
  });

  it('OnboardingGuard_DemoOnboardingPersonaWithoutApi_OpensTheWizard', async () => {
    demo.enabled = true;
    sessionStorage.setItem('casazen:demo-profile', 'onboarding');
    mockAuth({ roles: [] });
    vi.mocked(UsersApi.getMe).mockRejectedValue(httpError(401));

    renderGuard('/app/short-rent');

    expect(await screen.findByTestId('onboarding-page')).toBeInTheDocument();
    expect(screen.queryByTestId('profile-load-error')).not.toBeInTheDocument();
  });

  it('OnboardingGuard_DemoAdminPersonaWithoutApi_RendersAdminRoutes', async () => {
    demo.enabled = true;
    sessionStorage.setItem('casazen:demo-profile', 'admin');
    mockAuth({ roles: ['Admin'] });
    vi.mocked(UsersApi.getMe).mockRejectedValue(httpError(401));

    renderGuard('/app/admin');

    expect(await screen.findByTestId('workspace')).toBeInTheDocument();
  });
});

describe('OnboardingGuard supplier (SU-02)', () => {
  const pendingClaim = {
    token: 'a'.repeat(64),
    email: 'fornitore@example.com',
    expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
  };

  beforeEach(() => {
    demo.enabled = false;
    sessionStorage.clear();
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('OnboardingGuard_LinkedSupplierWithoutRoleInToken_RendersSupplierConsole', async () => {
    mockAuth({ tokenRoles: Promise.resolve([]) });
    vi.mocked(UsersApi.getMe).mockResolvedValue(
      profile({ role: 'PropertyOwner', orgId: 'supplier-org', supplierOrgId: 'supplier-org' }),
    );

    renderGuard('/app/supplier/activation');

    expect(await screen.findByTestId('workspace')).toHaveTextContent('/app/supplier/activation');
    expect(screen.queryByTestId('onboarding-page')).not.toBeInTheDocument();
  });

  it('OnboardingGuard_NoOrgNoRolesNoClaimToken_RedirectsToHostOnboarding', async () => {
    mockAuth({ tokenRoles: Promise.resolve([]) });
    vi.mocked(UsersApi.getMe).mockResolvedValue(profile());

    renderGuard('/app/short-rent');

    expect(await screen.findByTestId('onboarding-page')).toBeInTheDocument();
    expect(screen.queryByTestId('claim-page')).not.toBeInTheDocument();
  });

  it('OnboardingGuard_PendingSupplierClaim_RedirectsToClaimPageNotHostOnboarding', async () => {
    localStorage.setItem('cz-supplier-claim', JSON.stringify(pendingClaim));
    mockAuth({ tokenRoles: Promise.resolve([]) });
    vi.mocked(UsersApi.getMe).mockResolvedValue(profile());

    renderGuard('/app/short-rent');

    expect(await screen.findByTestId('claim-page')).toBeInTheDocument();
    expect(screen.queryByTestId('onboarding-page')).not.toBeInTheDocument();
  });

  it('keeps a pending supplier claim separate from an explicit staff link', async () => {
    localStorage.setItem('cz-supplier-claim', JSON.stringify(pendingClaim));
    mockAuth({ roles: ['Admin'] });
    vi.mocked(UsersApi.getMe).mockResolvedValue(profile({ role: 'Admin' }));
    renderGuard('/app/admin/billing');
    expect(await screen.findByTestId('workspace')).toHaveTextContent('/app/admin/billing');
    expect(localStorage.getItem('cz-supplier-claim')).toBeTruthy();
  });

  it('OnboardingGuard_ExpiredPendingClaim_IsDroppedAndOnboardingOpens', async () => {
    localStorage.setItem('cz-supplier-claim', JSON.stringify({ ...pendingClaim, expiresAt: '2020-01-01T00:00:00Z' }));
    mockAuth({ tokenRoles: Promise.resolve([]) });
    vi.mocked(UsersApi.getMe).mockResolvedValue(profile());

    renderGuard('/app/short-rent');

    expect(await screen.findByTestId('onboarding-page')).toBeInTheDocument();
    expect(localStorage.getItem('cz-supplier-claim')).toBeNull();
  });

  it('OnboardingGuard_LinkedSupplierWithLeftoverClaim_RendersConsole', async () => {
    localStorage.setItem('cz-supplier-claim', JSON.stringify(pendingClaim));
    mockAuth({ roles: ['Supplier'] });
    vi.mocked(UsersApi.getMe).mockResolvedValue(profile({ orgId: 'supplier-org', supplierOrgId: 'supplier-org' }));

    renderGuard('/app/supplier/inbox');

    expect(await screen.findByTestId('workspace')).toHaveTextContent('/app/supplier/inbox');
    expect(screen.queryByTestId('claim-page')).not.toBeInTheDocument();
  });

  it('OnboardingGuard_HostWithSupplierProfile_KeepsHostWorkspace', async () => {
    mockAuth({ roles: ['PropertyOwner', 'Supplier'] });
    vi.mocked(UsersApi.getMe).mockResolvedValue(
      profile({ orgId: 'host-org', supplierOrgId: 'supplier-org', onboardingCompletedAt: '2026-06-16T12:00:00Z' }),
    );

    renderGuard('/app/short-rent/properties');

    expect(await screen.findByTestId('workspace')).toHaveTextContent('/app/short-rent/properties');
  });

  it('OnboardingGuard_AccountInactive_OpensAccountDisabledPageInsteadOfRetry', async () => {
    mockAuth({ roles: ['Admin'] });
    vi.mocked(UsersApi.getMe).mockRejectedValue(
      new AxiosError('request failed', 'ERR_BAD_REQUEST', undefined, undefined, {
        status: 403,
        data: { status: 403, code: 'account_inactive', detail: 'Account disattivato' },
      } as AxiosResponse),
    );

    renderGuard('/app/admin/users');

    expect(await screen.findByTestId('account-inactive-page')).toBeInTheDocument();
    expect(screen.queryByTestId('workspace')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: i18n.t('shared.profileLoadError.retry') })).not.toBeInTheDocument();
  });
});
