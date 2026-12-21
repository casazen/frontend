import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { RouterProvider, createMemoryRouter, useLocation } from 'react-router-dom';
import type { ContextBootstrapDto } from '@/api/contexts';
import type { AppContextKey } from '@/config/route-manifest';
import type { WorkspaceContextValue } from '@/contexts/workspace-context';
import { WorkspaceContext } from '@/contexts/workspace-context';
import { SettingsLayout } from '../settings-layout';
import { isOrgBillingAdmin, ORG_BILLING_ADMIN_PERMISSION } from '@/lib/org-billing-admin';
import { canManageSettings, settingsPathOutsideHub } from '../settings-access';

const { flags, demo } = vi.hoisted(() => ({
  flags: { value: { unifiedNavigation: true } as Record<string, boolean> },
  demo: { on: false, guided: false },
}));

vi.mock('@/config/demo.config', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/config/demo.config')>()),
  get isDemoMode() {
    return demo.on;
  },
}));
vi.mock('@/lib/guided-demo/session', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/guided-demo/session')>()),
  isGuidedDemo: () => demo.guided,
}));

vi.mock('@/hooks/use-feature-flags', () => ({ useFeatureFlags: () => ({ flags: flags.value, isLoading: false }) }));
vi.mock('@/contexts/workspace-feature-flags', () => ({ WorkspaceFeatureFlags: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock('@/features/bookings/components/agency-logo-provider', () => ({ AgencyLogoProvider: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock('@/components/layout/app-shell-layout', () => ({
  AppShellLayout: ({ contextKey, children }: { contextKey: AppContextKey; children: ReactNode }) => <div data-testid={`${contextKey}-shell`}>{children}</div>,
}));

const context = (contextKey: AppContextKey, roleKey: string, permissions: string[] = []): ContextBootstrapDto => ({
  contextKey,
  roleKey,
  displayName: contextKey,
  permissions,
  defaultRoute: `/app/${contextKey}`,
});

const admin = [context('short-rent', 'property_owner'), context('account', 'org_admin', ['org.settings.manage'])];
const collaborator = [context('short-rent', 'property_staff', ['property.read']), context('account', 'org_member')];
const demoOwner = [context('short-rent', 'property_owner', ['property.read'])];

function permissionsOf(contexts: ContextBootstrapDto[]) {
  return (key: AppContextKey, permission: string) => {
    if (!contexts.some((item) => item.contextKey === key)) return false;
    if (permission === ORG_BILLING_ADMIN_PERMISSION) return isOrgBillingAdmin(contexts);
    return contexts.find((item) => item.contextKey === key)?.permissions.includes(permission) ?? false;
  };
}

function Where() {
  const { pathname } = useLocation();
  return <p data-testid="where">{pathname}</p>;
}

function renderAt(path: string, contexts: ContextBootstrapDto[], activeContext: AppContextKey = 'short-rent') {
  const value: WorkspaceContextValue = {
    contexts,
    activeContext,
    isReady: true,
    setActiveContext: () => undefined,
    hasPermission: permissionsOf(contexts),
    getDefaultRoute: (key) => `/app/${key}`,
  };
  const router = createMemoryRouter(
    [
      { path: '/app/settings', element: <SettingsLayout />, children: [{ path: '*', element: <p>hub</p> }, { index: true, element: <p>hub</p> }] },
      { path: '*', element: <Where /> },
    ],
    { initialEntries: [path] },
  );
  return render(<WorkspaceContext.Provider value={value}><RouterProvider router={router} /></WorkspaceContext.Provider>);
}

afterEach(() => {
  cleanup();
  flags.value = { unifiedNavigation: true };
  demo.on = false;
  demo.guided = false;
});

describe('SettingsLayout', () => {
  it('draws Impostazioni in the administration shell even when the agency admin works in short rent', () => {
    renderAt('/app/settings', admin, 'short-rent');
    expect(screen.getByTestId('account-shell')).toHaveTextContent('hub');
  });

  it('shows the reserved page to who is not the agency admin, in the area the user works in', () => {
    renderAt('/app/settings/agency', collaborator);
    expect(screen.getByTestId('short-rent-shell')).toContainElement(screen.getByTestId('reserved-page'));
    expect(screen.queryByText('hub')).not.toBeInTheDocument();
  });

  it('sends who is not the agency admin to the page that Impostazioni gathers, at its own address', () => {
    renderAt('/app/settings/me/notifications', collaborator);
    expect(screen.getByTestId('where')).toHaveTextContent('/app/short-rent/profile/notifications');
  });

  it('opens Impostazioni to the demo owner in the shell of the work area, since the demo has no administration', () => {
    demo.on = true;
    renderAt('/app/settings', demoOwner, 'short-rent');
    expect(screen.getByTestId('short-rent-shell')).toHaveTextContent('hub');
  });

  it.each([
    ['/app/settings/agency/people', admin, '/app/account/people'],
    ['/app/settings/agency/roles', collaborator, '/app/account/people/roles'],
    ['/app/settings/properties', admin, '/app/account/properties'],
    ['/app/settings/subscription', admin, '/app/account/billing/plan'],
  ])('sends the old address %s of a page of Amministrazione to its page', (path, contexts, expected) => {
    renderAt(path, contexts);
    expect(screen.getByTestId('where')).toHaveTextContent(expected);
  });

  it('sends the demo owner from the old list of the properties to the properties of the work area', () => {
    demo.on = true;
    renderAt('/app/settings/properties', demoOwner);
    expect(screen.getByTestId('where')).toHaveTextContent('/app/short-rent/properties');
  });

  it('keeps the settings of today when unifiedNavigation is off', () => {
    flags.value = { unifiedNavigation: false };
    renderAt('/app/settings', admin, 'short-rent');
    expect(screen.getByTestId('where')).toHaveTextContent('/app/short-rent/settings');
  });
});

describe('canManageSettings', () => {
  it('grants Impostazioni with the permission of the administration', () => {
    expect(canManageSettings(permissionsOf(admin))).toBe(true);
    expect(canManageSettings(permissionsOf(collaborator))).toBe(false);
  });

  it('treats the owner of the rentals as the agency admin only in the open demo', () => {
    expect(canManageSettings(permissionsOf(demoOwner))).toBe(false);
    demo.on = true;
    expect(canManageSettings(permissionsOf(demoOwner))).toBe(true);
    expect(canManageSettings(permissionsOf([context('short-rent', 'property_staff')]))).toBe(false);
    demo.guided = true;
    expect(canManageSettings(permissionsOf(demoOwner))).toBe(false);
  });
});

describe('settingsPathOutsideHub', () => {
  it.each([
    ['/app/settings/me', '', '/app/short-rent/profile'],
    ['/app/settings/me/notifications', '', '/app/short-rent/profile/notifications'],
    ['/app/settings/properties/p%201/general', '', '/app/short-rent/properties/p%201/edit'],
    ['/app/settings/channels', '', '/app/short-rent/channels'],
    ['/app/settings/guests/access-codes', '?property=p1', '/app/short-rent/compliance/identification?property=p1'],
  ])('%s%s leads to %s', (pathname, search, expected) => {
    expect(settingsPathOutsideHub(pathname, search, 'short-rent', ['short-rent', 'account'])).toBe(expected);
  });

  it('has no other place for the pages that only the admin configures', () => {
    expect(settingsPathOutsideHub('/app/settings', '', 'short-rent', ['short-rent'])).toBeNull();
    expect(settingsPathOutsideHub('/app/settings/agency', '', 'short-rent', ['short-rent'])).toBeNull();
    expect(settingsPathOutsideHub('/app/settings/properties', '', 'short-rent', ['short-rent'])).toBeNull();
  });

  it('opens the profile of the area the user works in', () => {
    expect(settingsPathOutsideHub('/app/settings/me', '', 'account', ['account'])).toBe('/app/account/profile');
  });
});
