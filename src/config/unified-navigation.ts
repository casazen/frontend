import type { NavGroup, RouteManifestEntry } from './route-manifest';

export const SETTINGS_ROOT = '/app/settings';

type NavPatch = Partial<Pick<RouteManifestEntry,
  'navKey' | 'navTabKey' | 'navGroup' | 'navPlacement' | 'navOrder' | 'navParent' | 'navBottom' | 'icon' | 'navCount'>>;

const primary = (navGroup: NavGroup, navOrder: number, extra: NavPatch = {}): NavPatch => ({
  navGroup, navPlacement: 'primary', navOrder, ...extra,
});

/**
 * The unified navigation changes how the menus look, never who sees what: every entry keeps its area, its placement and its
 * permissions, so the sidebar groups and names the same pages the user had. The new entries are pages that already hung from
 * another one: «Check-in e identità» (the Cruscotto) and «Ospiti» (Prenotazioni), since the guests and the marketing are two
 * entries (the product owner, 2026-12-18): «Ospiti» with the list, the cards and the duplicates, «CRM e marketing» with the
 * contacts, the groups, the campaigns and the social pages. Impostazioni (`/app/settings`) takes the place of the agency
 * settings at the foot of the administration, the only sidebar that shows it.
 */
const PATCHES: Record<string, NavPatch> = {
  '/app/short-rent': primary('everyday', 1, { navBottom: 1 }),
  '/app/short-rent/bookings/calendar': primary('everyday', 2, { navKey: 'nav.planner', navBottom: 2, icon: 'CalendarRange' }),
  '/app/short-rent/bookings': primary('everyday', 3, { navBottom: 3, icon: 'CalendarCheck' }),
  '/app/short-rent/messages': primary('everyday', 4, { navBottom: 4 }),

  '/app/short-rent/check-ins': primary('stays', 5, { navParent: undefined }),
  '/app/short-rent/compliance': primary('stays', 6, { icon: 'ShieldCheck' }),
  '/app/short-rent/guests': primary('stays', 7, { navParent: undefined, icon: 'Users' }),
  '/app/short-rent/crm/guests': primary('stays', 8, { navKey: 'nav.crmMarketing', navTabKey: 'nav.crmContactsTab', icon: 'Megaphone' }),
  '/app/short-rent/crm/merge': { navParent: '/app/short-rent/guests' },

  '/app/short-rent/properties': primary('propertiesServices', 9, { navBottom: undefined }),
  '/app/short-rent/vetrina': primary('propertiesServices', 10),
  '/app/short-rent/marketplace': primary('propertiesServices', 11),

  '/app/short-rent/payments': primary('administration', 12),
  // The analysis of the revenue is the view «Ricavi» of Report: its old address leads there.
  '/app/short-rent/payments/revenue': { navParent: undefined },

  '/app/account/settings': { navPlacement: undefined },
};

const CHECKIN_QUEUE_PATCHES: Record<string, NavPatch> = {
  '/app/short-rent/verifications': { navKey: 'nav.verificationLog', navCount: undefined },
};

// The Cruscotto counts what is up to the person in Da fare, as its tab does.
const DASHBOARD_QUEUES_PATCHES: Record<string, NavPatch> = {
  '/app/short-rent': { navCount: 'activities' },
};

export function unifiedNavEntry(entry: RouteManifestEntry, unified: boolean, checkinQueue: boolean, dashboardCount = false): RouteManifestEntry {
  let patched = entry;
  if (unified && PATCHES[entry.path]) patched = { ...patched, ...PATCHES[entry.path] };
  if (checkinQueue && CHECKIN_QUEUE_PATCHES[entry.path]) patched = { ...patched, ...CHECKIN_QUEUE_PATCHES[entry.path] };
  if (dashboardCount && DASHBOARD_QUEUES_PATCHES[entry.path]) patched = { ...patched, ...DASHBOARD_QUEUES_PATCHES[entry.path] };
  return patched;
}
