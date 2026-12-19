import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import type { ContextBootstrapDto } from '@/api/contexts';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { WorkspaceContext, type WorkspaceContextValue } from '@/contexts/workspace-context';
import { SettingsHubPage } from '../settings-hub-page';
import { SettingsFrame } from '../settings-section-page';
import { buildSettingsCenter } from '../use-settings-center';

vi.mock('../use-settings-todo', () => ({ useSettingsTodo: () => ({ items: [] }) }));
vi.mock('@/queries/use-properties', () => ({ useProperties: () => ({ data: [{ id: 'p1', name: 'Villa Ulivo TEST', shortCode: 'VUL' }] }) }));
vi.mock('../workspace-view-link', () => ({ WorkspaceViewLink: () => null }));
vi.mock('@/components/layout/page-header', () => ({ PageHeader: ({ title }: { title: string }) => <h1>{title}</h1> }));

const context = (contextKey: ContextBootstrapDto['contextKey'], roleKey: string): ContextBootstrapDto => ({
  contextKey,
  roleKey,
  displayName: contextKey,
  permissions: [],
  defaultRoute: `/app/${contextKey}`,
});

const admin = [context('short-rent', 'property_owner'), context('account', 'org_owner')];
const flags = { ...DEFAULT_FEATURE_FLAGS, unifiedNavigation: true, guestPortal: true, agencyTier: true };
const profile = { workspaceSubscriptionActive: true, commercialEnabledAddons: ['channels', 'direct-booking', 'compliance', 'crm'] };

function renderHub() {
  const client = new QueryClient();
  client.setQueryData(['me'], profile);
  const workspace: WorkspaceContextValue = {
    contexts: admin,
    activeContext: 'account',
    isReady: true,
    setActiveContext: () => undefined,
    hasPermission: () => true,
    getDefaultRoute: (key) => `/app/${key}`,
  };
  return render(
    <WorkspaceContext.Provider value={workspace}>
      <FeatureFlagsContext.Provider value={{ flags, isLoading: false }}>
        <QueryClientProvider client={client}>
          <MemoryRouter initialEntries={['/app/settings']}><SettingsHubPage /></MemoryRouter>
        </QueryClientProvider>
      </FeatureFlagsContext.Provider>
    </WorkspaceContext.Provider>,
  );
}

beforeAll(async () => {
  await i18n.changeLanguage('it');
});
afterEach(() => cleanup());

describe('SettingsHubPage', () => {
  it('keeps only the settings of the agency, with a line to Amministrazione › Persone', () => {
    renderHub();
    const agency = within(screen.getByTestId('settings-section-agency'));
    expect(agency.getByRole('heading', { name: 'Agenzia' })).toBeInTheDocument();
    expect(agency.getByRole('link', { name: 'Dati dell\'agenzia' })).toHaveAttribute('href', '/app/settings/agency');
    expect(agency.queryByRole('link', { name: 'Persone' })).not.toBeInTheDocument();
    expect(agency.getByRole('link', { name: 'Amministrazione › Persone' })).toHaveAttribute('href', '/app/account/people');
  });

  it('points to the list of the properties in Amministrazione and to the house guide', () => {
    renderHub();
    const properties = within(screen.getByTestId('settings-section-properties'));
    expect(properties.getByRole('link', { name: 'Amministrazione › Immobili' })).toHaveAttribute('href', '/app/account/properties');
    expect(properties.getByTestId('settings-properties-house-guide')).toHaveAttribute('href', '/app/settings/guests/house-guide');
    expect(properties.queryByRole('link', { name: 'Immobili e annunci' })).not.toBeInTheDocument();
  });

  it('has no subscription section and lists the pages of Amministrazione in their own strip', () => {
    renderHub();
    expect(screen.queryByTestId('settings-section-subscription')).not.toBeInTheDocument();
    const strip = within(screen.getByTestId('settings-administration'));
    expect(strip.getByRole('heading', { name: 'Pagine in Amministrazione' })).toBeInTheDocument();
    expect(strip.getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual([
      '/app/account/people', '/app/account/properties', '/app/account/people/activities', '/app/account/billing',
    ]);
  });

  it('finds a page of Amministrazione by the words of the previous software, and says where it is', () => {
    renderHub();
    fireEvent.change(screen.getByTestId('settings-search'), { target: { value: 'campi aggiuntivi' } });
    const results = within(screen.getByTestId('settings-search-results'));
    const link = results.getByRole('link', { name: /Immobili/ });
    expect(link).toHaveAttribute('href', '/app/account/properties');
    expect(link).toHaveTextContent('Amministrazione');
  });

  it('finds the sheet of a property and suggests the words of other software when nothing is found', () => {
    renderHub();
    fireEvent.change(screen.getByTestId('settings-search'), { target: { value: 'ulivo' } });
    expect(within(screen.getByTestId('settings-search-results')).getByRole('link', { name: /Villa Ulivo TEST › Generale/ }))
      .toHaveAttribute('href', '/app/settings/properties/p1/general');
    fireEvent.change(screen.getByTestId('settings-search'), { target: { value: 'zzzz' } });
    expect(screen.getByTestId('settings-search-empty')).toHaveTextContent('Nessun risultato? Prova «campi aggiuntivi»');
  });
});

describe('SettingsFrame', () => {
  it('ends the menu of the section with the line to its page in Amministrazione', () => {
    const center = buildSettingsCenter(i18n.t.bind(i18n), { contexts: admin, hasPermission: () => true, flags, profile });
    const agency = center.sections.find((section) => section.id === 'agency')!;
    render(
      <MemoryRouter>
        <SettingsFrame sectionTitle={agency.title} pages={agency.pages} current={agency.pages[0]} administration={agency.administration} onChoose={() => undefined}>
          <p>page</p>
        </SettingsFrame>
      </MemoryRouter>,
    );
    const menu = within(screen.getByTestId('settings-section-menu'));
    expect(menu.getByRole('link', { name: 'Amministrazione › Persone' })).toHaveAttribute('href', '/app/account/people');
    expect(menu.queryByRole('link', { name: 'Persone' })).not.toBeInTheDocument();
  });
});
