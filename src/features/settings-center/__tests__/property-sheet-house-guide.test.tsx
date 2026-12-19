import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import i18n from '@/i18n/config';
import { DEFAULT_FEATURE_FLAGS, type FeatureFlags } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { WorkspaceContext, type WorkspaceContextValue } from '@/contexts/workspace-context';
import { PropertySheetPage } from '../property-sheet/property-sheet-page';

vi.mock('@/queries/use-properties', () => ({
  useProperty: () => ({ isPending: false, isError: false, data: { id: 'p1', name: 'Villa Test', address: '', postalCode: '', city: '', maxGuests: 4, currency: 'EUR', cinCode: '' } }),
}));
vi.mock('@/queries/use-property-sheet', () => ({
  usePropertyCompleteness: () => ({ data: undefined }),
  usePropertyGroups: () => ({ data: [] }),
}));
vi.mock('../property-sheet/sheet-general-section', () => ({ SheetGeneralSection: () => <p>general</p> }));

const workspace = (permissions: string[]): WorkspaceContextValue => ({
  contexts: [{ contextKey: 'short-rent', roleKey: 'property_owner', displayName: 'short-rent', permissions, defaultRoute: '/app/short-rent' }],
  activeContext: 'short-rent',
  isReady: true,
  setActiveContext: () => undefined,
  hasPermission: (_context, permission) => permission === 'org.billing.admin' || permissions.includes(permission),
  getDefaultRoute: (key) => `/app/${key}`,
});

function renderSheet(permissions: string[], flags: Partial<FeatureFlags>) {
  const client = new QueryClient();
  client.setQueryData(['me'], { workspaceSubscriptionActive: true, commercialEnabledAddons: [] });
  return render(
    <WorkspaceContext.Provider value={workspace(permissions)}>
      <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, ...flags }, isLoading: false }}>
        <QueryClientProvider client={client}>
          <MemoryRouter initialEntries={['/app/settings/properties/p1/general']}>
            <Routes><Route path="/app/settings/properties/:propertyId/:section" element={<PropertySheetPage />} /></Routes>
          </MemoryRouter>
        </QueryClientProvider>
      </FeatureFlagsContext.Provider>
    </WorkspaceContext.Provider>,
  );
}

beforeAll(async () => {
  await i18n.changeLanguage('it');
});
afterEach(() => cleanup());

describe('PropertySheetPage: the house guide', () => {
  it('links the house guide of the property right after the access, in the menu and in the select', () => {
    renderSheet(['guestportal.manage', 'property.read'], { guestPortal: true });
    const menu = within(screen.getByTestId('property-sheet-menu'));
    const labels = menu.getAllByRole('link').map((link) => link.textContent);
    const access = labels.findIndex((label) => label?.startsWith('Accesso e istruzioni'));
    expect(labels[access + 1]).toBe('Guida della casa');
    expect(menu.getByTestId('property-sheet-house-guide')).toHaveAttribute('href', '/app/short-rent/settings/house-guide?propertyId=p1');
    expect(within(screen.getByTestId('property-sheet-select')).getByRole('option', { name: 'Guida della casa' })).toBeInTheDocument();
  });

  it.each([
    ['the guest portal flag is off', ['guestportal.manage', 'property.read'], { guestPortal: false }],
    ['the user cannot manage the guest portal', ['property.read'], { guestPortal: true }],
  ])('has no house guide when %s', (_label, permissions, flags) => {
    renderSheet(permissions, flags);
    expect(screen.queryByTestId('property-sheet-house-guide')).not.toBeInTheDocument();
    expect(within(screen.getByTestId('property-sheet-select')).queryByRole('option', { name: 'Guida della casa' })).not.toBeInTheDocument();
  });
});
