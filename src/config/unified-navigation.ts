import type { FeatureFlagKey, FeatureFlagRule } from './feature-flags';
import type { NavGroup, RouteManifestEntry } from './route-manifest';

export const SETTINGS_ROOT = '/app/settings';

type NavPatch = Partial<Pick<RouteManifestEntry,
  'navKey' | 'navTabKey' | 'navGroup' | 'navPlacement' | 'navOrder' | 'navParent' | 'navStandIn' | 'navBottom' | 'icon' | 'navCount' | 'settingsGroup'>>;

const primary = (navGroup: NavGroup, navOrder: number, extra: NavPatch = {}): NavPatch => ({
  navGroup, navPlacement: 'primary', navOrder, ...extra,
});

const OUT_OF_MENU: NavPatch = { navPlacement: undefined, navParent: undefined, navBottom: undefined, navGroup: undefined };

/**
 * The pages of the agency's owners and of its accounting that leave Amministrazione for Affitti brevi with the unified navigation
 * (the product owner, 2026-12-19): Proprietari with the owner cards, Chiusura mensile with its tabs, Fatture emesse. Their address
 * keeps its last part (`/app/account/owners` → `/app/short-rent/owners`) but for the close (`/app/short-rent/monthly-close`), and
 * the old one leads to the new one.
 */
const MOVED_TO_SHORT_RENT: Readonly<Record<string, string>> = {
  owners: 'owners',
  statements: 'statements',
  'owner-invoices': 'owner-invoices',
  'self-billing': 'self-billing',
  withholding: 'withholding',
  'wire-transfers': 'wire-transfers',
  'owner-close': 'monthly-close',
  invoices: 'invoices',
};

// The rules of the owners' reports are settings: with the unified navigation they live in Impostazioni only, and the month-end
// close links to them (the product owner, 2026-12-19).
const OWNER_SETTINGS_PAGES: readonly string[] = [
  '/app/account/channel-commissions', '/app/account/owner-settlement', '/app/account/settlement-companies',
];

/** The address in Affitti brevi of a page that moved there, query and hash kept; `null` for any other address. */
export function shortRentPathOf(path: string): string | null {
  const match = /^\/app\/account\/([^/?#]+)(.*)$/.exec(path);
  const moved = match && Object.hasOwn(MOVED_TO_SHORT_RENT, match[1]) ? MOVED_TO_SHORT_RENT[match[1]] : null;
  return match && moved ? `/app/short-rent/${moved}${match[2]}` : null;
}

/** `path`, or its new address when the pages moved for this user (the flag is on and the user works in Affitti brevi). */
export function movedPagePath(path: string, moved: boolean): string {
  return moved ? shortRentPathOf(path) ?? path : path;
}

const MOVED_NAV: Record<string, NavPatch> = {
  '/app/short-rent/owners': primary('properties', 10, { icon: 'UserRound' }),
  '/app/short-rent/invoices': primary('administration', 17),
  '/app/short-rent/monthly-close': primary('administration', 18),
};

/**
 * The page of Amministrazione as a page of Affitti brevi: it exists only with the unified navigation and keeps every rule of who opens
 * it (its flags, the administrators of the organization, the permissions of the administration through `permissionContext`).
 */
export function movedToShortRent(entry: RouteManifestEntry): RouteManifestEntry | null {
  const path = shortRentPathOf(entry.path);
  if (!path || entry.context !== 'account') return null;
  const unified: FeatureFlagKey = 'unifiedNavigation';
  const featureFlag: FeatureFlagRule = entry.featureFlag === undefined ? unified : { all: [unified, entry.featureFlag] };
  return {
    ...entry,
    path,
    context: 'short-rent',
    permissionContext: 'account',
    featureFlag,
    legacyPaths: undefined,
    navParent: entry.navParent ? shortRentPathOf(entry.navParent) ?? entry.navParent : undefined,
    navBottom: undefined,
    navBarKey: undefined,
    ...MOVED_NAV[path],
  };
}

/**
 * The unified navigation changes how the menus look, never who sees what: every entry keeps its permissions, so the sidebar groups and
 * names the same pages the user had. Affitti brevi (the product owner, 2026-12-19): «Ogni giorno» (Cruscotto, Planner, Prenotazioni),
 * «Soggiorni» (Messaggi, Check-in e identità, Adempimenti, Richieste ospiti, which stays a tab of the Cruscotto too), «Immobili»
 * (Immobili, Proprietari), «Servizi» (CRM, Marketing, Booking engine, Marketplace, Richieste ai fornitori) and «Contabilità» (Incassi, Report, Fatture emesse,
 * Chiusura mensile). «CRM e marketing» became two entries on 2026-12-21: «CRM» is the targeting (the guests, the contacts, the groups),
 * «Marketing» the outreach (the e-mail and WhatsApp campaigns, the e-mail templates, the social posts); the WhatsApp configuration stays in Impostazioni. Each
 * of the two shows while one of its tabs is open to the user and leads to the first of them (`navStandIn`), so that the Social of a plan
 * without the module `crm` keeps the entry «Marketing». Impostazioni (`/app/settings`) takes the place of the agency settings at the
 * foot of the administration, the only sidebar that shows it.
 */
const PATCHES: Record<string, NavPatch> = {
  '/app/short-rent': primary('everyday', 1, { navBottom: 1 }),
  '/app/short-rent/bookings/calendar': primary('everyday', 2, { navKey: 'nav.planner', navBottom: 2, icon: 'CalendarRange' }),
  '/app/short-rent/bookings': primary('everyday', 3, { navBottom: 3, icon: 'CalendarCheck' }),

  '/app/short-rent/messages': primary('stays', 5, { navBottom: 4 }),
  '/app/short-rent/check-ins': primary('stays', 6, { navParent: undefined }),
  '/app/short-rent/compliance': primary('stays', 7, { icon: 'ShieldCheck' }),
  // In the menu and still a tab of the Cruscotto: `navParent` stays.
  '/app/short-rent/guest-requests': primary('stays', 8, { navKey: 'nav.guestRequestsTab' }),

  '/app/short-rent/properties': primary('properties', 9, { navBottom: undefined }),

  '/app/short-rent/crm/guests': primary('services', 11, { navKey: 'nav.crmEntry', navTabKey: 'nav.crmContactsTab', icon: 'Users', navStandIn: true }),
  '/app/short-rent/crm/campaigns': primary('services', 12, {
    navKey: 'nav.marketing', navTabKey: 'nav.crmCampaigns', navParent: undefined, icon: 'Megaphone', navStandIn: true,
  }),
  '/app/short-rent/crm/templates': { navParent: '/app/short-rent/crm/campaigns' },
  '/app/short-rent/crm/social': { navParent: '/app/short-rent/crm/campaigns' },
  '/app/short-rent/vetrina': primary('services', 13, { navKey: 'nav.bookingEngine' }),
  '/app/short-rent/marketplace': primary('services', 14),
  '/app/short-rent/interventions': primary('services', 14.5, { navKey: 'nav.supplierRequests', navTabKey: 'nav.interventions' }),

  '/app/short-rent/payments': primary('administration', 15),
  '/app/short-rent/reports': primary('administration', 16, { navParent: undefined }),
  // The analysis of the revenue is the view «Ricavi» of Report: its old address leads there.
  '/app/short-rent/payments/revenue': { navParent: undefined },

  '/app/account/settings': { navPlacement: undefined },
  ...Object.fromEntries(OWNER_SETTINGS_PAGES.map((path) => [path, OUT_OF_MENU])),
};

/**
 * Affitti lunghi (board 130, «Proposta» of the mockup): «Ogni giorno» (Panoramica, Scadenze, Canoni), «Contratti» (Contratti,
 * Inquilini), «Immobili e servizi» (Immobili, Interventi, Spese condominiali) and «Fisco» (Report fiscale); at 390 px the bar holds
 * Panoramica, Canoni, Contratti and Immobili. Every page keeps its permissions; the settings stay behind the menu of the user.
 */
const LONG_RENT_PATCHES: Record<string, NavPatch> = {
  '/app/long-rent': primary('everyday', 1, { navBottom: 1 }),
  '/app/long-rent/deadlines': primary('everyday', 2, { navCount: 'longRentDeadlines' }),
  '/app/long-rent/rents': primary('everyday', 3, { navBottom: 2, navCount: 'longRentRents' }),
  '/app/long-rent/leases': primary('contracts', 4, { navBottom: 3, navCount: 'longRentLeases' }),
  '/app/long-rent/tenants': primary('contracts', 5),
  '/app/long-rent/properties': primary('estate', 6, { navBottom: 4 }),
  '/app/long-rent/service-requests': primary('estate', 7, { navCount: 'longRentRequests' }),
  '/app/long-rent/payments': primary('estate', 8),
  '/app/long-rent/fiscal': primary('fiscal', 9),
};

// The guests are the first tab of «CRM» while it is there, and the duplicate cards and the consents tabs of the guests (the product
// owner, 2026-12-19); without it (the flag off, or a plan without the module `crm`) the guests stay a tab of Prenotazioni.
const CRM_PATCHES: Record<string, NavPatch> = {
  '/app/short-rent/guests': { navParent: '/app/short-rent/crm/guests', navOrder: -1 },
  '/app/short-rent/crm/merge': { navParent: '/app/short-rent/guests' },
  '/app/short-rent/crm/consents': { navParent: '/app/short-rent/guests' },
};

const CHECKIN_QUEUE_PATCHES: Record<string, NavPatch> = {
  '/app/short-rent/verifications': { navKey: 'nav.verificationLog', navCount: undefined },
};

// The Cruscotto counts what is up to the person in Da fare, as its tab does.
const DASHBOARD_QUEUES_PATCHES: Record<string, NavPatch> = {
  '/app/short-rent': { navCount: 'activities' },
};

export const SUPPLIER_SETTINGS_PATH = '/app/supplier/settings';
export const SUPPLIER_MONEY_PATH = '/app/supplier/invoices';

/**
 * The supplier portal of the mockup (board 60): «Oggi» names the home as the app does, «Incassi e fatture» is one entry whose tabs are the
 * earnings (out of the settings: money received is no configuration) and the invoices, and the profile, the calendars and the iCal guide
 * belong to Impostazioni, which carries the dot of what is still to complete. The addresses do not change.
 */
const SUPPLIER_PORTAL_PATCHES: Record<string, NavPatch> = {
  '/app/supplier/dashboard': { navKey: 'nav.supplierToday' },
  [SUPPLIER_MONEY_PATH]: { navKey: 'nav.supplierMoney', navTabKey: 'nav.supplierInvoices', icon: 'Wallet' },
  '/app/supplier/earnings': { navParent: SUPPLIER_MONEY_PATH, settingsGroup: undefined },
  '/app/supplier/help/ical': { navPlacement: undefined, navParent: SUPPLIER_SETTINGS_PATH },
  '/app/supplier/profile': { navParent: SUPPLIER_SETTINGS_PATH },
  [SUPPLIER_SETTINGS_PATH]: { navCount: 'supplierSetup' },
};

const REPORT_VIEWS_IN_MENU_ORDER = ['revenue', 'occupancy', 'channels', 'margins', 'collections', 'guests', 'operations', 'owners', 'files'];

/**
 * Report with its ten views: one entry of Contabilità, in the menu also for who may not read payments, whom it leads to the first view
 * open to them (Occupazione).
 */
const REPORTS_SUITE_PATCHES: Record<string, NavPatch> = {
  '/app/short-rent/reports': { navStandIn: true, navTabKey: 'reportsSuite.views.overview', icon: 'ChartColumn' },
  ...Object.fromEntries(REPORT_VIEWS_IN_MENU_ORDER.map((view, index) => [
    `/app/short-rent/reports/${view}`,
    { navKey: `reportsSuite.views.${view}`, navParent: '/app/short-rent/reports', navOrder: index + 1, icon: 'ChartColumn' },
  ])),
};

export interface UnifiedNavOptions {
  unified: boolean;
  checkinQueue: boolean;
  dashboardCount?: boolean;
  crm?: boolean;
  supplierPortal?: boolean;
  reportsSuite?: boolean;
}

export function unifiedNavEntry(
  entry: RouteManifestEntry,
  { unified, checkinQueue, dashboardCount = false, crm = false, supplierPortal = false, reportsSuite = false }: UnifiedNavOptions,
): RouteManifestEntry {
  let patched = entry;
  if (supplierPortal && SUPPLIER_PORTAL_PATCHES[entry.path]) patched = { ...patched, ...SUPPLIER_PORTAL_PATCHES[entry.path] };
  if (unified && entry.context === 'account' && shortRentPathOf(entry.path)) patched = { ...patched, ...OUT_OF_MENU };
  if (unified && PATCHES[entry.path]) patched = { ...patched, ...PATCHES[entry.path] };
  if (unified && LONG_RENT_PATCHES[entry.path]) patched = { ...patched, ...LONG_RENT_PATCHES[entry.path] };
  if (unified && crm && CRM_PATCHES[entry.path]) patched = { ...patched, ...CRM_PATCHES[entry.path] };
  if (unified && reportsSuite && REPORTS_SUITE_PATCHES[entry.path]) patched = { ...patched, ...REPORTS_SUITE_PATCHES[entry.path] };
  if (checkinQueue && CHECKIN_QUEUE_PATCHES[entry.path]) patched = { ...patched, ...CHECKIN_QUEUE_PATCHES[entry.path] };
  if (dashboardCount && DASHBOARD_QUEUES_PATCHES[entry.path]) patched = { ...patched, ...DASHBOARD_QUEUES_PATCHES[entry.path] };
  return patched;
}
