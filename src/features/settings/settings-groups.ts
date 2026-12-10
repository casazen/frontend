import type { TFunction } from 'i18next';
import { matchesSearch } from '@/components/shared/list-view/list-data';
import { SETTINGS_GROUPS, type RouteManifestEntry, type SettingsGroup } from '@/config/route-manifest';
import { getNavLabel } from '@/lib/nav-labels';

// The keys are written out so that the i18n test finds a missing translation.
const SETTINGS_GROUP_LABEL_KEYS: Record<SettingsGroup, string> = {
  workspace: 'nav.settingsGroups.workspace',
  business: 'nav.settingsGroups.business',
  access: 'nav.settingsGroups.access',
  website: 'nav.settingsGroups.website',
  money: 'nav.settingsGroups.money',
  payments: 'nav.settingsGroups.payments',
  compliance: 'nav.settingsGroups.compliance',
  channels: 'nav.settingsGroups.channels',
  calendars: 'nav.settingsGroups.calendars',
  operations: 'nav.settingsGroups.operations',
  communication: 'nav.settingsGroups.communication',
  platform: 'nav.settingsGroups.platform',
  reference: 'nav.settingsGroups.reference',
};

export function settingsGroupLabel(group: SettingsGroup, t: TFunction): string {
  return t(SETTINGS_GROUP_LABEL_KEYS[group]);
}

export interface SettingsLinkGroup {
  group: SettingsGroup;
  links: RouteManifestEntry[];
}

export function groupSettingsEntries(entries: readonly RouteManifestEntry[], query: string, t: TFunction, labels?: Partial<Record<SettingsGroup, string>>, descriptions?: ReadonlyMap<string, string>): SettingsLinkGroup[] {
  const wanted = query.trim();
  return SETTINGS_GROUPS.map((group) => ({
    group,
    links: entries
      .filter((entry) => (entry.settingsGroup ?? 'workspace') === group)
      .filter((entry) => matchesSearch(`${getNavLabel(entry, t)} ${labels?.[group] ?? settingsGroupLabel(group, t)} ${descriptions?.get(entry.path) ?? ''}`, wanted)),
  })).filter(({ links }) => links.length > 0);
}
