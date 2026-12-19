import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import type { ContextBootstrapDto } from '@/api/contexts';
import type { OrgOverview } from '@/types/org-team.types';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { AccountHomePage } from '../account-home-page';

vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: vi.fn() }));
vi.mock('@/queries/use-users', () => ({ useCurrentUser: () => ({ org: { name: 'Agenzia TEST' } }) }));
vi.mock('@/queries/use-billing', () => ({ useOpenBillingPortal: () => ({ mutate: vi.fn(), isPending: false }) }));
vi.mock('@/queries/use-org-team', () => ({ useOrgOverview: vi.fn(), useOrgMembers: () => ({ data: { items: [] }, isPending: false, isError: false }) }));

import { useWorkspace } from '@/hooks/use-workspace';
import { useOrgOverview } from '@/queries/use-org-team';

function context(contextKey: ContextBootstrapDto['contextKey'], roleKey: string): ContextBootstrapDto {
  return { contextKey, displayName: contextKey, roleKey, permissions: [], defaultRoute: `/app/${contextKey}` };
}

function arrange(overview: OrgOverview, { admin = true, details = false }: { admin?: boolean; details?: boolean } = {}) {
  vi.mocked(useWorkspace).mockReturnValue({
    contexts: [context('account', admin ? 'org_owner' : 'org_manager'), context('short-rent', admin ? 'property_owner' : 'property_manager')],
    activeContext: 'account',
    isReady: true,
    setActiveContext: vi.fn(),
    hasPermission: (_context: string, permission: string) => admin || permission !== 'org.settings.manage',
    getDefaultRoute: (key: string) => `/app/${key}`,
  } as unknown as ReturnType<typeof useWorkspace>);
  vi.mocked(useOrgOverview).mockReturnValue({ data: overview, isError: false } as unknown as ReturnType<typeof useOrgOverview>);
  return render(
    <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, orgOverviewDetails: details }, isLoading: false }}>
      <MemoryRouter>
        <AccountHomePage />
      </MemoryRouter>
    </FeatureFlagsContext.Provider>,
  );
}

const linkTo = (name: RegExp) => screen.getByRole('link', { name }).getAttribute('href');

describe('AccountHomePage', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await i18n.changeLanguage('it');
  });
  afterEach(() => cleanup());

  it('AccountHomePage_AlloggiatiCredentialsMissing_LeadsTheAdminToThePortalsSettings', () => {
    arrange({ standing: 'ok', alloggiati: { propertiesWithoutCredentials: 2 } });

    expect(screen.getByText('Alloggiati Web: mancano le credenziali di 2 immobili')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Configura' })).toHaveAttribute('href', '/app/account/settings?portal=alloggiati');
  });

  it('AccountHomePage_AlloggiatiCredentialsMissingForAManager_LeadsToTheCompliancePage', () => {
    arrange({ standing: 'ok', alloggiati: { propertiesWithoutCredentials: 1 } }, { admin: false });

    expect(screen.getAllByRole('link').map((link) => link.getAttribute('href'))).toContain('/app/short-rent/compliance');
    expect(screen.queryByRole('link', { name: 'Configura' })).not.toBeInTheDocument();
  });

  it('AccountHomePage_Shortcuts_LeadToTheRealPagesOfIntegrationsAndSecurity', () => {
    arrange({ standing: 'ok' });

    const shortcuts = within(screen.getByRole('navigation', { name: 'Scorciatoie' }));
    expect(shortcuts.getAllByRole('link')).toHaveLength(4);
    expect(linkTo(/Integrazioni/)).toBe('/app/account/settings?category=channels');
    expect(linkTo(/Sicurezza dell'account/)).toBe('/app/account/profile');
    expect(linkTo(/Organizzazione/)).toBe('/app/account/settings?section=company');
  });

  it('AccountHomePage_ShortcutsForAManager_LeaveOutWhatOnlyTheAdminConfigures', () => {
    arrange({ standing: 'ok' }, { admin: false });

    const shortcuts = within(screen.getByRole('navigation', { name: 'Scorciatoie' }));
    expect(shortcuts.getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual(['/app/account/profile', '/app/account/profile']);
  });

  describe('with the details behind the counts', () => {
    const overview: OrgOverview = {
      standing: 'attention',
      properties: { total: 7, short: 6, long: 1, toComplete: 2 },
      alloggiati: { propertiesWithoutCredentials: 2 },
      details: {
        renewal: { currentPeriodEnd: '2026-12-15T00:00:00Z', paymentFailedAt: '2026-12-15T09:00:00Z', payBy: '2026-12-22T09:00:00Z' },
        propertiesToComplete: [{ propertyId: 'p1', shortCode: 'TOR', name: 'Torretta', missing: ['activation_cin_missing', 'activation_documents_missing'] }],
        propertiesWithoutAlloggiati: [
          { propertyId: 'p2', shortCode: 'BLR', name: 'Baita Larice' },
          { propertyId: 'p3', shortCode: 'LIM', name: 'Limonaia' },
        ],
      },
    };

    it('AccountHomePage_WithTheFlag_SaysTheDatesOfTheRenewalAndNamesTheProperties', () => {
      arrange(overview, { details: true });

      expect(screen.getByText('Il rinnovo del 15/12 non è andato a buon fine: aggiorna il metodo di pagamento entro il 22/12.')).toBeInTheDocument();
      expect(screen.getAllByTestId('home-item-properties-line').map((line) => line.textContent)).toEqual(['TOR Torretta · mancano CIN e documenti', 'e altro 1']);
      expect(screen.getByTestId('home-item-alloggiati-line')).toHaveTextContent('BLR · LIM');
    });

    it('AccountHomePage_WithoutTheFlag_KeepsTheCountsOnly', () => {
      arrange(overview);

      expect(screen.getByText(i18n.t('account.home.items.billing.body'))).toBeInTheDocument();
      expect(screen.queryByTestId('home-item-properties-line')).toBeNull();
    });
  });
});
