import { describe, expect, it } from 'vitest';
import {
  MAX_PRIMARY_NAV_ENTRIES,
  ROUTE_MANIFEST,
  getContextNav,
  getFooterNavEntries,
  getNavMatchEntries,
  getPrimaryNavEntries,
  getVisibleNavEntries,
  navManifest,
  type AppContextKey,
  type PermissionPredicate,
} from '../route-manifest';
import { SETTINGS_ROOT } from '../unified-navigation';
import { DEFAULT_FEATURE_FLAGS, type FeatureFlags } from '../feature-flags';
import { ORG_BILLING_ADMIN_PERMISSION } from '@/lib/org-billing-admin';

const CONTEXTS: AppContextKey[] = ['short-rent', 'long-rent', 'account', 'supplier', 'admin'];
const CHECK_INS = '/app/short-rent/check-ins';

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

/** What the unified navigation may add to the menus of today: Impostazioni in the administration, the queue of the check-ins. */
function expectedWithUnified(context: AppContextKey, hasPermission: PermissionPredicate, flags: Partial<FeatureFlags>) {
  const expected = placements(context, hasPermission, flags);
  const before = reachable(context, hasPermission, flags);
  if (context === 'account' && expected['/app/account/settings']) {
    delete expected['/app/account/settings'];
    expected[SETTINGS_ROOT] = 'footer';
  }
  if (context === 'short-rent' && before.includes(CHECK_INS)) expected[CHECK_INS] = 'primary';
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

  it('keeps the owners, the close and the invoices in the administration', () => {
    const unified = { ...allOn, unifiedNavigation: true };
    const shortRent = getVisibleNavEntries('short-rent', () => true, unified).map((entry) => entry.path);
    const account = getVisibleNavEntries('account', () => true, unified).map((entry) => entry.path);
    expect(shortRent.filter((path) => path.startsWith('/app/account/'))).toEqual([]);
    expect(account).toEqual(expect.arrayContaining(['/app/account/owners', '/app/account/owner-close', '/app/account/invoices', '/app/account/people']));
  });

  it('groups the agency sidebar in four groups, with Planner and Marketing', () => {
    const primary = getPrimaryNavEntries('short-rent', () => true, { ...allOn, unifiedNavigation: true });
    expect(primary.length).toBeLessThanOrEqual(MAX_PRIMARY_NAV_ENTRIES);
    expect([...new Set(primary.map((entry) => entry.navGroup))]).toEqual(['everyday', 'stays', 'propertiesServices', 'administration']);
    expect(primary.map((entry) => entry.path)).toEqual([
      '/app/short-rent',
      '/app/short-rent/bookings/calendar',
      '/app/short-rent/bookings',
      '/app/short-rent/messages',
      CHECK_INS,
      '/app/short-rent/compliance',
      '/app/short-rent/crm/guests',
      '/app/short-rent/properties',
      '/app/short-rent/vetrina',
      '/app/short-rent/marketplace',
      '/app/short-rent/payments',
    ]);
    expect(primary[1].navKey).toBe('nav.planner');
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
