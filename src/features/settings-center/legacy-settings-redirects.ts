import { SETTINGS_ROOT } from '@/config/unified-navigation';
import { SETTINGS_PAGES, settingsPagePath } from './settings-catalog';
import { propertySheetPath } from './property-sheet/property-sheet-model';

const SOURCE_PATHS = new Map(SETTINGS_PAGES.filter((def) => def.source).map((def) => [def.source as string, settingsPagePath(def)]));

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
  billing: 'subscription',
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
 * where it is. Links in emails and notifications keep working: the old address lands on the same editor.
 */
export function canonicalSettingsPath(pathname: string, search: string): string | null {
  const path = pathname.replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(search);

  if (SETTINGS_HUBS.has(path)) {
    const section = params.get('section');
    if (section && LEGACY_SECTIONS[section]) return `${SETTINGS_ROOT}/${LEGACY_SECTIONS[section]}`;
    const category = params.get('category');
    if (category && LEGACY_CATEGORIES[category]) return `${SETTINGS_ROOT}/${LEGACY_CATEGORIES[category]}`;
    if (params.has('portal')) return `${SETTINGS_ROOT}/compliance/portals`;
    if (params.has('option')) return `${SETTINGS_ROOT}/properties`;
    return SETTINGS_ROOT;
  }

  const edit = path.match(/^\/app\/short-rent\/properties\/([^/]+)\/edit$/);
  if (edit) return propertySheetPath(decodeURIComponent(edit[1]));

  const canonical = SOURCE_PATHS.get(path);
  return canonical ? `${canonical}${keptQuery(params)}` : null;
}
