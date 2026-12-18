import { beforeAll, describe, expect, it } from 'vitest';
import i18n from '@/i18n/config';
import type { ContextBootstrapDto } from '@/api/contexts';
import { buildSettingsCenter, searchSettings } from '../use-settings-center';
import { canonicalSettingsPath } from '../legacy-settings-redirects';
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
const allAddons = ['channels', 'direct-booking', 'compliance', 'identification', 'ai', 'operations', 'fiscal', 'revenue', 'crm'];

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

  it('lists the twelve sections in the order of the stay for a billing administrator', () => {
    const ids = center(owner).sections.map((section) => section.id);
    expect(ids).toEqual(['agency', 'properties', 'channels', 'bookings', 'guests', 'compliance', 'payments', 'owners', 'operations', 'communication', 'website', 'subscription']);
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
    expect(results[0]?.page.path).toBe('/app/settings/compliance/portals');
    expect(results[0]?.matchedSynonym).toBe('invio schedine');
    for (const term of ['campi aggiuntivi', 'distinte', 'partitari', 'turnover']) {
      expect(searchSettings(term, built, () => '').length, term).toBeGreaterThan(0);
    }
  });

  it('frames Impostazioni in the area the user works in', () => {
    expect(pickSettingsContext(['short-rent', 'account'], 'account')).toBe('short-rent');
    expect(pickSettingsContext(['account'], 'account')).toBe('account');
    expect(pickSettingsContext(['supplier'], 'supplier')).toBeNull();
  });
});

describe('legacy settings addresses', () => {
  it.each([
    ['/app/account/settings', '', '/app/settings'],
    ['/app/account/settings', '?section=company', '/app/settings/agency'],
    ['/app/account/settings', '?section=billing', '/app/settings/subscription'],
    ['/app/account/settings', '?category=reference', '/app/settings/compliance'],
    ['/app/account/settings', '?portal=alloggiati', '/app/settings/compliance/portals'],
    ['/app/short-rent/settings', '', '/app/settings'],
    ['/app/short-rent/vetrina', '', '/app/settings/website'],
    ['/app/account/billing', '', '/app/settings/subscription'],
    ['/app/short-rent/compliance/identification', '?property=p1&tab=x', '/app/settings/guests/access-codes?property=p1'],
    ['/app/short-rent/properties/p%201/edit', '', '/app/settings/properties/p%201/general'],
  ])('%s%s lands on %s', (pathname, search, expected) => {
    expect(canonicalSettingsPath(pathname, search)).toBe(expected);
  });

  it('leaves the operational pages where they are', () => {
    expect(canonicalSettingsPath('/app/short-rent/bookings', '')).toBeNull();
    expect(canonicalSettingsPath('/app/short-rent/properties/p1', '')).toBeNull();
  });
});
