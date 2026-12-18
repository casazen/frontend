import type { AppContextKey, NavGroup, RouteManifestEntry } from './route-manifest';

export const SETTINGS_ROOT = '/app/settings';

export const MAX_UNIFIED_PRIMARY_NAV_ENTRIES = 13;

type NavPatch = Partial<Pick<RouteManifestEntry,
  'navKey' | 'navTabKey' | 'navGroup' | 'navPlacement' | 'navOrder' | 'navParent' | 'navBottom' | 'icon' | 'navContext' | 'navCount'>>;

const primary = (navGroup: NavGroup, navOrder: number, extra: NavPatch = {}): NavPatch => ({
  navGroup, navPlacement: 'primary', navOrder, navParent: undefined, ...extra,
});

const hidden: NavPatch = { navPlacement: undefined, navParent: undefined, navBottom: undefined };

/**
 * The agency's single sidebar (four groups, thirteen entries) and the pages that leave it: the configuration moves to
 * Impostazioni, the pages of «Amministrazione» join the work area. Only the navigation changes: the routes stay as they are.
 */
const PATCHES: Record<string, NavPatch> = {
  '/app/short-rent': primary('everyday', 1, { navBottom: 1 }),
  '/app/short-rent/bookings/calendar': primary('everyday', 2, { navKey: 'nav.planner', navBottom: 2, icon: 'CalendarRange' }),
  '/app/short-rent/bookings': primary('everyday', 3, { navBottom: 3, icon: 'CalendarCheck' }),
  '/app/short-rent/messages': primary('everyday', 4, { navBottom: 4, icon: 'MessageSquare' }),

  '/app/short-rent/check-ins': primary('stays', 5, { icon: 'ScanFace' }),
  '/app/short-rent/guest-requests': primary('stays', 6, { icon: 'ConciergeBell' }),
  '/app/short-rent/guests': primary('stays', 7, { icon: 'Users' }),
  '/app/short-rent/compliance': primary('stays', 8, { icon: 'ShieldCheck' }),

  '/app/short-rent/properties': primary('propertiesServices', 9, { navBottom: undefined }),
  '/app/short-rent/interventions': primary('propertiesServices', 10, { navKey: 'nav.interventionsSuppliers', navTabKey: 'nav.interventions' }),

  '/app/short-rent/payments': primary('administration', 11),
  '/app/account/owners': primary('administration', 12, { icon: 'HandCoins', navContext: 'short-rent' }),
  '/app/short-rent/reports': primary('administration', 13, { icon: 'ChartColumn' }),

  '/app/short-rent/reviews': { navParent: '/app/short-rent/guests', navOrder: 2 },
  '/app/short-rent/crm/guests': { navPlacement: undefined, navParent: '/app/short-rent/guests', navOrder: 3, navTabKey: 'nav.crm' },
  '/app/short-rent/crm/segments': { navParent: '/app/short-rent/guests', navOrder: 4 },
  '/app/short-rent/crm/campaigns': { navParent: '/app/short-rent/guests', navOrder: 5 },
  '/app/short-rent/crm/social': { navParent: '/app/short-rent/guests', navOrder: 6 },
  '/app/short-rent/crm/merge': { navParent: '/app/short-rent/guests', navOrder: 7 },
  '/app/short-rent/marketplace': { navPlacement: undefined, navParent: '/app/short-rent/interventions', navOrder: 2 },
  '/app/short-rent/vetrina': hidden,
  '/app/short-rent/settings': hidden,
  '/app/account/owner-close': { navPlacement: undefined, navParent: '/app/account/owners', navOrder: 2 },
  '/app/account/invoices': { navPlacement: undefined, navParent: '/app/short-rent/payments', navOrder: 3.6 },
  '/app/account/billing': hidden,
  '/app/account/settings': hidden,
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

export function navContextOf(entry: RouteManifestEntry): AppContextKey {
  return entry.navContext ?? entry.context;
}
