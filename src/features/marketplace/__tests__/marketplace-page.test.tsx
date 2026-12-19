import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import i18n from '@/i18n/config';
import { settleDrawer } from '@/test/drawer';
import type { MarketplaceCatalogEntry, MarketplaceCatalogResponse, Property } from '@/types';
import type { CalendarOverview } from '@/types/property-ical';
import type { SupplierPicker } from '@/types/service-request';
import { MarketplaceCategoriesRedirect } from '../categories-redirect';
import { MarketplacePage } from '../marketplace-page';

const api = vi.hoisted(() => ({
  fetchMarketplaceSuppliers: vi.fn(),
  fetchSuppliersByProperty: vi.fn(),
  fetchServiceCategories: vi.fn(),
  getProperties: vi.fn(),
  getCalendarOverview: vi.fn(),
  getConnectStatus: vi.fn(),
}));
const workspace = vi.hoisted(() => ({ permissions: new Set<string>() }));
const hooks = vi.hoisted(() => ({ catalog: vi.fn(), entry: vi.fn() }));

vi.mock('@/api/service-categories.api', () => ({ fetchServiceCategories: api.fetchServiceCategories }));
vi.mock('@/api/service-requests.api', () => ({
  fetchMarketplaceSuppliers: api.fetchMarketplaceSuppliers,
  fetchSuppliersByProperty: api.fetchSuppliersByProperty,
}));
vi.mock('@/api/properties.api', () => ({ propertiesApi: { getAll: api.getProperties } }));
vi.mock('@/api/property-ical.api', () => ({ propertyIcalApi: { getCalendarOverview: api.getCalendarOverview } }));
vi.mock('@/api/connect.api', () => ({ ConnectApi: { getStatus: api.getConnectStatus } }));
vi.mock('@/queries/use-marketplace', () => ({
  useMarketplaceCatalog: (propertyId?: string) => hooks.catalog(propertyId),
  useMarketplaceEntry: (kind?: string, code?: string, propertyId?: string) => hooks.entry(kind, code, propertyId),
}));
vi.mock('@/queries/use-billing', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/queries/use-billing')>()),
  useOrgAddons: () => ({ data: [], isPending: false, isError: false, refetch: vi.fn() }),
}));
vi.mock('@/hooks/use-workspace', () => ({
  useWorkspace: () => ({
    contexts: [{ contextKey: 'short-rent' }],
    hasPermission: (context: string, permission: string) => workspace.permissions.has(`${context}:${permission}`),
  }),
}));

const PROPERTY = { id: 'prop-1', name: 'Villa Rosa', comuneIstatCode: '058091', complianceStatus: 'Active', isPaused: false } as Property;

const CLEANER = {
  orgId: 'sup-1',
  legalName: 'Pulizie Express Srl',
  categories: ['cleaning'],
  comuni: ['058091'],
  photoUrls: [],
  services: [],
} as unknown as SupplierPicker;

const CATEGORIES = ['cleaning', 'maintenance', 'plumbing'];

const feeds = (count: number): CalendarOverview => ({
  syncEveryMinutes: 15,
  staleAfterMinutes: 45,
  properties: [
    {
      propertyId: 'prop-1',
      propertyName: 'Villa Rosa',
      feeds: Array.from({ length: count }, (_, index) => ({ feedId: `f${index}`, channel: 'Airbnb', syncing: false })),
    },
  ] as CalendarOverview['properties'],
});

const ACTIVE_STRIPE = { connectedAccountId: 'acct_1', chargesEnabled: true, payoutsEnabled: true, detailsSubmitted: true, requirementsDue: [] };
const NO_STRIPE = { connectedAccountId: null, chargesEnabled: false, payoutsEnabled: false, detailsSubmitted: false, requirementsDue: [] };

const BASE = {
  logoUrl: null,
  cost: { text: null, invoicedBy: 'Unknown' },
  status: 'NotActive',
  statusScope: 'Property',
  canActivate: true,
  reason: null,
} as const;

const PORTAL: MarketplaceCatalogEntry = {
  ...BASE,
  kind: 'Channel',
  code: 'PORTAL1',
  name: 'TEST Portal',
  logoUrl: 'https://example.com/portal.png',
  benefit: 'Sell on the test portal.',
  cost: { text: '2% per booking', invoicedBy: 'ChannelManager' },
};
const ACTIVE: MarketplaceCatalogEntry = { ...BASE, kind: 'Channel', code: 'PORTAL2', name: 'TEST Active', benefit: 'Sell rooms.', status: 'Active' };
const BROKEN: MarketplaceCatalogEntry = { ...BASE, kind: 'Channel', code: 'PORTAL3', name: 'TEST Broken', benefit: 'Needs some care.', status: 'ToFix' };
const TOOL: MarketplaceCatalogEntry = { ...BASE, kind: 'Tool', code: 'TOOL1', name: 'TEST Invoicer', benefit: 'Issues invoices.' };
const CHAT: MarketplaceCatalogEntry = { ...BASE, kind: 'LicensedFunction', code: 'chat', name: 'TEST Chat', benefit: 'Talk to the guests.', status: 'Pending' };
const PRICING: MarketplaceCatalogEntry = { ...BASE, kind: 'LicensedFunction', code: 'rms', name: 'TEST Pricing', benefit: 'Sets the prices.' };
const LOCKED: MarketplaceCatalogEntry = {
  ...BASE,
  kind: 'LicensedFunction',
  code: 'rateChecker',
  name: 'TEST Checker',
  benefit: 'Checks the rates.',
  canActivate: false,
  reason: 'not_in_your_plan',
};
const CLEANERS: MarketplaceCatalogEntry = {
  ...BASE,
  kind: 'Partner',
  code: 'test-cleaners',
  name: 'TEST Cleaners',
  benefit: 'Cleaning done by someone else.',
  statusScope: 'Org',
  cost: { text: 'from 10 EUR', invoicedBy: 'Partner' },
  job: 'Cleaning',
  websiteUrl: 'https://example.com/',
  serviceCategories: ['cleaning'],
};
const CHECKIN: MarketplaceCatalogEntry = {
  ...BASE,
  kind: 'Partner',
  code: 'test-checkin',
  name: 'TEST Check-in',
  benefit: 'Welcomes the guests.',
  statusScope: 'Org',
  job: 'AccessProperty',
  websiteUrl: 'https://example.com/',
  serviceCategories: ['check-in'],
};

function catalog(options: { enabled?: boolean; connected?: boolean; partners?: MarketplaceCatalogEntry[] } = {}): MarketplaceCatalogResponse {
  return {
    octorate: { enabled: options.enabled ?? true, connected: options.connected ?? true },
    groups: [
      { id: 'salesChannels', unchangedFlow: false, entries: [PORTAL, ACTIVE, BROKEN] },
      { id: 'connectedTools', unchangedFlow: false, entries: [TOOL, { ...TOOL, code: 'TOOL2', status: 'Pending' }] },
      { id: 'channelManagerFunctions', unchangedFlow: false, entries: [CHAT, PRICING, LOCKED] },
      { id: 'homeServices', unchangedFlow: true, entries: [] },
      { id: 'partners', unchangedFlow: false, entries: options.partners ?? [CLEANERS, CHECKIN] },
    ],
  };
}

function catalogAnswer(data: MarketplaceCatalogResponse | undefined, extra: { isPending?: boolean; isError?: boolean; refetch?: () => void } = {}) {
  return { data, isPending: false, isError: false, error: null, refetch: vi.fn(), ...extra };
}

function renderAt(element: React.ReactNode, route = '/app/short-rent/marketplace') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[route]}>{element}</MemoryRouter>
      </QueryClientProvider>
    </I18nextProvider>,
  );
}

function Where() {
  return <output data-testid="where">{useLocation().search}</output>;
}

function target(testId: string) {
  const url = new URL(screen.getByTestId(testId).getAttribute('href') ?? '', 'http://localhost');
  return { path: url.pathname, params: url.searchParams };
}

beforeEach(async () => {
  vi.clearAllMocks();
  workspace.permissions = new Set(['short-rent:booking.read', 'short-rent:property.read', 'short-rent:property.write', 'short-rent:org.billing.admin']);
  hooks.catalog.mockReturnValue(catalogAnswer(catalog()));
  hooks.entry.mockReturnValue({ data: undefined, isLoading: true, isError: false, error: null, refetch: vi.fn() });
  api.getProperties.mockResolvedValue([PROPERTY]);
  api.fetchServiceCategories.mockResolvedValue(CATEGORIES);
  api.fetchMarketplaceSuppliers.mockResolvedValue({ items: [CLEANER], totalCount: 1, page: 1, pageSize: 1 });
  api.fetchSuppliersByProperty.mockResolvedValue({ items: [], totalCount: 0, page: 1, pageSize: 0 });
  api.getCalendarOverview.mockResolvedValue(feeds(2));
  api.getConnectStatus.mockResolvedValue(NO_STRIPE);
  await i18n.changeLanguage('it');
});

afterEach(async () => {
  cleanup();
  await settleDrawer();
});

describe('MarketplacePage · Scopri', () => {
  it('MarketplacePage_Scopri_ShowsTheFiveGroupsInTheOrderOfTheBrief', async () => {
    renderAt(<MarketplacePage />);

    expect(await screen.findByTestId('marketplace-category-cleaning')).toBeInTheDocument();
    await screen.findByTestId('marketplace-partners-section');
    const groups = screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent);
    expect(groups).toEqual(['Canali di vendita', 'Funzioni del tuo channel manager', 'Servizi esterni', 'Strumenti collegati', 'Servizi per la casa']);
    expect(screen.getByTestId('marketplace-group-salesChannels')).toHaveTextContent('I portali dove vendi i tuoi alloggi');
    expect(screen.getByTestId('marketplace-partners-section')).toHaveTextContent('non fornitori CasaZen');
    expect(hooks.catalog).toHaveBeenCalledWith(undefined);
    expect(api.fetchMarketplaceSuppliers).toHaveBeenCalledWith(expect.objectContaining({ accountScope: true }));
    expect(api.getProperties).not.toHaveBeenCalled();
  });

  it('keeps the benefit and inactive status visible on phones', async () => {
    renderAt(<MarketplacePage />);
    const card = within(await screen.findByTestId('marketplace-entry-Channel-PORTAL1'));
    expect(card.getByText('Sell on the test portal.')).not.toHaveClass('hidden');
    expect(card.getByTestId('marketplace-entry-Channel-PORTAL1-status')).not.toHaveClass('sr-only');
  });

  it('shows only native tools even when Octorate returns connected tools', async () => {
    renderAt(<MarketplacePage />);

    const tools = within(await screen.findByTestId('marketplace-group-connectedTools'));
    expect(tools.getByTestId('marketplace-integration-payments')).toBeInTheDocument();
    expect(tools.queryByTestId('marketplace-entry-Tool-TOOL1')).not.toBeInTheDocument();
    expect(tools.queryByTestId('marketplace-entry-Tool-TOOL2')).not.toBeInTheDocument();
  });

  it('MarketplacePage_Scopri_LegacyPropertyLink_ShowsTheAccountCatalogWithoutPropertyOrInterventionControls', async () => {
    api.getProperties.mockResolvedValue([]);
    renderAt(<MarketplacePage />, '/app/short-rent/marketplace?propertyId=old-property');

    expect(await screen.findByTestId('marketplace-entry-Channel-PORTAL1')).toBeInTheDocument();
    expect(await screen.findByTestId('marketplace-category-cleaning')).toBeInTheDocument();
    expect(screen.getByTestId('marketplace-search')).toBeInTheDocument();
    expect(screen.queryByTestId('marketplace-property-select')).not.toBeInTheDocument();
    expect(screen.queryByTestId('marketplace-request-intervention')).not.toBeInTheDocument();
    expect(hooks.catalog).toHaveBeenCalledWith(undefined);
    expect(api.getProperties).not.toHaveBeenCalled();
  });

  it('MarketplacePage_Scopri_EveryCardHasNameLogoBenefitCostAndWhereItStands', async () => {
    renderAt(<MarketplacePage />);

    const portal = await screen.findByTestId('marketplace-entry-Channel-PORTAL1');
    expect(within(portal).getByRole('heading', { level: 3 })).toHaveTextContent('TEST Portal');
    expect(within(portal).getByRole('img', { name: 'Logo di TEST Portal' })).toHaveAttribute('src', 'https://example.com/portal.png');
    expect(portal).toHaveTextContent('Sell on the test portal.');
    expect(within(portal).getByTestId('marketplace-entry-Channel-PORTAL1-cost')).toHaveTextContent('Costo: 2% per booking (fatturato dal tuo channel manager)');
    expect(within(portal).getByTestId('marketplace-entry-Channel-PORTAL1-status')).toHaveTextContent('Non attivo');
    expect(within(screen.getByTestId('marketplace-group-salesChannels')).getByTestId('marketplace-entry-Channel-PORTAL1')).toBe(portal);
  });

  it('MarketplacePage_Scopri_UnknownCost_LeavesTheCostToTheDetails', async () => {
    renderAt(<MarketplacePage />);

    await screen.findByTestId('marketplace-entry-Channel-PORTAL2-details');
    expect(screen.queryByTestId('marketplace-entry-Channel-PORTAL2-cost')).not.toBeInTheDocument();
  });

  it('MarketplacePage_Scopri_NoLogo_ShowsTheInitialsOfTheName', async () => {
    renderAt(<MarketplacePage />);

    const channel = await screen.findByTestId('marketplace-entry-Channel-PORTAL2');
    expect(within(channel).queryByRole('img')).not.toBeInTheDocument();
    expect(channel).toHaveTextContent('TA');
  });

  it('MarketplacePage_Scopri_LogoThatIsNotAnHttpsAddress_IsNotDrawn', async () => {
    const odd = { ...PORTAL, logoUrl: 'javascript:alert(1)' };
    hooks.catalog.mockReturnValue(catalogAnswer({ ...catalog(), groups: [{ id: 'salesChannels', unchangedFlow: false, entries: [odd] }] }));
    renderAt(<MarketplacePage />);

    const portal = await screen.findByTestId('marketplace-entry-Channel-PORTAL1');
    expect(within(portal).queryByRole('img')).not.toBeInTheDocument();
  });

  it('MarketplacePage_Scopri_SalesChannels_ShowTheMainOnesAndTheOthersOnlyOnRequest_NeverHidingAnActiveOne', async () => {
    const channel = (code: string, status: MarketplaceCatalogEntry['status'] = 'NotActive'): MarketplaceCatalogEntry => ({
      ...PORTAL,
      code,
      name: `TEST ${code}`,
      status,
    });
    const entries = [channel('274'), channel('142'), channel('277'), channel('518', 'Active'), channel('596')];
    hooks.catalog.mockReturnValue(catalogAnswer({ ...catalog(), groups: [{ id: 'salesChannels', unchangedFlow: false, entries }] }));
    renderAt(<MarketplacePage />);

    const group = await screen.findByTestId('marketplace-group-salesChannels');
    expect(within(group).getByTestId('marketplace-entry-Channel-142')).toBeInTheDocument();
    expect(within(group).getByTestId('marketplace-entry-Channel-274')).toBeInTheDocument();
    expect(within(group).getByTestId('marketplace-entry-Channel-518')).toBeInTheDocument();
    expect(within(group).queryByTestId('marketplace-entry-Channel-277')).not.toBeInTheDocument();

    const more = within(group).getByTestId('marketplace-group-salesChannels-show-more');
    expect(more).toHaveTextContent(i18n.t('marketplace.groups.showMore', { count: 2 }));
    fireEvent.click(more);

    expect(within(group).getByTestId('marketplace-entry-Channel-277')).toBeInTheDocument();
    expect(within(group).getByTestId('marketplace-entry-Channel-596')).toBeInTheDocument();
    expect(more).toHaveTextContent(i18n.t('marketplace.groups.showLess'));
    expect(more).toHaveAttribute('aria-expanded', 'true');
  });

  it('MarketplacePage_Scopri_StatusesAndActions_ActivateOpensTheWizard_ManageGoesToActive_FixOpensTheWizard', async () => {
    renderAt(<MarketplacePage />);
    await screen.findByTestId('marketplace-entry-Channel-PORTAL1');

    const activate = target('marketplace-entry-Channel-PORTAL1-action');
    expect(screen.getByTestId('marketplace-entry-Channel-PORTAL1-action')).toHaveTextContent('Attiva');
    expect(activate.path).toBe('/app/short-rent/marketplace/activate/channel/PORTAL1');
    expect(activate.params.has('propertyId')).toBe(false);
    expect(activate.params.get('returnTo')).toBe('/app/short-rent/marketplace');

    expect(screen.getByTestId('marketplace-entry-Channel-PORTAL2-status')).toHaveTextContent('Attivo');
    expect(screen.getByTestId('marketplace-entry-Channel-PORTAL2-action')).toHaveTextContent('Gestisci');
    expect(target('marketplace-entry-Channel-PORTAL2-action').path).toBe('/app/short-rent/marketplace/mine');
    expect(target('marketplace-entry-Channel-PORTAL2-action').params.has('propertyId')).toBe(false);

    expect(screen.getByTestId('marketplace-entry-Channel-PORTAL3-status')).toHaveTextContent('Da correggere');
    expect(screen.getByTestId('marketplace-entry-Channel-PORTAL3-action')).toHaveTextContent('Correggi');
    expect(target('marketplace-entry-Channel-PORTAL3-action').path).toBe('/app/short-rent/marketplace/activate/channel/PORTAL3');

    expect(screen.getByTestId('marketplace-entry-LicensedFunction-chat-status')).toHaveTextContent('In attesa');
    expect(screen.getByTestId('marketplace-entry-LicensedFunction-chat-action')).toHaveTextContent('Gestisci');

    expect(screen.getByTestId('marketplace-entry-LicensedFunction-rms-action')).toHaveAccessibleName(/^Prepara richiesta per /);
    expect(screen.getByTestId('marketplace-entry-Partner-test-cleaners-action')).toHaveAccessibleName('Apri sito di TEST Cleaners');
    expect(target('marketplace-entry-LicensedFunction-rms-action').path).toBe('/app/short-rent/marketplace/request/rms');
    expect(target('marketplace-entry-Partner-test-cleaners-action').path).toBe('/app/short-rent/marketplace/partners/test-cleaners/activate');
  });

  it('MarketplacePage_Scopri_CannotBeActivated_HasNoButtonAndSaysWhy', async () => {
    renderAt(<MarketplacePage />);

    const locked = await screen.findByTestId('marketplace-entry-LicensedFunction-rateChecker');
    expect(within(locked).queryByTestId('marketplace-entry-LicensedFunction-rateChecker-action')).not.toBeInTheDocument();
    expect(within(locked).getByTestId('marketplace-entry-LicensedFunction-rateChecker-reason')).toHaveTextContent('Al momento non si può attivare da qui.');
    expect(within(locked).getByRole('button', { name: 'Dettagli di TEST Checker' })).toBeInTheDocument();
  });

  it('MarketplacePage_Scopri_Details_SetsTheEntryParameterAndKeepsTheOtherOnes', async () => {
    renderAt(
      <>
        <MarketplacePage />
        <Where />
      </>,
      '/app/short-rent/marketplace?propertyId=prop-1&q=abc',
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Dettagli di TEST Portal' }));

    const params = new URLSearchParams(screen.getByTestId('where').textContent ?? '');
    expect(params.get('entry')).toBe('Channel:PORTAL1');
    expect(params.get('propertyId')).toBe('prop-1');
    expect(params.get('q')).toBe('abc');
  });

  it('MarketplacePage_Scopri_PartnersComeFromTheCatalogOnly', async () => {
    renderAt(<MarketplacePage />);

    const section = await screen.findByTestId('marketplace-partners-section');
    expect(within(section).getByTestId('marketplace-entry-Partner-test-cleaners')).toHaveTextContent('TEST Cleaners');
    expect(within(section).getByTestId('marketplace-entry-Partner-test-cleaners-cost')).toHaveTextContent('Costo: from 10 EUR (fatturato dal servizio esterno)');
    expect(within(section).getByTestId('marketplace-entry-Partner-test-checkin')).toHaveTextContent('TEST Check-in');
    expect(within(section).getAllByRole('heading', { level: 3 })).toHaveLength(2);
  });

  it('MarketplacePage_Scopri_NoPartnerInTheCatalog_SaysSo', async () => {
    hooks.catalog.mockReturnValue(catalogAnswer(catalog({ partners: [] })));
    renderAt(<MarketplacePage />);

    expect(await screen.findByTestId('marketplace-partners-empty')).toHaveTextContent('Per ora non ci sono servizi esterni da mostrare.');
    expect(within(screen.getByTestId('marketplace-partners-section')).queryAllByRole('heading', { level: 3 })).toHaveLength(0);
  });

  it('MarketplacePage_Scopri_ShowsEveryCategoryAsATileWithItsSuppliers', async () => {
    renderAt(<MarketplacePage />);

    const cleaning = await screen.findByTestId('marketplace-category-cleaning');
    expect(cleaning).toHaveTextContent('Pulizie');
    expect(cleaning).toHaveTextContent('1 fornitore');
    expect(cleaning).toHaveAttribute('href', expect.stringContaining('/app/short-rent/marketplace/categories/cleaning'));
    expect(cleaning).toHaveAttribute('href', '/app/short-rent/marketplace/categories/cleaning');
    expect(screen.getByTestId('marketplace-category-plumbing')).toHaveTextContent('Ancora nessun fornitore');
    expect(screen.queryByTestId('marketplace-no-network')).not.toBeInTheDocument();
    expect(within(screen.getByTestId('marketplace-suppliers-section')).getByTestId('marketplace-categories')).toBeInTheDocument();
  });

  it('MarketplacePage_Scopri_NoSupplierAround_SaysSoAndPointsToThePartners', async () => {
    api.fetchMarketplaceSuppliers.mockResolvedValue({ items: [], totalCount: 0, page: 1, pageSize: 0 });
    renderAt(<MarketplacePage />);

    const note = await screen.findByTestId('marketplace-no-network');
    expect(note).toHaveTextContent("Ancora nessun fornitore");
    expect(note).toHaveTextContent('Puoi consultare la sezione Servizi esterni.');
    expect(screen.getByTestId('marketplace-partners-section')).toBeInTheDocument();
  });

  it.each([
    ['TheCatalogHasNoPartner', () => catalogAnswer(catalog({ partners: [] }))],
    ['TheCatalogIsLoading', () => catalogAnswer(undefined, { isPending: true })],
    ['TheCatalogCannotBeRead', () => catalogAnswer(undefined, { isError: true })],
  ])('MarketplacePage_Scopri_NoSupplierAround_%s_DoesNotPointToPartnersThatAreNotThere', async (_name, answer) => {
    api.fetchMarketplaceSuppliers.mockResolvedValue({ items: [], totalCount: 0, page: 1, pageSize: 0 });
    hooks.catalog.mockReturnValue(answer());
    renderAt(<MarketplacePage />);

    const note = await screen.findByTestId('marketplace-no-network');
    expect(note).toHaveTextContent("Ancora nessun fornitore");
    expect(note).not.toHaveTextContent('Servizi esterni');
    expect(within(screen.getByTestId('marketplace-partners-section')).queryAllByRole('heading', { level: 3 })).toHaveLength(0);
  });

  it('MarketplacePage_Scopri_OwnIntegrations_SayWhetherTheyAreOnAndLeadToTheirPage', async () => {
    api.getConnectStatus.mockResolvedValue(ACTIVE_STRIPE);
    renderAt(<MarketplacePage />);

    const calendars = await within(await screen.findByTestId('marketplace-group-salesChannels')).findByTestId('marketplace-integration-calendars');
    await waitFor(() => expect(within(calendars).getByTestId('marketplace-integration-calendars-status')).toHaveTextContent('Attivo'));
    expect(calendars).toHaveTextContent('2 calendari collegati');
    expect(calendars.querySelector('[data-brand-logo="Airbnb"] img')).toHaveAttribute('src', '/integrations/ota/airbnb.svg');
    expect(calendars.querySelector('[data-brand-logo="Booking.com"] img')).toHaveAttribute('src', '/integrations/ota/booking-com.svg');
    expect(within(calendars).getByTestId('marketplace-integration-calendars-action')).toHaveTextContent('Gestisci');
    expect(target('marketplace-integration-calendars-action').path).toBe('/app/short-rent/channels');
    const payments = within(screen.getByTestId('marketplace-group-connectedTools')).getByTestId('marketplace-integration-payments');
    await waitFor(() => expect(within(payments).getByTestId('marketplace-integration-payments-status')).toHaveTextContent('Attivo'));
    expect(target('marketplace-integration-payments-action').path).toBe('/app/short-rent/settings/payments');
    expect(within(calendars).queryByRole('button', { name: /Dettagli/ })).not.toBeInTheDocument();
    expect(within(calendars).queryByTestId('marketplace-integration-calendars-cost')).not.toBeInTheDocument();
  });

  it('MarketplacePage_Scopri_OwnIntegrationNotConnected_OffersToSetItUp', async () => {
    api.getCalendarOverview.mockResolvedValue(feeds(0));
    renderAt(<MarketplacePage />);

    const payments = await screen.findByTestId('marketplace-integration-payments');
    await waitFor(() => expect(within(payments).getByTestId('marketplace-integration-payments-status')).toHaveTextContent('Non attivo'));
    expect(within(payments).getByTestId('marketplace-integration-payments-action')).toHaveTextContent('Attiva');
    await waitFor(() =>
      expect(within(screen.getByTestId('marketplace-integration-calendars')).getByTestId('marketplace-integration-calendars-status')).toHaveTextContent('Non attivo'),
    );
  });

  it('MarketplacePage_Scopri_UnreadableAnswers_ShowTheCardsWithoutAStateAndDoNotBreak', async () => {
    api.getCalendarOverview.mockResolvedValue('<!doctype html>' as never);
    api.getConnectStatus.mockResolvedValue('<!doctype html>' as never);
    renderAt(<MarketplacePage />);

    const calendars = await screen.findByTestId('marketplace-integration-calendars');
    await waitFor(() => expect(api.getConnectStatus).toHaveBeenCalled());
    expect(within(calendars).queryByTestId('marketplace-integration-calendars-status')).not.toBeInTheDocument();
    expect(within(screen.getByTestId('marketplace-integration-payments')).queryByTestId('marketplace-integration-payments-status')).not.toBeInTheDocument();
    expect(screen.getByTestId('marketplace-partners-section')).toBeInTheDocument();
  });

  it('MarketplacePage_Scopri_WithoutPropertyWrite_NeitherShowsNorReadsThePayments', async () => {
    workspace.permissions = new Set(['short-rent:booking.read', 'short-rent:property.read', 'short-rent:org.billing.admin']);
    renderAt(<MarketplacePage />);

    await screen.findByTestId('marketplace-integration-calendars');
    expect(screen.queryByTestId('marketplace-integration-payments')).not.toBeInTheDocument();
    expect(screen.queryByTestId('marketplace-group-connectedTools')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Strumenti collegati' })).not.toBeInTheDocument();
    expect(api.getConnectStatus).not.toHaveBeenCalled();
  });

  it('MarketplacePage_Scopri_WithoutAnyIntegrationPermission_ShowsNoOwnCardAndReadsNothing', async () => {
    workspace.permissions = new Set(['short-rent:booking.read']);
    renderAt(<MarketplacePage />);

    await screen.findByTestId('marketplace-entry-Channel-PORTAL1');
    expect(screen.queryByTestId('marketplace-integration-calendars')).not.toBeInTheDocument();
    expect(screen.queryByTestId('marketplace-integration-payments')).not.toBeInTheDocument();
    expect(api.getCalendarOverview).not.toHaveBeenCalled();
    expect(api.getConnectStatus).not.toHaveBeenCalled();
  });

  it.each([
    ['not connected', { connected: false }],
    ['not available', { enabled: false }],
  ])('MarketplacePage_Scopri_ChannelManager_%s_DependentGroupsLinkToPropertyPreparation', async (_name, state) => {
    hooks.catalog.mockReturnValue(catalogAnswer(catalog(state)));
    renderAt(<MarketplacePage />);

    await screen.findByTestId('marketplace-partners-section');
    expect(screen.queryByTestId('marketplace-octorate-off-connectedTools')).not.toBeInTheDocument();
    expect(screen.getByTestId('marketplace-integration-payments')).toBeInTheDocument();
    for (const id of ['salesChannels', 'channelManagerFunctions']) {
      const note = await screen.findByTestId(`marketplace-octorate-off-${id}`);
      expect(note).toHaveTextContent('Per vedere queste schede devi prima collegare il tuo channel manager a CasaZen.');
      const target = new URL(within(note).getByRole('link', { name: 'Apri il collegamento al tuo channel manager' }).getAttribute('href')!, location.origin);
      expect(target.pathname).toBe('/app/short-rent/activation');
      expect(target.searchParams.get('returnTo')).toBe('/app/short-rent/marketplace');
    }
    expect(screen.queryByTestId('marketplace-entry-Channel-PORTAL1')).not.toBeInTheDocument();
    expect(screen.queryByTestId('marketplace-entry-Tool-TOOL1')).not.toBeInTheDocument();
    expect(screen.queryByTestId('marketplace-entry-LicensedFunction-chat')).not.toBeInTheDocument();
    expect(await screen.findByTestId('marketplace-category-cleaning')).toBeInTheDocument();
    expect(within(screen.getByTestId('marketplace-partners-section')).getByTestId('marketplace-entry-Partner-test-cleaners')).toBeInTheDocument();
    expect(await screen.findByTestId('marketplace-integration-calendars')).toBeInTheDocument();
  });

  it('MarketplacePage_Scopri_CatalogLoading_ShowsWhatIsKnownAndWaitsForTheRest', async () => {
    hooks.catalog.mockReturnValue(catalogAnswer(undefined, { isPending: true }));
    renderAt(<MarketplacePage />);

    const channels = await screen.findByTestId('marketplace-group-salesChannels');
    expect(within(channels).getByText('Carico…')).toBeInTheDocument();
    expect(await within(channels).findByTestId('marketplace-integration-calendars')).toBeInTheDocument();
    expect(screen.queryByTestId('marketplace-entry-Channel-PORTAL1')).not.toBeInTheDocument();
    expect(screen.queryByTestId('marketplace-octorate-off-salesChannels')).not.toBeInTheDocument();
    expect(within(screen.getByTestId('marketplace-partners-section')).getByText('Carico…')).toBeInTheDocument();
  });

  it('MarketplacePage_Scopri_CatalogCannotBeRead_SaysSoWithARetry_NeverAnEmptyMarketplace', async () => {
    const refetch = vi.fn();
    hooks.catalog.mockReturnValue(catalogAnswer(undefined, { isError: true, refetch }));
    renderAt(<MarketplacePage />);

    await screen.findByTestId('marketplace-partners-section');
    expect(await screen.findAllByText('Non riesco a caricare questa parte del Marketplace.')).toHaveLength(3);
    expect(screen.queryByTestId('marketplace-partners-empty')).not.toBeInTheDocument();
    expect(await screen.findByTestId('marketplace-integration-calendars')).toBeInTheDocument();

    fireEvent.click(within(screen.getByTestId('marketplace-partners-section')).getByRole('button', { name: 'Riprova' }));

    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('MarketplacePage_Tabs_AreScopriAndAttiviOnly', async () => {
    renderAt(<MarketplacePage />);

    await screen.findByTestId('marketplace-category-cleaning');
    expect(screen.getAllByTestId('marketplace-section-discover').length).toBeGreaterThan(0);
    expect(screen.getAllByTestId('marketplace-section-mine')[0]).toHaveTextContent('Attivi');
    expect(screen.queryByTestId('marketplace-section-categories')).not.toBeInTheDocument();
    expect(screen.queryByText('Categorie')).not.toBeInTheDocument();
  });
});

describe('MarketplaceCategoriesRedirect', () => {
  it('MarketplaceCategoriesRedirect_OldAddress_OpensScopriOnTheSameProperty', async () => {
    function Scopri() {
      return <div data-testid="scopri">{useLocation().search}</div>;
    }
    renderAt(
      <Routes>
        <Route path="/app/short-rent/marketplace/categories" element={<MarketplaceCategoriesRedirect />} />
        <Route path="/app/short-rent/marketplace" element={<Scopri />} />
      </Routes>,
      '/app/short-rent/marketplace/categories?propertyId=prop-1',
    );

    expect(await screen.findByTestId('scopri')).toHaveTextContent('?propertyId=prop-1');
  });
});
