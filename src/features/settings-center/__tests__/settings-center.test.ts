import { beforeAll, describe, expect, it } from 'vitest';
import i18n from '@/i18n/config';
import type { ContextBootstrapDto } from '@/api/contexts';
import { findSettingsPage } from '../settings-catalog';
import { buildSettingsCenter, searchPropertySheets, searchSettings, settingsPageState } from '../use-settings-center';
import { sectionTodoItems } from '../use-settings-todo';
import { administrationPathForSettings, canonicalSettingsPath } from '../legacy-settings-redirects';
import { settingsPathOutsideHub } from '../settings-access';
import { pickSettingsContext } from '../settings-context';

const context = (contextKey: ContextBootstrapDto['contextKey'], roleKey: string): ContextBootstrapDto => ({
  contextKey,
  roleKey,
  displayName: contextKey,
  permissions: [],
  defaultRoute: `/app/${contextKey}`,
});

const owner = [context('short-rent', 'property_owner'), context('account', 'org_owner'), context('long-rent', 'long_term_landlord')];
const staff = [context('short-rent', 'property_staff')];
const allAddons = ['channels', 'direct-booking', 'compliance', 'identification', 'ai', 'operations', 'fiscal', 'pricing', 'revenue', 'crm'];

function center(contexts: ContextBootstrapDto[], addons: string[] = allAddons, flags: Record<string, boolean> = { unifiedNavigation: true, stayJourney: true, agencyTier: true, ownerSettlementRules: true }) {
  return buildSettingsCenter(i18n.t.bind(i18n), {
    contexts,
    hasPermission: () => true,
    flags,
    profile: { workspaceSubscriptionActive: true, commercialEnabledAddons: addons },
  });
}

const allPaths = (built: ReturnType<typeof center>) => built.sections.flatMap((section) => section.pages.map((page) => page.path));

describe('settings center', () => {
  beforeAll(async () => {
    await i18n.changeLanguage('it');
  });

  it('lists the eleven sections in the order of the stay for a billing administrator', () => {
    const ids = center(owner).sections.map((section) => section.id);
    expect(ids).toEqual(['agency', 'properties', 'channels', 'bookings', 'guests', 'compliance', 'payments', 'owners', 'operations', 'communication', 'website']);
  });

  it('holds only settings: the pages of Amministrazione are links, never pages of Impostazioni', () => {
    const built = center(owner);
    const paths = allPaths(built);
    for (const moved of ['/app/settings/agency/people', '/app/settings/agency/roles', '/app/settings/agency/property-access', '/app/settings/agency/activity', '/app/settings/properties', '/app/settings/subscription', '/app/settings/subscription/referrals']) {
      expect(paths).not.toContain(moved);
    }
    expect(paths.filter((path) => path.startsWith('/app/account/'))).toEqual([]);
    expect(built.sections.find((section) => section.id === 'agency')?.pages.map((page) => page.path)).toEqual(['/app/settings/agency', '/app/settings/agency/privacy']);
    expect(built.sections.find((section) => section.id === 'agency')?.administration?.path).toBe('/app/account/people');
    const properties = built.sections.find((section) => section.id === 'properties');
    expect(properties?.pages).toEqual([]);
    expect(properties?.administration?.path).toBe('/app/account/properties');
    expect(built.administration.map((link) => link.path)).toEqual(['/app/account/people', '/app/account/properties', '/app/account/people/activities', '/app/account/billing']);
  });

  it('links the pages of Amministrazione only for who may open them', () => {
    expect(center(owner, allAddons, { unifiedNavigation: true, fiscalDocumentIssuance: true, agencyTier: true }).administration.map((link) => link.def.id))
      .toEqual(['people', 'properties', 'activity', 'subscription']);
    expect(center(staff).administration).toEqual([]);
    expect(center(staff).sections.find((section) => section.id === 'properties')).toBeUndefined();
  });

  it('opens the booking site at its own address, as a work page of short rent', () => {
    const website = center(owner).sections.find((section) => section.id === 'website');
    expect(website?.pages[0]?.path).toBe('/app/short-rent/vetrina');
  });

  it('lists the house guide among the guests and finds it by its words', () => {
    const built = center(owner, allAddons, { unifiedNavigation: true, guestPortal: true });
    expect(allPaths(built)).toContain('/app/settings/guests/house-guide');
    expect(allPaths(center(owner, allAddons, { unifiedNavigation: true, guestPortal: false }))).not.toContain('/app/settings/guests/house-guide');
    for (const term of ['guida della casa', 'guida', 'wifi', 'istruzioni']) {
      expect(searchSettings(term, built, () => '').map((result) => result.path), term).toContain('/app/settings/guests/house-guide');
    }
  });

  it('lists the guest extras with the guest portal and finds them by their words', () => {
    const built = center(owner, allAddons, { unifiedNavigation: true, guestPortal: true });
    expect(allPaths(built)).toContain('/app/settings/guests/extras');
    expect(allPaths(center(owner, allAddons, { unifiedNavigation: true, guestPortal: false }))).not.toContain('/app/settings/guests/extras');
    expect(allPaths(center(staff, allAddons, { unifiedNavigation: true, guestPortal: true }))).not.toContain('/app/settings/guests/extras');
    for (const term of ['extra', 'colazione', 'transfer']) {
      expect(searchSettings(term, built, () => '').map((result) => result.path), term).toContain('/app/settings/guests/extras');
    }
  });

  it('puts «Agenti AI» in the place of «Routine AI» with the engine on, and finds it by the old words', () => {
    const flags = { unifiedNavigation: true, routines: true };
    const operations = (built: ReturnType<typeof center>) => built.sections.find((section) => section.id === 'operations')?.pages.map((page) => page.def.id);
    const before = center(owner, allAddons, flags);
    const after = center(owner, allAddons, { ...flags, agentEngine: true });
    expect(operations(before)).toContain('operations.routines');
    expect(operations(before)).not.toContain('operations.agents');
    expect(operations(after)).toEqual([...(operations(before) ?? []).filter((id) => id !== 'operations.routines'), 'operations.agents']);
    const found = (term: string, built: ReturnType<typeof center>) => searchSettings(term, built, () => '').map((result) => result.path);
    for (const term of ['routine', 'automazioni', 'automatismi', 'agenti', 'script', 'webhook']) expect(found(term, after), term).toContain('/app/settings/operations/agents');
    const withSites = center(owner, allAddons, { ...flags, agentEngine: true, agentBrowser: true });
    for (const term of ['SPID', 'portali']) {
      expect(found(term, after), term).not.toContain('/app/settings/operations/agents');
      expect(found(term, withSites), term).toContain('/app/settings/operations/agents');
    }
  });

  it('moves the pages of «Agenti AI» into Impostazioni with their flow, their job and their tab', () => {
    const contexts = ['short-rent', 'account'] as const;
    expect(canonicalSettingsPath('/app/short-rent/settings/agents', '?tab=runs', [...contexts])).toBe('/app/settings/operations/agents?tab=runs');
    expect(canonicalSettingsPath('/app/short-rent/settings/agents/flows/flow-1', '', [...contexts])).toBe('/app/settings/operations/agents/flows/flow-1');
    expect(settingsPathOutsideHub('/app/settings/operations/agents/runs/run-1', '', 'short-rent')).toBe('/app/short-rent/settings/agents/runs/run-1');
  });

  it('has «Integrazioni» only when an assistant can be connected, and finds it by the names people know', () => {
    const flags = { unifiedNavigation: true, agentEngine: true };
    const path = '/app/settings/integrations/assistant';
    const built = center(owner, allAddons, { ...flags, agentMcp: true });
    expect(center(owner, allAddons, flags).sections.map((section) => section.id)).not.toContain('integrations');
    expect(built.sections.at(-1)?.id).toBe('integrations');
    expect(built.sections.at(-1)?.pages.map((page) => page.path)).toEqual([path]);
    for (const term of ['Claude', 'chatgpt', 'MCP', 'connettore', 'integrazioni']) {
      expect(searchSettings(term, built, (id) => i18n.t(`settingsCenter.sections.${id}.title`)).map((result) => result.path), term).toContain(path);
    }
    expect(canonicalSettingsPath('/app/short-rent/settings/connected-assistant', '', ['short-rent', 'account'])).toBe(path);
    expect(settingsPathOutsideHub(path, '', 'short-rent', ['short-rent'])).toBe('/app/short-rent/settings/connected-assistant');
  });

  it('lists groups and codes among the properties with the compact planner', () => {
    const built = center(owner, allAddons, { unifiedNavigation: true, plannerCompact: true });
    expect(allPaths(built)).toContain('/app/settings/properties/groups');
    expect(allPaths(center(owner, allAddons, { unifiedNavigation: true, plannerCompact: false }))).not.toContain('/app/settings/properties/groups');
    expect(searchSettings('codice breve', built, () => '').map((result) => result.path)).toContain('/app/settings/properties/groups');
  });

  it('lists the agency defaults among the properties with the general details', () => {
    const built = center(owner, allAddons, { unifiedNavigation: true, propertyGeneralDetails: true });
    expect(allPaths(built)).toContain('/app/settings/properties/defaults');
    expect(allPaths(center(owner, allAddons, { unifiedNavigation: true, propertyGeneralDetails: false }))).not.toContain('/app/settings/properties/defaults');
    expect(allPaths(center(staff, allAddons, { unifiedNavigation: true, propertyGeneralDetails: true }))).not.toContain('/app/settings/properties/defaults');
    expect(searchSettings('arrivo tardi', built, () => '').map((result) => result.path)).toContain('/app/settings/properties/defaults');
  });

  describe('the revenue strategy', () => {
    const path = '/app/settings/bookings/revenue-strategy';
    const flags = { unifiedNavigation: true, bookingFlow: true, propertyStartingValues: true, revenueStrategy: true, bookingLabels: true };

    it('is between the prices and the labels, and answers the words of a revenue manager', () => {
      const built = center(owner, allAddons, flags);
      const bookings = built.sections.find((section) => section.id === 'bookings')?.pages.map((page) => page.def.slug);
      expect(bookings?.slice(-3)).toEqual(['pricing', 'revenue-strategy', 'labels']);
      for (const term of ['revenue', 'revenue manager', 'prezzo minimo', 'prezzo massimo', 'occupazione', 'stagioni', 'eventi', 'fiera', 'ultimo minuto', 'last minute', 'sconto massimo', 'soggiorno minimo']) {
        expect(searchSettings(term, built, () => '').map((result) => result.path), term).toContain(path);
      }
    });

    it('is only for the administrators, with its flag on and the right to change the properties', () => {
      expect(allPaths(center(owner, allAddons, { ...flags, revenueStrategy: false }))).not.toContain(path);
      const forStaff = center(staff, [], flags);
      expect([...allPaths(forStaff), ...forStaff.notIncluded.map((page) => page.path)]).not.toContain(path);
      const page = findSettingsPage('bookings', 'revenue-strategy')!;
      const profile = { workspaceSubscriptionActive: true, commercialEnabledAddons: allAddons };
      expect(settingsPageState(page, { contexts: owner, hasPermission: (_, permission) => permission !== 'property.write', flags, profile })).toBeNull();
    });

    it('is listed as not included without the AI module', () => {
      const built = center(owner, allAddons.filter((module) => module !== 'ai'), flags);
      expect(allPaths(built)).not.toContain(path);
      expect(built.notIncluded.find((page) => page.path === path)?.module).toBe('ai');
    });
  });

  it('never shows a long-rent page to a customer', () => {
    expect(allPaths(center(owner)).some((path) => path.includes('long-rent'))).toBe(false);
  });

  it('hides the pages of the organization from who is not a billing administrator', () => {
    const paths = allPaths(center(staff));
    expect(paths).not.toContain('/app/settings/agency');
    expect(paths).not.toContain('/app/settings/guests/journey');
    expect(center(staff).notIncluded).toEqual([]);
  });

  it('lists a page of a module outside the plan as not included, only for billing administrators', () => {
    const built = center(owner, allAddons.filter((module) => module !== 'compliance'));
    expect(built.notIncluded.map((page) => page.path)).toContain('/app/settings/compliance/portals');
    expect(allPaths(built)).not.toContain('/app/settings/compliance/portals');
  });

  it('hides the pages behind a flag that is off', () => {
    expect(allPaths(center(owner, allAddons, { unifiedNavigation: true, stayJourney: false, agencyTier: true }))).not.toContain('/app/settings/guests/journey');
  });

  it('finds a page by a word of the previous software and says so', () => {
    const built = center(owner);
    const results = searchSettings('invio schedine', built, (id) => i18n.t(`settingsCenter.sections.${id}.title`));
    expect(results[0]?.path).toBe('/app/settings/compliance/portals');
    expect(results[0]?.matchedSynonym).toBe('invio schedine');
    for (const term of ['campi aggiuntivi', 'distinte', 'partitari', 'turnover']) {
      expect(searchSettings(term, built, () => '').length, term).toBeGreaterThan(0);
    }
  });

  it('finds a page of Amministrazione under Amministrazione', () => {
    const [result] = searchSettings('campi aggiuntivi', center(owner), () => '', 'Amministrazione');
    expect([result?.path, result?.place, result?.matchedSynonym]).toEqual(['/app/account/properties', 'Amministrazione', 'campi aggiuntivi']);
  });

  it('picks the area the user works in', () => {
    expect(pickSettingsContext(['short-rent', 'account'], 'account')).toBe('account');
    expect(pickSettingsContext(['account'], 'account')).toBe('account');
    expect(pickSettingsContext(['supplier'], 'supplier')).toBeNull();
  });
});

describe('legacy settings addresses', () => {
  it.each([
    ['/app/account/settings', '', '/app/settings'],
    ['/app/account/settings', '?section=company', '/app/settings/agency'],
    ['/app/account/settings', '?section=billing', '/app/account/billing'],
    ['/app/account/settings', '?category=reference', '/app/settings/compliance'],
    ['/app/account/settings', '?portal=alloggiati', '/app/settings/compliance/portals'],
    ['/app/short-rent/settings', '', '/app/settings'],
    ['/app/short-rent/settings/invitations', '', '/app/account/billing/referrals'],
    ['/app/short-rent/compliance/identification', '?property=p1&tab=x', '/app/settings/guests/access-codes?property=p1'],
    ['/app/short-rent/properties/p%201/edit', '', '/app/settings/properties/p%201/general'],
    ['/app/short-rent/settings/organization', '', '/app/settings/agency'],
    ['/app/short-rent/ota/create', '', '/app/settings/channels/ota?new=1'],
  ])('%s%s lands on %s', (pathname, search, expected) => {
    expect(canonicalSettingsPath(pathname, search, ['short-rent', 'account'])).toBe(expected);
  });

  it.each([
    '/app/short-rent/bookings',
    '/app/short-rent/properties/p1',
    '/app/short-rent/vetrina',
    '/app/account/people',
    '/app/account/people/roles',
    '/app/account/people/activities',
    '/app/account/properties',
    '/app/account/billing',
  ])('leaves the page %s where it is', (pathname) => {
    expect(canonicalSettingsPath(pathname, '', ['short-rent', 'account'])).toBeNull();
  });

  it('keeps the pages of the administration in the work area for who has no administration', () => {
    expect(canonicalSettingsPath('/app/short-rent/settings/invitations', '', ['short-rent'])).toBeNull();
    expect(canonicalSettingsPath('/app/short-rent/settings', '?section=billing', ['short-rent'])).toBe('/app/settings');
  });
});

describe('old addresses of Impostazioni of the pages of Amministrazione', () => {
  it.each([
    ['/app/settings/agency/people', '', '/app/account/people'],
    ['/app/settings/people', '', '/app/account/people'],
    ['/app/settings/agency/roles', '', '/app/account/people/roles'],
    ['/app/settings/roles', '', '/app/account/people/roles'],
    ['/app/settings/agency/property-access', '', '/app/account/properties'],
    ['/app/settings/agency/activity', '', '/app/account/people/activities'],
    ['/app/settings/activity', '', '/app/account/people/activities'],
    ['/app/settings/properties', '', '/app/account/properties'],
    ['/app/settings/properties/', '', '/app/account/properties'],
    ['/app/settings/subscription', '?checkout=success', '/app/account/billing/plan?checkout=success'],
    ['/app/settings/subscription/referrals', '', '/app/account/billing/referrals'],
  ])('%s%s lands on %s', (pathname, search, expected) => {
    expect(administrationPathForSettings(pathname, search, ['short-rent', 'account'])).toBe(expected);
  });

  it('leaves the settings and the property sheets in Impostazioni', () => {
    for (const path of ['/app/settings', '/app/settings/agency', '/app/settings/agency/privacy', '/app/settings/properties/p1/general', '/app/settings/guests/house-guide']) {
      expect(administrationPathForSettings(path, '', ['short-rent', 'account']), path).toBeNull();
    }
  });

  it('sends the list of the properties to the work area where there is no administration, as in the demo', () => {
    expect(administrationPathForSettings('/app/settings/properties', '', ['short-rent'])).toBe('/app/short-rent/properties');
    expect(administrationPathForSettings('/app/settings/agency/people', '', ['short-rent'])).toBeNull();
  });
});

describe('pages of the properties in the search', () => {
  const properties = [{ id: 'p1', name: 'Villa Ulivo TEST', shortCode: 'VUL' }, { id: 'p2', name: 'Casa Glicine TEST', shortCode: 'CGL' }];
  const labels = { place: 'Immobili e annunci', title: (property: string, section: string) => `${property} › ${section}` };
  const sheetTitle = (slug: string) => i18n.t(`propertySheet.sections.${slug.replace(/-/g, '_')}`);

  beforeAll(async () => {
    await i18n.changeLanguage('it');
  });

  it('finds a property by its name or short code and opens its sheet', () => {
    const results = searchPropertySheets('vul', properties, sheetTitle, [], labels);
    expect(results.map((result) => [result.title, result.path])).toEqual([['Villa Ulivo TEST › Generale', '/app/settings/properties/p1/general']]);
  });

  it('adds the compliance of each property when the agency results match the compliance', () => {
    const built = center(owner);
    const found = searchSettings('invio schedine', built, (id) => i18n.t(`settingsCenter.sections.${id}.title`));
    const results = searchPropertySheets('invio schedine', properties, sheetTitle, found, labels);
    expect(results.map((result) => result.path)).toEqual(['/app/settings/properties/p1/compliance', '/app/settings/properties/p2/compliance']);
    expect(results[0].title).toBe('Villa Ulivo TEST › Adempimenti');
  });
});

describe('what is still to complete', () => {
  beforeAll(async () => {
    await i18n.changeLanguage('it');
  });

  it('explains the codes of the sections and leaves out what it cannot fix', () => {
    const items = sectionTodoItems(i18n.t.bind(i18n), [
      { key: 'compliance', module: 'compliance', state: 'Active', toComplete: ['cin', 'alloggiati_credentials', 'later_code'], canEdit: true },
      { key: 'properties', module: null, state: 'Active', toComplete: ['description'], canEdit: true },
    ], (id) => id !== 'compliance.portals');
    expect(items.map((item) => [item.id, item.to, item.where])).toEqual([
      ['cin', '/app/settings/compliance/cin', 'Adempimenti › CIN'],
      ['descriptions', '/app/account/properties', 'Amministrazione › Immobili'],
    ]);
  });
});
