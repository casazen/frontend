import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import { DEFAULT_FEATURE_FLAGS, type FeatureFlags } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { WorkspaceContext, type WorkspaceContextValue } from '@/contexts/workspace-context';
import { PageHeader } from '@/components/layout/page-header';
import { StaffSettingsFrame } from '../staff-settings-frame';
import { StaffSettingsIndex } from '../staff-settings-index';

vi.mock('@/hooks/use-commercial-profile', () => import('@/test/subscribed-workspace'));

function renderAt(path: string, children: React.ReactNode, hasPermission: WorkspaceContextValue['hasPermission'] = () => true, flags: Partial<FeatureFlags> = {}) {
  const workspace: WorkspaceContextValue = {
    contexts: [], activeContext: null, isReady: true, setActiveContext: vi.fn(), hasPermission, getDefaultRoute: () => '/app',
  };
  return render(
    <WorkspaceContext.Provider value={workspace}>
      <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, staffConsole: true, ...flags }, isLoading: false }}>
        <MemoryRouter initialEntries={[path]}>{children}</MemoryRouter>
      </FeatureFlagsContext.Provider>
    </WorkspaceContext.Provider>,
  );
}

describe('StaffSettingsFrame', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
  });
  afterEach(cleanup);

  it('StaffSettingsFrame_SettingsPage_ShowsTheTrailAndTheMenuOfTheSettings', () => {
    renderAt('/app/admin/compliance/tax-rates', <StaffSettingsFrame><PageHeader title="Imposta di soggiorno" /></StaffSettingsFrame>);

    const trail = screen.getByRole('navigation', { name: 'Percorso di navigazione' });
    expect(within(trail).getByRole('link', { name: 'Impostazioni' })).toHaveAttribute('href', '/app/admin/settings');
    expect(trail).toHaveTextContent('Tabelle normative');
    const [menu] = screen.getAllByRole('navigation', { name: 'Menu delle impostazioni' });
    expect(within(menu).getByRole('link', { name: /Imposta di soggiorno/ })).toHaveAttribute('aria-current', 'page');
    expect(within(menu).getByText('Personali')).toBeInTheDocument();
    expect(within(menu).getByRole('link', { name: /Dati normativi affitti lunghi/ })).toHaveTextContent('Solo uso interno');
  });

  it('StaffSettingsFrame_ListWithoutRoomForTheMenu_OpensTheChosenPage', () => {
    renderAt('/app/admin/compliance/tax-rates', <StaffSettingsFrame><p>Pagina</p></StaffSettingsFrame>);
    const select = screen.getByRole('combobox', { name: 'Impostazioni' });
    expect(select).toHaveValue('/app/admin/compliance/tax-rates');
    fireEvent.change(select, { target: { value: '/app/admin/compliance/istat-regions' } });
    expect(select).toHaveValue('/app/admin/compliance/istat-regions');
  });

  it('StaffSettingsFrame_PageOutsideTheSettings_IsUnchanged', () => {
    renderAt('/app/admin/users', <StaffSettingsFrame><p>Utenti</p></StaffSettingsFrame>);
    expect(screen.queryByTestId('staff-settings-frame')).not.toBeInTheDocument();
    expect(screen.getByText('Utenti')).toBeInTheDocument();
  });

  it('StaffSettingsFrame_PageTheUserMayNotOpen_IsNotInTheMenu', () => {
    renderAt('/app/admin/integrations', <StaffSettingsFrame><p>Integrazioni</p></StaffSettingsFrame>, (_ctx, permission) => permission !== 'admin.ltr.manage');
    const [menu] = screen.getAllByRole('navigation', { name: 'Menu delle impostazioni' });
    expect(within(menu).queryByRole('link', { name: /Dati normativi affitti lunghi/ })).not.toBeInTheDocument();
  });
});

describe('StaffSettingsIndex', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
  });
  afterEach(cleanup);

  it('StaffSettingsIndex_Default_ShowsTheGroupsWithTheirDescriptionsAndThePersonalPages', () => {
    renderAt('/app/admin/settings', <StaffSettingsIndex />, () => true, { platformFiscalAutomation: true, sdiSubmission: true });
    expect(screen.getByText('La configurazione della piattaforma CasaZen. Le preferenze personali stanno in Profilo.')).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 2 }).map(heading => heading.textContent)).toEqual(['Piattaforma', 'Tabelle normative', 'Personali']);
    expect(screen.getByRole('link', { name: /Guida alla console staff/ })).toHaveAttribute('href', '/app/admin/help');
  });

  it('StaffSettingsIndex_SearchBySynonym_FindsThePage', () => {
    renderAt('/app/admin/settings', <StaffSettingsIndex />, () => true, { platformFiscalAutomation: true, sdiSubmission: true });
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'aliquote' } });
    expect(screen.getAllByRole('link').map(link => link.getAttribute('href'))).toEqual(['/app/admin/compliance/tax-rates']);
  });
});
