import type { AppContextKey } from '@/config/route-manifest';
import { SETTINGS_ROOT } from '@/config/unified-navigation';
import { ACCOUNT_BILLING_PATH } from '@/lib/billing-routes';
import { agentsSettingsPathOf } from '@/features/agents/agents-paths';
import { SETTINGS_PAGES, settingsPagePath } from './settings-catalog';
import { propertySheetPath } from './property-sheet/property-sheet-model';

// A work page keeps its address: Impostazioni links to it.
const SOURCE_PATHS = new Map(SETTINGS_PAGES.filter((def) => def.source && !def.workPage).map((def) => [def.source as string, settingsPagePath(def)]));

export const ACCOUNT_REFERRALS_PATH = `${ACCOUNT_BILLING_PATH}/referrals`;

/**
 * The addresses Impostazioni used for the pages that show or manage records, which are pages of Amministrazione (the product owner,
 * 2026-12-18), with the short forms the design uses: links in emails and notifications keep working.
 */
const ADMINISTRATION_ADDRESSES: Record<string, string> = {
  'agency/people': '/app/account/people',
  people: '/app/account/people',
  'agency/roles': '/app/account/people/roles',
  roles: '/app/account/people/roles',
  'agency/property-access': '/app/account/properties',
  'agency/activity': '/app/account/people/activities',
  activity: '/app/account/people/activities',
  properties: '/app/account/properties',
  subscription: `${ACCOUNT_BILLING_PATH}/plan`,
  'subscription/referrals': ACCOUNT_REFERRALS_PATH,
};

// Old addresses of pages that are now a page of the catalog or a step of one (boards 116 and 117).
const MOVED_SETTINGS: Record<string, () => string | undefined> = {
  '/app/short-rent/settings/organization': () => `${SETTINGS_ROOT}/agency`,
  '/app/short-rent/ota/create': () => {
    const list = SOURCE_PATHS.get('/app/short-rent/ota');
    return list ? `${list}?new=1` : undefined;
  },
};

const ADMINISTRATION_SOURCES: Record<string, string> = {
  '/app/short-rent/settings/invitations': ACCOUNT_REFERRALS_PATH,
};

/** The groups of the old agency hub (`?category=`) and where they live now. */
const LEGACY_CATEGORIES: Record<string, string> = {
  workspace: 'agency',
  business: 'properties',
  channels: 'channels',
  access: 'guests',
  reference: 'compliance',
  compliance: 'compliance',
  money: 'payments',
  operations: 'operations',
  communication: 'communication',
  website: 'website',
};

const LEGACY_SECTIONS: Record<string, string> = {
  company: 'agency',
  mandates: 'agency/mandates',
  privacy: 'agency/privacy',
  payments: 'payments/online',
};

const LEGACY_ADMINISTRATION_SECTIONS: Record<string, string> = {
  billing: ACCOUNT_BILLING_PATH,
};

const SETTINGS_HUBS = new Set(['/app/account/settings', '/app/short-rent/settings', '/app/long-rent/settings']);

/** The query that keeps its meaning at the new address (the property or the field a link from an email points to). */
const KEPT_PARAMS = ['property', 'propertyId', 'field'];

function keptQuery(params: URLSearchParams): string {
  const kept = new URLSearchParams();
  for (const key of KEPT_PARAMS) {
    const value = params.get(key);
    if (value) kept.set(key, value);
  }
  const text = kept.toString();
  return text ? `?${text}` : '';
}

/**
 * The canonical address in Impostazioni of a page that used to be configured somewhere else, or `null` when the page stays
 * where it is. Links in emails and notifications keep working: the old address lands on the same editor. The pages that
 * Amministrazione holds move only for who has it (`available`).
 */
export function canonicalSettingsPath(pathname: string, search: string, available: readonly AppContextKey[]): string | null {
  const path = pathname.replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(search);
  const administration = available.includes('account');

  if (SETTINGS_HUBS.has(path)) {
    const section = params.get('section');
    if (section && LEGACY_SECTIONS[section]) return `${SETTINGS_ROOT}/${LEGACY_SECTIONS[section]}`;
    if (section && administration && LEGACY_ADMINISTRATION_SECTIONS[section]) return LEGACY_ADMINISTRATION_SECTIONS[section];
    const category = params.get('category');
    if (category && LEGACY_CATEGORIES[category]) return `${SETTINGS_ROOT}/${LEGACY_CATEGORIES[category]}`;
    if (params.has('portal')) return `${SETTINGS_ROOT}/compliance/portals`;
    if (params.has('option')) return `${SETTINGS_ROOT}/properties`;
    return SETTINGS_ROOT;
  }

  const edit = path.match(/^\/app\/short-rent\/properties\/([^/]+)\/edit$/);
  if (edit) return propertySheetPath(decodeURIComponent(edit[1]));

  const agents = agentsSettingsPathOf(path, search);
  if (agents) return agents;

  const canonical = SOURCE_PATHS.get(path);
  if (canonical) return `${canonical}${keptQuery(params)}`;
  const movedSetting = MOVED_SETTINGS[path]?.();
  if (movedSetting) return movedSetting;
  const moved = administration ? ADMINISTRATION_SOURCES[path] : undefined;
  return moved ? `${moved}${search}` : null;
}

/**
 * Where an old address of Impostazioni of a page of Amministrazione leads, or `null` when the address is a setting. Without
 * Amministrazione (the demo builds its areas from the roles) the list of the properties is the one of the work area, and the other
 * pages have no place.
 */
export function administrationPathForSettings(pathname: string, search: string, available: readonly AppContextKey[]): string | null {
  const path = pathname.replace(/\/+$/, '');
  if (!path.startsWith(`${SETTINGS_ROOT}/`)) return null;
  const target = ADMINISTRATION_ADDRESSES[path.slice(SETTINGS_ROOT.length + 1)];
  if (!target) return null;
  if (available.includes('account')) return `${target}${search}`;
  return target === '/app/account/properties' && available.includes('short-rent') ? '/app/short-rent/properties' : null;
}
