import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { RouterProvider, createMemoryRouter, useLocation } from 'react-router-dom';
import type { ContextBootstrapDto } from '@/api/contexts';
import type { AppContextKey } from '@/config/route-manifest';
import type { WorkspaceContextValue } from '@/contexts/workspace-context';
import { WorkspaceContext } from '@/contexts/workspace-context';
import { SettingsLayout } from '../settings-layout';
import { settingsPathOutsideHub } from '../settings-access';

const { flags } = vi.hoisted(() => ({ flags: { value: { unifiedNavigation: true } as Record<string, boolean> } }));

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
    hasPermission: (key, permission) => contexts.find((item) => item.contextKey === key)?.permissions.includes(permission) ?? false,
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

  it('keeps the settings of today when unifiedNavigation is off', () => {
    flags.value = { unifiedNavigation: false };
    renderAt('/app/settings', admin, 'short-rent');
    expect(screen.getByTestId('where')).toHaveTextContent('/app/short-rent/settings');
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
