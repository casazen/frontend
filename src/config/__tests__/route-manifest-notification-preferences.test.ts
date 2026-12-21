import { describe, expect, it } from 'vitest';
import { NOTIFICATION_PREFERENCES_PATH } from '@/features/profile/notification-preferences-model';
import { NAV_ICONS } from '@/lib/nav-icons';
import { profilePathForContext } from '@/lib/profile-path';
import {
  ROUTE_MANIFEST,
  getNavChildren,
  getNavMatchEntries,
  getNavSection,
  getSecondaryNavEntries,
  getVisibleNavEntries,
  hasEntryPermission,
  type PermissionPredicate,
  type RouteManifestEntry,
} from '../route-manifest';

const PROFILE = '/app/short-rent/profile';
const entry = ROUTE_MANIFEST.find((candidate) => candidate.path === NOTIFICATION_PREFERENCES_PATH);

const allowAll: PermissionPredicate = () => true;
const nothing: PermissionPredicate = (_context, permission) => !permission;
const paths = (entries: RouteManifestEntry[]) => entries.map((page) => page.path);

describe('route manifest: Notifiche, the second tab of the profile (E05/F03/US02/T01)', () => {
  it('RouteManifest_Notifications_IsAPageOfShortRentThatAsksNoPermission', () => {
    expect(entry?.path).toBe('/app/short-rent/profile/notifications');
    expect(entry?.context).toBe('short-rent');
    expect(entry?.requiredPermissions).toEqual([]);
    expect(entry && hasEntryPermission(entry, nothing)).toBe(true);
    expect(entry?.featureFlag).toBeUndefined();
  });

  it('RouteManifest_Notifications_HangsFromTheProfileWithTheNameAndTheIconOfATab', () => {
    expect(entry?.navKey).toBe('nav.notificationPreferences');
    expect(entry?.navParent).toBe(PROFILE);
    expect(NAV_ICONS[entry?.icon ?? '']).toBeDefined();
    expect(profilePathForContext('short-rent')).toBe(PROFILE);
    expect(ROUTE_MANIFEST.find((candidate) => candidate.path === PROFILE)?.navPlacement).toBeUndefined();
  });

  it('RouteManifest_Notifications_IsTheSecondTabOfTheProfileForEveryUser', () => {
    for (const hasPermission of [allowAll, nothing]) {
      const children = hasPermission === allowAll ? [NOTIFICATION_PREFERENCES_PATH, '/app/short-rent/settings'] : [NOTIFICATION_PREFERENCES_PATH];
      expect(paths(getNavChildren(PROFILE, hasPermission))).toEqual(children);
      expect(paths(getNavSection(PROFILE, hasPermission))).toEqual([PROFILE, ...children]);
      expect(paths(getNavSection(NOTIFICATION_PREFERENCES_PATH, hasPermission))).toEqual([PROFILE, ...children]);
    }
  });

  it('RouteManifest_Notifications_IsInNoMenuNotEvenInAltroAndNotAmongTheDestinationsOfTheMenu', () => {
    for (const hasPermission of [allowAll, nothing]) {
      expect(paths(getVisibleNavEntries('short-rent', hasPermission))).not.toContain(NOTIFICATION_PREFERENCES_PATH);
      expect(paths(getSecondaryNavEntries('short-rent', hasPermission))).not.toContain(NOTIFICATION_PREFERENCES_PATH);
      expect(paths(getNavMatchEntries('short-rent', hasPermission))).not.toContain(NOTIFICATION_PREFERENCES_PATH);
    }
  });

  it('RouteManifest_Notifications_ExistsInTheRentalAreasAndOtherAreasKeepTheirProfileWithoutTabs', () => {
    expect(ROUTE_MANIFEST.filter((candidate) => candidate.path.endsWith('/profile/notifications')).map((page) => page.path)).toEqual([
      NOTIFICATION_PREFERENCES_PATH,
      '/app/long-rent/profile/notifications',
    ]);
    for (const context of ['supplier', 'admin', 'account'] as const) {
      expect(paths(getNavChildren(profilePathForContext(context), allowAll))).not.toContain(NOTIFICATION_PREFERENCES_PATH);
    }
  });

  it('RouteManifest_Notifications_LoadsAPageThatIsAComponent', { timeout: 30_000 }, async () => {
    const page = await entry?.component();

    expect(typeof page?.default).toBe('function');
  });
});
