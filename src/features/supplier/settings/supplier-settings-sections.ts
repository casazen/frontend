import { PAYMENTS_TAB, stripeMarkOf } from '../payments/payments-model';

export const SUPPLIER_SETTINGS_PATH = '/app/supplier/settings';

export type SupplierSettingsGroup = 'activity' | 'money' | 'plan';
export type SupplierSettingsTab = 'risposte' | typeof PAYMENTS_TAB | 'fatturazione' | 'piano' | 'sito';
export type SupplierSettingsSectionId = 'profilo' | 'calendari' | SupplierSettingsTab | 'ai';

export interface SupplierSettingsSection {
  id: SupplierSettingsSectionId;
  group: SupplierSettingsGroup;
  path: string;
  icon: string;
  /** Other pages that belong to the section: the full-page iCal guide is part of Calendari. */
  also?: readonly string[];
}

const tab = (id: SupplierSettingsTab) => `${SUPPLIER_SETTINGS_PATH}?tab=${id}`;

/** The settings of the supplier as the mockup groups them (board 67). Every section keeps the address it had. */
export const SUPPLIER_SETTINGS_SECTIONS: readonly SupplierSettingsSection[] = [
  { id: 'profilo', group: 'activity', path: '/app/supplier/profile', icon: 'User' },
  { id: 'calendari', group: 'activity', path: '/app/supplier/calendar', icon: 'Calendar', also: ['/app/supplier/help/ical'] },
  { id: 'risposte', group: 'money', path: tab('risposte'), icon: 'Inbox' },
  { id: PAYMENTS_TAB, group: 'money', path: tab(PAYMENTS_TAB), icon: 'Coins' },
  { id: 'fatturazione', group: 'money', path: tab('fatturazione'), icon: 'Receipt' },
  { id: 'piano', group: 'plan', path: tab('piano'), icon: 'Star' },
  { id: 'sito', group: 'plan', path: tab('sito'), icon: 'Globe' },
  { id: 'ai', group: 'plan', path: '/app/supplier/ai', icon: 'Sparkles' },
];

export const SUPPLIER_SETTINGS_GROUPS: readonly SupplierSettingsGroup[] = ['activity', 'money', 'plan'];

const TABS = new Set<string>(['risposte', PAYMENTS_TAB, 'fatturazione', 'piano', 'sito']);

export function isSupplierSettingsTab(value: string | null): value is SupplierSettingsTab {
  return value !== null && TABS.has(value);
}

/**
 * The tab the settings page opens: the one in the address, the payments when Stripe sends the supplier back (`stripe_return`,
 * `stripe_refresh`), otherwise none: the computer then shows the first section, the phone the menu.
 */
export function requestedSupplierSettingsTab(params: URLSearchParams): SupplierSettingsTab | null {
  const asked = params.get('tab');
  if (isSupplierSettingsTab(asked)) return asked;
  return stripeMarkOf(params) !== null ? PAYMENTS_TAB : null;
}

/** The section of the page at `pathname` (and its `?tab=`), or `undefined` for a page that is not a setting. */
export function findSupplierSettingsSection(pathname: string, params: URLSearchParams, fallback: SupplierSettingsTab | null): SupplierSettingsSection | undefined {
  const place = pathname.replace(/\/+$/, '');
  if (place === SUPPLIER_SETTINGS_PATH) {
    const id = requestedSupplierSettingsTab(params) ?? fallback;
    return id ? SUPPLIER_SETTINGS_SECTIONS.find((section) => section.id === id) : undefined;
  }
  return SUPPLIER_SETTINGS_SECTIONS.find((section) => section.path === place || section.also?.includes(place));
}

const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

export interface SupplierSettingsSearchable {
  section: SupplierSettingsSection;
  title: string;
  summary: string;
  synonyms: readonly string[];
}

/** Title and summary first; the words a supplier may use instead («Stripe», «SdI», «widget») find the section too, and say so. */
export interface SupplierSettingsMatch {
  item: SupplierSettingsSearchable;
  synonym: string | null;
}

export function searchSupplierSettings(query: string, items: readonly SupplierSettingsSearchable[]): SupplierSettingsMatch[] | null {
  const needle = normalize(query);
  if (needle.length < 2) return null;
  return items.flatMap((item): SupplierSettingsMatch[] => {
    if ([item.title, item.summary].some((text) => normalize(text).includes(needle))) return [{ item, synonym: null }];
    const synonym = item.synonyms.find((term) => normalize(term).includes(needle));
    return synonym ? [{ item, synonym }] : [];
  });
}
