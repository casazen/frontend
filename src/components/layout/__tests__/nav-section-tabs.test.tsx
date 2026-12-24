import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import { DEFAULT_FEATURE_FLAGS, type FeatureFlags } from '@/config/feature-flags';
import { ROUTE_MANIFEST } from '@/config/route-manifest';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { WorkspaceContext, type WorkspaceContextValue } from '@/contexts/workspace-context';
import type { NavCounts } from '@/hooks/use-nav-counts';
import { NavSectionTabs } from '../nav-section-tabs';
import { PageHeader } from '../page-header';

const navCounts = vi.hoisted(() => ({ current: {} as NavCounts }));
vi.mock('@/hooks/use-nav-counts', () => ({ useNavCounts: () => navCounts.current }));
vi.mock('@/hooks/use-commercial-profile', () => import('@/test/subscribed-workspace'));
interface Options {
  hasPermission?: WorkspaceContextValue['hasPermission'];
  flags?: Partial<FeatureFlags>;
  withWorkspace?: boolean;
  children?: React.ReactNode;
}

function renderAt(path: string, { hasPermission = () => true, flags, withWorkspace = true, children = <NavSectionTabs /> }: Options = {}) {
  const workspace: WorkspaceContextValue = {
    contexts: [],
    activeContext: null,
    isReady: true,
    setActiveContext: vi.fn(),
    hasPermission,
    getDefaultRoute: () => '/app',
  };
  let ui = <MemoryRouter initialEntries={[path]}>{children}</MemoryRouter>;
  if (flags) {
    ui = (
      <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, ...flags }, isLoading: false }}>{ui}</FeatureFlagsContext.Provider>
    );
  }
  if (withWorkspace) ui = <WorkspaceContext.Provider value={workspace}>{ui}</WorkspaceContext.Provider>;
  return render(ui);
}

const tabs = (name: string) => within(screen.getByRole('navigation', { name })).getAllByRole('link');
const labelsOf = (name: string) => tabs(name).map((link) => link.textContent);

describe('NavSectionTabs (UI-04a)', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
  });

  afterEach(() => {
    cleanup();
    navCounts.current = {};
  });

  it('NavSectionTabs_EntryOfTheMenu_ShowsItsOwnPageAndThoseThatHangFromIt', () => {
    renderAt('/app/short-rent/bookings');

    const links = tabs('Sezioni di Prenotazioni');
    expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['Prenotazioni', '/app/short-rent/bookings'],
      ['Ospiti', '/app/short-rent/guests'],
      ['Recensioni', '/app/short-rent/reviews'],
    ]);
    expect(links[0]).toHaveAttribute('aria-current', 'page');
    expect(links.slice(1).every((link) => !link.hasAttribute('aria-current'))).toBe(true);
  });

  it.each([
    ['/app/short-rent/guests', 'Ospiti'],
    ['/app/short-rent/reviews', 'Recensioni'],
  ])('NavSectionTabs_PageOfTheSection_%s_HasTheSameTabsAndMarksItself_%s', (path, current) => {
    renderAt(path);

    expect(labelsOf('Sezioni di Prenotazioni')).toEqual(['Prenotazioni', 'Ospiti', 'Recensioni']);
    const open = tabs('Sezioni di Prenotazioni').filter((link) => link.getAttribute('aria-current') === 'page');
    expect(open.map((link) => link.textContent)).toEqual([current]);
  });

  it('NavSectionTabs_SectionOfThePayments_NamesTheSectionAfterItsEntry', () => {
    renderAt('/app/short-rent/fiscal');

    expect(labelsOf('Sezioni di Incassi')).toEqual(['Pagamenti', 'Report', 'Ricavi', 'Regime fiscale', 'Archivio documenti']);
  });

  it.each(['/app/long-rent/fiscal', '/app/long-rent/tenants', '/app/long-rent/deadlines', '/app/long-rent/leases'])('keeps %s free of the redundant contract-list tabs', (path) => {
    renderAt(path);
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
  });

  it('NavSectionTabs_EnglishUi_UsesTheEnglishNames', async () => {
    await i18n.changeLanguage('en');
    renderAt('/app/short-rent/guests');

    expect(labelsOf('Sections of Bookings')).toEqual(['Bookings', 'Guests', 'Reviews']);
  });

  it('NavSectionTabs_UserWhoMayNotOpenAPage_DoesNotSeeItsTab', () => {
    renderAt('/app/short-rent/payments', { hasPermission: (_ctx, permission) => permission !== 'property.write' });

    expect(labelsOf('Sezioni di Incassi')).toEqual(['Pagamenti', 'Report', 'Ricavi', 'Regime fiscale', 'Archivio documenti']);
  });

  it('NavSectionTabs_PropertiesSection_HoldsNoConfiguration', () => {
    renderAt('/app/short-rent/interventions', { flags: { otaPartnerApi: true, agencyTier: true } });

    expect(labelsOf('Sezioni di Immobili')).toEqual(['Immobili', 'Interventi', 'Attivazione']);
  });

  it.each(['/app/short-rent/channels', '/app/short-rent/trusted-suppliers', '/app/short-rent/bookings/flow'])(
    'NavSectionTabs_PageOfTheSettings_%s_LeadsBackToTheSettingsInsteadOfTabs',
    (path) => {
      renderAt(path, { flags: { otaPartnerApi: true } });

      expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Impostazioni' })).toHaveAttribute('href', '/app/short-rent/settings');
    },
  );

  it('NavSectionTabs_UserWhoMayNotOpenTheEntry_SeesNoTabs', () => {
    renderAt('/app/short-rent/fiscal', { hasPermission: (_ctx, permission) => permission !== 'payment.read' });

    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  });

  it.each(['/app/short-rent/bookings/calendar', '/app/short-rent/marketplace', '/app/short-rent/bookings/create'])(
    'NavSectionTabs_PageOutsideAnySection_%s_DrawsNothing',
    (path) => {
      const { container } = renderAt(path);

      expect(container).toBeEmptyDOMElement();
    },
  );

  it('NavSectionTabs_Cruscotto_HasTheTabsOfWhatWaitsForTheHostWithTheNamesOfThePages', () => {
    renderAt('/app/short-rent');

    expect(labelsOf('Sezioni di Cruscotto')).toEqual(['Cruscotto', 'Da fare', 'Da approvare']);
  });

  it('NavSectionTabs_Impostazioni_NamesTheTabOfThePageNotTheSection', () => {
    renderAt('/app/short-rent/settings/organization', { flags: { octorateOnboarding: true, messageAssistant: true } });

    expect(screen.getByRole('link', { name: 'Impostazioni' })).toHaveAttribute('href', '/app/short-rent/settings');
  });

  it('NavSectionTabs_StaffConsoleAndAmministrazione_HaveTabsTooAndTheSupplierAreaKeepsItsLinks', () => {
    renderAt('/app/admin/suppliers');
    expect(labelsOf('Sezioni di Fornitori')).toContain('Fornitori');
    cleanup();

    renderAt('/app/admin/compliance/tax-rates');
    expect(screen.getByRole('link', { name: 'Impostazioni' })).toHaveAttribute('href', '/app/admin/settings');
    cleanup();

    renderAt('/app/account/statements', { flags: { agencyTier: true } });
    expect(labelsOf('Sezioni di Chiusura mensile')).toEqual(['Chiusura mensile', 'Rendiconti', "Ritenute d'acconto", 'Bonifici proprietari', 'Commissioni dei canali']);
    cleanup();

    const { container } = renderAt('/app/supplier/availability');
    expect(container).toBeEmptyDOMElement();
  });

  it('NavSectionTabs_StaffConsoleOfTheMockup_TabsFollowTheMenuEntry', () => {
    const flags = { staffConsole: true, platformFiscalAutomation: true, sdiChannelChoice: true };
    renderAt('/app/admin/sdi-usage', { flags });
    expect(labelsOf('Sezioni di Fatturazione e SDI')).toEqual(['Fatture', 'Consumi SDI', 'Registro e chiusure']);
    cleanup();

    renderAt('/app/admin/property-preparation', { flags });
    expect(labelsOf('Sezioni di Processi')).toEqual(['Processi', 'Preparazione strutture']);
    cleanup();

    const { container } = renderAt('/app/admin/users', { flags });
    expect(container).toBeEmptyDOMElement();
  });

  it('NavSectionTabs_StaffConsole_ShowsTheCountOfTheEntryToo', () => {
    navCounts.current = { staffJobs: 1 };
    renderAt('/app/admin/property-preparation', { flags: { staffConsole: true }, children: <QueryClientProvider client={new QueryClient()}><NavSectionTabs /></QueryClientProvider> });
    expect(tabs('Sezioni di Processi')[0]).toHaveTextContent(/^Processi\s*1/);
    expect(tabs('Sezioni di Processi')[1]).toHaveTextContent(/^Preparazione strutture$/);
  });

  it('NavSectionTabs_NoWorkspace_ShowsEveryPageOfTheSection', () => {
    renderAt('/app/short-rent/bookings', { withWorkspace: false });

    expect(labelsOf('Sezioni di Prenotazioni')).toEqual(['Prenotazioni', 'Ospiti', 'Recensioni']);
  });

  it('NavSectionTabs_NoRouter_ShowsNothingAndDoesNotFail', () => {
    const { container } = render(<NavSectionTabs />);

    expect(container).toBeEmptyDOMElement();
  });
});

describe('PageHeader draws the tabs of its section (UI-04a)', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
  });

  afterEach(() => {
    cleanup();
  });

  it('PageHeader_PageOfASection_ShowsTheTabsRightUnderItsHead', () => {
    renderAt('/app/short-rent/guests', { children: <PageHeader title="Ospiti" description="Chi ha soggiornato" /> });

    const heading = screen.getByRole('heading', { level: 1, name: 'Ospiti' });
    const nav = screen.getByRole('navigation', { name: 'Sezioni di Prenotazioni' });
    expect(heading.compareDocumentPosition(nav) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(nav).getByRole('link', { name: 'Ospiti' })).toHaveAttribute('aria-current', 'page');
  });

  it('PageHeader_PageOfASectionWithTheTrail_ShowsTheTabsToo', () => {
    renderAt('/app/short-rent/properties', { children: <PageHeader title="Immobili" crumbs="auto" /> });

    expect(screen.getByTestId('page-header')).toBeInTheDocument();
    expect(labelsOf('Sezioni di Immobili')).toEqual(['Immobili', 'Interventi', 'Attivazione']);
  });

  it('PageHeader_PageOutsideAnySection_IsTheHeadItAlwaysWas', () => {
    renderAt('/app/short-rent/bookings/calendar', { children: <PageHeader title="Calendario" /> });

    expect(screen.getByRole('heading', { level: 1, name: 'Calendario' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  });

  it('PageHeader_NoRouter_StillRendersTheHead', () => {
    render(<PageHeader title="Ospiti" />);

    expect(screen.getByRole('heading', { level: 1, name: 'Ospiti' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  });
});

describe('every page of a section has the head that draws the tabs', () => {
  const sources = import.meta.glob<string>(['/src/**/*.tsx', '!/src/**/*.test.tsx', '!/src/**/__tests__/**'], {
    query: '?raw',
    import: 'default',
    eager: true,
  });
  const manifest = Object.values(
    import.meta.glob<string>(['/src/config/route-manifest.ts', '/src/config/onboarding-routes.ts'], { query: '?raw', import: 'default', eager: true }),
  ).join('\n');

  function componentSources(path: string): string[] {
    const start = manifest.indexOf(`path: '${path}',`);
    const block = manifest.slice(start, manifest.indexOf('\n  },', start));
    // A page behind the flag of the reports is the last import: the first one is only the switch between the two.
    const lazy = [...block.matchAll(/import\('([^']+)'\)\)\.(\w+)/g)].at(-1);
    if (!lazy) return [];
    const [, specifier, name] = lazy;
    if (name === 'default') {
      const file = `/src/${specifier.replace(/^@\//, '')}.tsx`;
      return file in sources ? [sources[file]] : [];
    }
    const definition = new RegExp(`export (?:function|const|class) ${name}\\b`);
    return Object.values(sources).filter((source) => definition.test(source));
  }

  const sectionPages = [
    ...new Set(
      ROUTE_MANIFEST.filter((entry) => entry.navParent && entry.context !== 'supplier' && !entry.permissionContext).flatMap(
        (entry) => [entry.path, entry.navParent as string],
      ),
    ),
  ];

  it('has pages to look at', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(100);
    expect(sectionPages.length).toBeGreaterThanOrEqual(25);
  });

  it('the new reports render PageHeader too', () => {
    expect(sources['/src/features/reports/suite/report-suite-layout.tsx']).toMatch(/<PageHeader\b/);
  });

  it.each(sectionPages)('%s renders PageHeader', (path) => {
    const files = componentSources(path);

    expect(files.length, `no component found for ${path}`).toBeGreaterThan(0);
    expect(files.some((source) => /<(PageHeader|ServicePageHeader|InterventionsSections|PlatformBillingHeader)\b/.test(source)),
      `${path} has no page header that renders the section tabs`).toBe(true);
  });
});
