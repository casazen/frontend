import type { TFunction } from 'i18next';
import { CircleCheck, CircleHelp, Coins, FileText, FlaskConical, Plug, ReceiptText, Send, Sparkles, User, type LucideIcon } from 'lucide-react';
import { matchesSearch } from '@/components/shared/list-view/list-data';
import { getManifestEntry } from '@/config/route-manifest';
import { getNavLabel } from '@/lib/nav-labels';

export const STAFF_SETTINGS_PATH = '/app/admin/settings';
export const STAFF_GUIDE_PATH = '/app/admin/help';

export type StaffSettingsGroup = 'platform' | 'reference' | 'personal';

interface StaffSettingsPage {
  path: string;
  group: StaffSettingsGroup;
  key: string;
  icon: LucideIcon;
  internalOnly?: boolean;
  /** Pages that open from this one and keep it highlighted in the menu. */
  nested?: string[];
}

// The keys are written out so that the i18n test finds a missing translation.
const GROUP_LABEL_KEYS: Record<StaffSettingsGroup, string> = {
  platform: 'nav.settingsGroups.platform',
  reference: 'nav.settingsGroups.reference',
  personal: 'admin.staffSettings.groups.personal',
};

const PAGES: readonly StaffSettingsPage[] = [
  { path: '/app/admin/integrations', group: 'platform', key: 'integrations', icon: Plug },
  { path: '/app/admin/settings/invoicing', group: 'platform', key: 'invoicing', icon: ReceiptText },
  { path: '/app/admin/settings/e-invoicing-service', group: 'platform', key: 'service', icon: Send },
  { path: '/app/admin/demo', group: 'platform', key: 'demo', icon: FlaskConical },
  { path: '/app/admin/ai', group: 'platform', key: 'ai', icon: Sparkles, nested: ['/app/admin/ai/playground'] },
  { path: '/app/admin/compliance/tax-rates', group: 'reference', key: 'taxRates', icon: Coins },
  { path: '/app/admin/compliance/ltr-reference-data', group: 'reference', key: 'ltr', icon: FileText, internalOnly: true },
  { path: '/app/admin/compliance/istat-regions', group: 'reference', key: 'istat', icon: CircleCheck },
  { path: '/app/admin/profile', group: 'personal', key: 'profile', icon: User },
];

export interface StaffSettingsLink {
  path: string;
  label: string;
  icon: LucideIcon;
  summary: string;
  description: string;
  internalOnly: boolean;
  nested: readonly string[];
}

export interface StaffSettingsSection {
  group: StaffSettingsGroup;
  label: string;
  links: StaffSettingsLink[];
}

/**
 * The pages of the settings of the staff console, in the groups of the mockup: «Piattaforma», «Tabelle normative» and «Personali».
 * A page is listed only when the user may open it (`allowed`, the same check as the menu); the guide is the only page outside the
 * route manifest, which anyone in the console can open, so it is listed in the index and not in the menu of a settings page.
 */
export function staffSettingsSections(t: TFunction, allowed: (path: string) => boolean, withGuide: boolean): StaffSettingsSection[] {
  const links = PAGES.filter(page => allowed(page.path)).map(page => {
    const entry = getManifestEntry(page.path);
    return {
      group: page.group,
      link: {
        path: page.path,
        label: entry ? getNavLabel(entry, t) : page.key,
        icon: page.icon,
        summary: t(`admin.staffSettings.summary.${page.key}`),
        description: t(`admin.staffSettings.description.${page.key}`),
        internalOnly: page.internalOnly === true,
        nested: page.nested ?? [],
      },
    };
  });
  if (withGuide) {
    links.push({
      group: 'personal',
      link: {
        path: STAFF_GUIDE_PATH,
        label: t('admin.guide.title'),
        icon: CircleHelp,
        summary: t('admin.staffSettings.summary.guide'),
        description: t('admin.staffSettings.description.guide'),
        internalOnly: false,
        nested: [],
      },
    });
  }
  return (Object.keys(GROUP_LABEL_KEYS) as StaffSettingsGroup[])
    .map(group => ({ group, label: t(GROUP_LABEL_KEYS[group]), links: links.filter(item => item.group === group).map(item => item.link) }))
    .filter(section => section.links.length > 0);
}

/** The search also finds the words the staff uses for a page («SDI», «Openapi», «aliquote»), not only its name. */
export function searchStaffSettings(sections: readonly StaffSettingsSection[], query: string, t: TFunction): StaffSettingsSection[] {
  const wanted = query.trim();
  if (!wanted) return [...sections];
  return sections.map(section => ({
    ...section,
    links: section.links.filter(link => {
      const key = PAGES.find(page => page.path === link.path)?.key ?? 'guide';
      return matchesSearch(`${link.label} ${section.label} ${link.description} ${t(`admin.staffSettings.keywords.${key}`)}`, wanted);
    }),
  })).filter(section => section.links.length > 0);
}

export function findStaffSettingsPage(sections: readonly StaffSettingsSection[], pathname: string) {
  const place = pathname.replace(/\/+$/, '');
  for (const section of sections) {
    const link = section.links.find(item => item.path === place || item.nested.includes(place));
    if (link) return { section, link };
  }
  return null;
}
