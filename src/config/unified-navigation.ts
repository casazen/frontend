import type { NavGroup, RouteManifestEntry } from './route-manifest';

export const SETTINGS_ROOT = '/app/settings';

type NavPatch = Partial<Pick<RouteManifestEntry,
  'navKey' | 'navGroup' | 'navPlacement' | 'navOrder' | 'navParent' | 'navBottom' | 'icon' | 'navCount'>>;

const primary = (navGroup: NavGroup, navOrder: number, extra: NavPatch = {}): NavPatch => ({
  navGroup, navPlacement: 'primary', navOrder, ...extra,
});

/**
 * The unified navigation changes how the menus look, never who sees what: every entry keeps its area, its placement and its
 * permissions, so the sidebar groups and names the same pages the user had. The one new entry is «Check-in e identità», which
 * already hangs from the Cruscotto. Impostazioni (`/app/settings`) takes the place of the agency settings at the foot of the
 * administration and is the admin's way in from the short-rent sidebar, with the permissions of the settings it opens.
 */
const PATCHES: Record<string, NavPatch> = {
  '/app/short-rent': primary('everyday', 1, { navBottom: 1 }),
  '/app/short-rent/bookings/calendar': primary('everyday', 2, { navKey: 'nav.planner', navBottom: 2, icon: 'CalendarRange' }),
  '/app/short-rent/bookings': primary('everyday', 3, { navBottom: 3, icon: 'CalendarCheck' }),
  '/app/short-rent/messages': primary('everyday', 4, { navBottom: 4 }),

  '/app/short-rent/check-ins': primary('stays', 5, { navParent: undefined }),
  '/app/short-rent/compliance': primary('stays', 6, { icon: 'ShieldCheck' }),
  '/app/short-rent/crm/guests': primary('stays', 7),

  '/app/short-rent/properties': primary('propertiesServices', 8, { navBottom: undefined }),
  '/app/short-rent/vetrina': primary('propertiesServices', 9),
  '/app/short-rent/marketplace': primary('propertiesServices', 10),

  '/app/short-rent/payments': primary('administration', 11),

  '/app/account/settings': { navPlacement: undefined },
};

const CHECKIN_QUEUE_PATCHES: Record<string, NavPatch> = {
  '/app/short-rent/verifications': { navKey: 'nav.verificationLog', navCount: undefined },
};

export function unifiedNavEntry(entry: RouteManifestEntry, unified: boolean, checkinQueue: boolean): RouteManifestEntry {
  let patched = entry;
  if (unified && PATCHES[entry.path]) patched = { ...patched, ...PATCHES[entry.path] };
  if (checkinQueue && CHECKIN_QUEUE_PATCHES[entry.path]) patched = { ...patched, ...CHECKIN_QUEUE_PATCHES[entry.path] };
  return patched;
}
