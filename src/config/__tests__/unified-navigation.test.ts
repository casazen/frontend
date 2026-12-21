import { describe, expect, it } from 'vitest';
import {
  MAX_PRIMARY_NAV_ENTRIES,
  ROUTE_MANIFEST,
  getContextNav,
  getFooterNavEntries,
  getNavMatchEntries,
  getNavSection,
  getPrimaryNavEntries,
  getManifestEntry,
  getVisibleNavEntries,
  hasEntryPermission,
  navManifest,
  type AppContextKey,
  type PermissionPredicate,
} from '../route-manifest';
import { SETTINGS_ROOT, shortRentPathOf } from '../unified-navigation';
import { DEFAULT_FEATURE_FLAGS, type FeatureFlags } from '../feature-flags';
import { ORG_BILLING_ADMIN_PERMISSION } from '@/lib/org-billing-admin';
import { resolveActiveNavEntry } from '@/lib/nav-active';

const CONTEXTS: AppContextKey[] = ['short-rent', 'long-rent', 'account', 'supplier', 'admin'];
const CHECK_INS = '/app/short-rent/check-ins';
const GUESTS = '/app/short-rent/guests';
const CRM = '/app/short-rent/crm/guests';
const MERGE = '/app/short-rent/crm/merge';
const CONSENTS = '/app/short-rent/crm/consents';
const REVENUE = '/app/short-rent/payments/revenue';
const REPORTS = '/app/short-rent/reports';
const REFERRALS = '/app/account/billing/referrals';
const GUEST_REQUESTS = '/app/short-rent/guest-requests';
// The menu of Affitti lunghi (board 130): pages that were reached only from the pages become entries, for the same people.
const LONG_RENT_MENU = [
  '/app/long-rent', '/app/long-rent/deadlines', '/app/long-rent/rents', '/app/long-rent/leases', '/app/long-rent/tenants',
  '/app/long-rent/properties', '/app/long-rent/service-requests', '/app/long-rent/payments', '/app/long-rent/fiscal',
];
const longRentMenuFor = (hasPermission: PermissionPredicate) =>
  LONG_RENT_MENU.filter((path) => {
    const entry = getManifestEntry(path);
    return entry !== undefined && hasEntryPermission(entry, hasPermission);
  });
const OWNER_SETTINGS = ['/app/account/channel-commissions', '/app/account/owner-settlement', '/app/account/settlement-companies'];

const only = (...granted: string[]): PermissionPredicate => (_ctx, permission) => granted.includes(permission);
const without = (...denied: string[]): PermissionPredicate => (_ctx, permission) => !denied.includes(permission);

const ROLES: [string, PermissionPredicate][] = [
  ['agency admin', () => true],
  ['member without administration', without(ORG_BILLING_ADMIN_PERMISSION, 'org.settings.manage', 'org.billing.manage', 'org.members.manage')],
  ['member with bookings only', only('booking.read', 'booking.write', 'property.read', 'guest.read')],
  ['owner', only('property.read', 'booking.read', 'payment.read')],
  ['supplier', only('supplier.profile.read', 'supplier.profile.write', 'supplier.inbox.read', 'supplier.availability.write')],
  ['nobody', () => false],
];

const allOn = { ...Object.fromEntries(Object.keys(DEFAULT_FEATURE_FLAGS).map((key) => [key, true])), unifiedNavigation: false } as FeatureFlags;
const FLAG_SETS: [string, Partial<FeatureFlags>][] = [
  ['defaults', DEFAULT_FEATURE_FLAGS],
  ['every flag', allOn],
  ['every flag but the check-in queue', { ...allOn, checkinQueue: false }],
  ['every flag but marketing and the agency tier', { ...allOn, crmMarketing: false, agencyTier: false }],
];

const permissionVariants = (): [string, PermissionPredicate][] => {
  const permissions = new Set<string>([ORG_BILLING_ADMIN_PERMISSION]);
  for (const entry of ROUTE_MANIFEST) entry.requiredPermissions.forEach((permission) => permissions.add(permission));
  return [...ROLES, ...[...permissions].map((permission): [string, PermissionPredicate] => [`everything but ${permission}`, without(permission)])];
};

const placements = (context: AppContextKey, hasPermission: PermissionPredicate, flags: Partial<FeatureFlags>) =>
  Object.fromEntries(getVisibleNavEntries(context, hasPermission, flags).map((entry) => [entry.path, entry.navPlacement]));

const reachable = (context: AppContextKey, hasPermission: PermissionPredicate, flags: Partial<FeatureFlags>) =>
  getNavMatchEntries(context, hasPermission, flags).map((entry) => entry.path);

/**
 * What the unified navigation may change in the menus of today (the product owner, 2026-12-19): Impostazioni in the administration;
 * the queue of the check-ins, the guest requests and Report as entries of their own; Proprietari, Chiusura mensile and Fatture emesse
 * move from the administration to Affitti brevi, for the same people. With «CRM e marketing» the guests are its first tab and the
 * duplicate cards a tab of the guests.
 */
function expectedWithUnified(context: AppContextKey, hasPermission: PermissionPredicate, flags: Partial<FeatureFlags>) {
  const expected = placements(context, hasPermission, flags);
  const before = reachable(context, hasPermission, flags);
  if (context === 'account') {
    if (expected['/app/account/settings']) {
      delete expected['/app/account/settings'];
      expected[SETTINGS_ROOT] = 'footer';
    }
    for (const path of Object.keys(expected)) if (shortRentPathOf(path) || OWNER_SETTINGS.includes(path)) delete expected[path];
  }
  if (context === 'long-rent') {
    for (const path of longRentMenuFor(hasPermission)) expected[path] = 'primary';
  }
  if (context === 'short-rent') {
    for (const path of [CHECK_INS, GUEST_REQUESTS, REPORTS]) if (before.includes(path)) expected[path] = 'primary';
    // Who may not open «CRM e marketing» finds the guests in «Altro».
    if (flags.crmMarketing && before.includes(GUESTS) && !before.includes(CRM)) expected[GUESTS] = 'secondary';
    for (const tab of [MERGE, CONSENTS]) {
      if (!before.includes(tab)) continue;
      if (before.includes(GUESTS)) delete expected[tab];
      else expected[tab] = 'secondary';
    }
    const administration = placements('account', hasPermission, flags);
    const entries = ['/app/account/owners', '/app/account/invoices', '/app/account/owner-close'];
    for (const [path, placement] of Object.entries(administration)) {
      const moved = shortRentPathOf(path);
      if (moved) expected[moved] = entries.includes(path) ? 'primary' : placement;
    }
  }
  return expected;
}

describe('unified navigation keeps who sees what', () => {
  it.each(CONTEXTS)('%s: every role sees the same entries, in the same place, as without the flag', (context) => {
    for (const [role, hasPermission] of permissionVariants()) {
      for (const [flagLabel, flags] of FLAG_SETS) {
        const unified = { ...flags, unifiedNavigation: true };
        expect(placements(context, hasPermission, unified), `${context}, ${role}, ${flagLabel}`)
          .toEqual(expectedWithUnified(context, hasPermission, flags));
      }
    }
  });

  it.each(CONTEXTS)('%s: no page the user could reach is lost or gained', (context) => {
    for (const [role, hasPermission] of permissionVariants()) {
      for (const [flagLabel, flags] of FLAG_SETS) {
        const before = new Set(reachable(context, hasPermission, flags));
        const after = new Set(reachable(context, hasPermission, { ...flags, unifiedNavigation: true }));
        after.delete(SETTINGS_ROOT);
        if (context === 'account' && before.has('/app/account/settings')) after.add('/app/account/settings');
        // «Consiglia CasaZen» moves from the settings of short rent to the subscription in Amministrazione.
        if (context === 'account' && after.has(REFERRALS)) {
          expect(after.has('/app/account/billing'), `${role}, ${flagLabel}`).toBe(true);
          after.delete(REFERRALS);
        }
        // «Piano e moduli» and «Dati di fatturazione» show parts of the subscription summary, which stays.
        for (const part of ['/app/account/billing/plan', '/app/account/billing/details']) {
          if (!after.has(part)) continue;
          expect(after.has('/app/account/billing'), `${role}, ${flagLabel}`).toBe(true);
          after.delete(part);
        }
        // The analysis of the revenue becomes the view «Ricavi» of Report, which opens it.
        if (before.has(REVENUE) && after.has(REPORTS)) before.delete(REVENUE);
        // The pages of the owners and of the close go to Affitti brevi, their settings to Impostazioni only.
        for (const path of [...before]) if (context === 'account' && (shortRentPathOf(path) || OWNER_SETTINGS.includes(path))) before.delete(path);
        if (context === 'long-rent') for (const path of longRentMenuFor(hasPermission)) before.add(path);
        if (context === 'short-rent') {
          for (const path of reachable('account', hasPermission, flags)) {
            const moved = shortRentPathOf(path);
            if (moved) before.add(moved);
          }
        }
        expect([...after].sort(), `${context}, ${role}, ${flagLabel}`).toEqual([...before].sort());
      }
    }
  });

  it('never puts a settings page in «Altro»', () => {
    for (const [role, hasPermission] of permissionVariants()) {
      for (const context of CONTEXTS) {
        const more = getContextNav(context, hasPermission, { ...allOn, unifiedNavigation: true }).more;
        const settings = more.filter((entry) => entry.settingsGroup !== undefined || entry.navParent?.endsWith('/settings'));
        expect(settings.map((entry) => entry.path), `${context}, ${role}`).toEqual(
          getContextNav(context, hasPermission, allOn).more
            .filter((entry) => entry.settingsGroup !== undefined || entry.navParent?.endsWith('/settings'))
            .map((entry) => entry.path),
        );
      }
    }
    expect(getContextNav('short-rent', () => true, { ...allOn, unifiedNavigation: true }).more).toEqual([]);
  });

  it('shows Impostazioni to the agency admin only, in the administration and never in the short-rent sidebar', () => {
    const unified = { ...allOn, unifiedNavigation: true };
    expect(getFooterNavEntries('short-rent', () => true, unified).map((entry) => entry.path)).not.toContain(SETTINGS_ROOT);
    expect(getFooterNavEntries('account', () => true, unified).map((entry) => entry.path)).toEqual(['/app/account/billing', SETTINGS_ROOT]);
    for (const [role, hasPermission] of ROLES.slice(1)) {
      for (const context of CONTEXTS) {
        expect(getFooterNavEntries(context, hasPermission, unified).map((entry) => entry.path), `${context}, ${role}`).not.toContain(SETTINGS_ROOT);
      }
    }
    expect(getFooterNavEntries('long-rent', () => true, unified).map((entry) => entry.path)).not.toContain(SETTINGS_ROOT);
  });

  it('moves the owners, the close and the invoices from the administration to Affitti brevi', () => {
    const unified = { ...allOn, unifiedNavigation: true };
    const shortRent = getVisibleNavEntries('short-rent', () => true, unified).map((entry) => entry.path);
    const account = getVisibleNavEntries('account', () => true, unified).map((entry) => entry.path);
    expect(shortRent.filter((path) => path.startsWith('/app/account/'))).toEqual([]);
    expect(shortRent).toEqual(expect.arrayContaining(['/app/short-rent/owners', '/app/short-rent/monthly-close', '/app/short-rent/invoices']));
    expect(account).toContain('/app/account/people');
    expect(account.filter((path) => shortRentPathOf(path) || OWNER_SETTINGS.includes(path))).toEqual([]);
    expect(getNavSection('/app/short-rent/statements', () => true, unified).map((entry) => entry.path)).toEqual([
      '/app/short-rent/monthly-close',
      '/app/short-rent/statements',
      '/app/short-rent/monthly-close/statement',
      '/app/short-rent/owner-invoices',
      '/app/short-rent/self-billing',
      '/app/short-rent/withholding',
      '/app/short-rent/wire-transfers',
      '/app/short-rent/monthly-close/payouts',
      '/app/short-rent/monthly-close/balances',
    ]);
    expect(getNavSection('/app/short-rent/statements', () => true, { ...unified, ownerMonthlyStatement: false }).map((entry) => entry.path)).toEqual([
      '/app/short-rent/monthly-close',
      '/app/short-rent/statements',
      '/app/short-rent/owner-invoices',
      '/app/short-rent/self-billing',
      '/app/short-rent/withholding',
      '/app/short-rent/wire-transfers',
    ]);
  });

  it('opens the moved pages with the permissions of the administration', () => {
    const unified = { ...allOn, unifiedNavigation: true };
    const onlyAdministration: PermissionPredicate = (ctx) => ctx === 'account';
    const shortRent = getVisibleNavEntries('short-rent', onlyAdministration, unified).map((entry) => entry.path);
    expect(shortRent).toEqual(expect.arrayContaining(['/app/short-rent/owners', '/app/short-rent/monthly-close', '/app/short-rent/invoices']));
    expect(getVisibleNavEntries('short-rent', (ctx) => ctx === 'short-rent', unified).map((entry) => entry.path)).not.toContain('/app/short-rent/owners');
  });

  it('groups the agency sidebar in five groups, as the mockup', () => {
    const primary = getPrimaryNavEntries('short-rent', () => true, { ...allOn, unifiedNavigation: true });
    expect(primary.length).toBeLessThanOrEqual(MAX_PRIMARY_NAV_ENTRIES);
    expect([...new Set(primary.map((entry) => entry.navGroup))]).toEqual(['everyday', 'stays', 'properties', 'services', 'administration']);
    expect(primary.map((entry) => entry.path)).toEqual([
      '/app/short-rent',
      '/app/short-rent/bookings/calendar',
      '/app/short-rent/bookings',
      '/app/short-rent/messages',
      CHECK_INS,
      '/app/short-rent/compliance',
      GUEST_REQUESTS,
      '/app/short-rent/properties',
      '/app/short-rent/owners',
      CRM,
      '/app/short-rent/vetrina',
      '/app/short-rent/marketplace',
      '/app/short-rent/payments',
      REPORTS,
      '/app/short-rent/invoices',
      '/app/short-rent/monthly-close',
    ]);
    expect(primary[1].navKey).toBe('nav.planner');
    expect(primary.find((entry) => entry.path === '/app/short-rent/vetrina')?.navKey).toBe('nav.bookingEngine');
    expect(primary.find((entry) => entry.path === '/app/short-rent/messages')?.navCount).toBe('messages');
  });

  it('keeps the phone bar of Affitti brevi and gives Amministrazione Home, Persone and Immobili', () => {
    const bottom = (context: AppContextKey) => navManifest({ ...allOn, unifiedNavigation: true })
      .filter((entry) => entry.context === context && entry.navBottom !== undefined)
      .sort((a, b) => (a.navBottom ?? 0) - (b.navBottom ?? 0))
      .map((entry) => entry.path);
    expect(bottom('short-rent')).toEqual(['/app/short-rent', '/app/short-rent/bookings/calendar', '/app/short-rent/bookings', '/app/short-rent/messages']);
    expect(bottom('account')).toEqual(['/app/account', '/app/account/people', '/app/account/properties']);
  });

  it('puts the guests first among the tabs of «CRM e marketing», with the duplicates among the guests and the reviews under Prenotazioni', () => {
    const unified = { ...allOn, unifiedNavigation: true };
    const primary = getPrimaryNavEntries('short-rent', () => true, unified);
    const crm = primary.find((entry) => entry.path === CRM);
    expect(primary.map((entry) => entry.path)).not.toContain(GUESTS);
    expect([crm?.navGroup, crm?.navKey, crm?.navTabKey, crm?.icon]).toEqual(['services', 'nav.crmMarketing', 'nav.crmContactsTab', 'Megaphone']);
    const section = (path: string) => getNavSection(path, () => true, unified).map((entry) => entry.path);
    const tabs = [GUESTS, CRM, '/app/short-rent/crm/segments', '/app/short-rent/crm/campaigns', '/app/short-rent/crm/social'];
    expect(section('/app/short-rent/crm/segments').sort()).toEqual([...tabs].sort());
    expect(section(MERGE).sort()).toEqual([...tabs].sort());
    expect(section(CONSENTS).sort()).toEqual([...tabs].sort());
    expect(section('/app/short-rent/reviews')).toEqual(['/app/short-rent/bookings', '/app/short-rent/reviews']);
  });

  it('lights «CRM e marketing» on the guest pages and on the marketing pages', () => {
    const unified = { ...allOn, unifiedNavigation: true };
    const entries = getNavMatchEntries('short-rent', () => true, unified);
    const active = (pathname: string) => resolveActiveNavEntry(pathname, entries)?.path;
    for (const path of [GUESTS, '/app/short-rent/guests/g1', MERGE, CRM, '/app/short-rent/crm/guests/g1', '/app/short-rent/crm/campaigns', '/app/short-rent/crm/social']) {
      expect(active(path), path).toBe(CRM);
    }
    expect(active('/app/short-rent/reports/revenue')).toBe(REPORTS);
    expect(active('/app/short-rent/owners/o1/financial')).toBe('/app/short-rent/owners');
  });

  it('keeps «Ospiti» under Prenotazioni without the marketing flag and «Ospiti e marketing» as one entry while the flag is off', () => {
    const primary = (flags: Partial<FeatureFlags>) => getPrimaryNavEntries('short-rent', () => true, flags).map((entry) => entry.path);
    expect(primary({ ...allOn, crmMarketing: false, unifiedNavigation: true })).not.toContain(CRM);
    expect(getNavSection(GUESTS, () => true, { ...allOn, crmMarketing: false, unifiedNavigation: true })[0]?.path).toBe('/app/short-rent/bookings');
    expect(primary(allOn)).not.toContain(GUESTS);
    expect(getPrimaryNavEntries('short-rent', () => true, allOn).find((entry) => entry.path === CRM)?.navKey).toBe('nav.crm');
    expect(getNavSection(MERGE, () => true, allOn).map((entry) => entry.path)[0]).toBe(CRM);
  });

  it('gives the subscription the tabs of the mockup: summary, plan, billing details and «Consiglia CasaZen»', () => {
    const tabs = getNavSection(REFERRALS, () => true, { ...allOn, unifiedNavigation: true });
    expect(tabs.map((entry) => entry.path)).toEqual(['/app/account/billing', '/app/account/billing/plan', '/app/account/billing/details', REFERRALS]);
    expect(tabs.map((entry) => entry.navTabKey ?? entry.navKey)).toEqual(['nav.billingSummary', 'nav.billingPlan', 'nav.billingDetails', 'nav.hostInvites']);
    expect(getNavSection(REFERRALS, () => true, allOn)).toEqual([]);
  });

  it('leaves the menus alone while the flag is off', () => {
    for (const context of CONTEXTS) {
      expect(getFooterNavEntries(context, () => true, allOn).map((entry) => entry.path)).not.toContain(SETTINGS_ROOT);
    }
  });
});

describe('the counter of the Cruscotto', () => {
  const dashboard = (flags: Partial<FeatureFlags>) => navManifest({ ...DEFAULT_FEATURE_FLAGS, ...flags }).find((entry) => entry.path === '/app/short-rent');

  it('counts Da fare only with dashboardQueues and stayJourney on', () => {
    expect(dashboard({ unifiedNavigation: true, dashboardQueues: true, stayJourney: true })?.navCount).toBe('activities');
    expect(dashboard({ dashboardQueues: true, stayJourney: true })?.navCount).toBe('activities');
    expect(dashboard({ unifiedNavigation: true, dashboardQueues: true })?.navCount).toBeUndefined();
    expect(dashboard({ unifiedNavigation: true, stayJourney: true })?.navCount).toBeUndefined();
  });
});

describe('unified navigation of Affitti lunghi', () => {
  const unified = { ...allOn, unifiedNavigation: true };

  it('groups the entries as the mockup: Ogni giorno, Contratti, Immobili e servizi, Fisco', () => {
    const nav = getContextNav('long-rent', () => true, unified);
    expect(nav.sections.map((section) => [section.group, section.entries.map((entry) => entry.path)])).toEqual([
      ['everyday', ['/app/long-rent', '/app/long-rent/deadlines', '/app/long-rent/rents']],
      ['contracts', ['/app/long-rent/leases', '/app/long-rent/tenants']],
      ['estate', ['/app/long-rent/properties', '/app/long-rent/service-requests', '/app/long-rent/payments']],
      ['fiscal', ['/app/long-rent/fiscal']],
    ]);
    expect(nav.more).toEqual([]);
  });

  it('puts Panoramica, Canoni, Contratti and Immobili in the bar at 390 px, with the counters of the area', () => {
    const entries = getVisibleNavEntries('long-rent', () => true, unified);
    const bar = entries.filter((entry) => entry.navBottom !== undefined).sort((a, b) => (a.navBottom ?? 0) - (b.navBottom ?? 0));
    expect(bar.map((entry) => entry.path)).toEqual(['/app/long-rent', '/app/long-rent/rents', '/app/long-rent/leases', '/app/long-rent/properties']);
    expect(Object.fromEntries(entries.filter((entry) => entry.navCount).map((entry) => [entry.path, entry.navCount]))).toEqual({
      '/app/long-rent/deadlines': 'longRentDeadlines',
      '/app/long-rent/rents': 'longRentRents',
      '/app/long-rent/leases': 'longRentLeases',
      '/app/long-rent/service-requests': 'longRentRequests',
    });
  });

  it('keeps the menu of today without the flag', () => {
    const nav = getContextNav('long-rent', () => true, allOn);
    expect(nav.sections.flatMap((section) => section.entries.map((entry) => entry.path))).toEqual(['/app/long-rent', '/app/long-rent/properties']);
  });
});
