import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Folder } from 'lucide-react';
import type { TFunction } from 'i18next';
import type { CommandItem } from '@/components/shared/command-palette/types';
import { getNavIcon } from '@/lib/nav-icons';
import { getNavLabel } from '@/lib/nav-labels';
import { agencySettingsHref, categoryHref } from './agency-settings-navigation';
import { useAgencySettingsCatalog } from './use-agency-settings-catalog';

export function agencySettingsCommands(catalog: ReturnType<typeof useAgencySettingsCatalog>, t: TFunction): (CommandItem & { to: string })[] {
  const items: (CommandItem & { to: string })[] = [];
  const common = { area: 'account', kind: 'setting' } as const;
  for (const { group, links } of catalog.groups) {
    const category = catalog.labels[group] ?? '';
    const categoryPath = categoryHref(group);
    items.push({ ...common, id: 'setting:' + categoryPath, label: category, subtitle: t('accountSettings.title'), to: categoryPath, icon: Folder });
    for (const entry of links) {
      const key = entry.path.split(/[=/]/).at(-1);
      const description = catalog.descriptions.get(entry.path);
      const aliases = t('accountSettings.searchTerms.' + key, { defaultValue: '' });
      const to = key === 'billing' && entry.path.endsWith('?section=billing')
        ? agencySettingsHref('/app/account/billing?section=billing') : agencySettingsHref(entry.path);
      items.push({
        ...common, id: 'setting:' + entry.path, to, label: getNavLabel(entry, t), icon: getNavIcon(entry.icon),
        subtitle: [category, description].filter(Boolean).join(' · '),
        keywords: [t('nav.accountSettings'), ...aliases.split('|')],
      });
    }
  }
  return items;
}

export function useAgencySettingsCommands() {
  const { t } = useTranslation();
  const catalog = useAgencySettingsCatalog();
  return useMemo(() => agencySettingsCommands(catalog, t), [catalog, t]);
}
