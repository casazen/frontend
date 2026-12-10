import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { getManifestEntry, getNavChildren, isEntryAvailable, type RouteManifestEntry, type SettingsGroup } from '@/config/route-manifest';
import { useCommercialRouteAccess } from '@/hooks/use-commercial-profile';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { propertySettingsOptions } from '@/features/settings/property-settings-options';
import { PropertySettingsLinks } from '@/features/settings/property-settings-links';
import { groupSettingsEntries } from '@/features/settings/settings-groups';
import { SettingsLinkGroups } from '@/features/settings/settings-link-groups';
import { PORTAL_SECTIONS } from './portal-sections';
import type { JumpSection } from './settings-jump-nav';

const configurationPages: { path: string; group: SettingsGroup; label?: string }[] = [
  { path: '/app/short-rent/vetrina', group: 'website' },
  { path: '/app/long-rent/properties', group: 'workspace', label: 'accountSettings.longRentProperties' },
  { path: '/app/account/people', group: 'workspace' },
  { path: '/app/account/people/roles', group: 'workspace', label: 'team.roles.title' },
  { path: '/app/account/people/invite', group: 'workspace', label: 'team.invite.cta' },
  { path: '/app/account/properties', group: 'workspace' },
  { path: '/app/account/owners', group: 'workspace' },
  { path: '/app/account/channel-commissions', group: 'money' },
  { path: '/app/account/owner-settlement', group: 'money' },
  { path: '/app/account/settlement-companies', group: 'money' },
];

const sectionGroups = { company: 'workspace', payments: 'money', billing: 'money', privacy: 'compliance' } as const;

export function AgencySettingsDirectory({ sections }: { sections: readonly JumpSection[] }) {
  const { t } = useTranslation();
  const { contexts, hasPermission } = useWorkspace();
  const { flags } = useFeatureFlags();
  const canOpen = useCommercialRouteAccess();
  const [query, setQuery] = useState('');
  const entries = new Map<string, RouteManifestEntry>();
  const hub = getManifestEntry('/app/account/settings')!;
  for (const section of sections) {
    entries.set(section.id, { ...hub, path: hub.path + '?section=' + section.id, navKey: undefined, navLabel: section.label, settingsGroup: sectionGroups[section.id] });
  }
  for (const page of configurationPages) {
    const entry = getManifestEntry(page.path);
    if (entry && contexts.some(context => context.contextKey === entry.context) && isEntryAvailable(entry, hasPermission, flags, canOpen)) {
      entries.set(entry.path, { ...entry, navKey: page.label ?? entry.navKey, settingsGroup: page.group });
    }
  }
  const children = (path: string) => getNavChildren(path, hasPermission, flags, canOpen);
  for (const { contextKey } of contexts) {
    if (contextKey !== 'short-rent' && contextKey !== 'long-rent') continue;
    const root = '/app/' + contextKey + '/settings';
    for (const entry of children(root)) {
      // These editors already appear in the account sections. The two rental areas also share plan and invitation pages.
      if (['nav.organization', 'nav.billing', 'nav.stripeConnect'].includes(entry.navKey ?? '')) continue;
      const key = entry.path.startsWith(root + '/') ? entry.path.slice(root.length) : entry.path;
      if (!entries.has(key)) entries.set(key, entry);
      for (const child of children(entry.path)) {
        if (child.path.startsWith(root + '/')) entries.set(child.path, { ...child, settingsGroup: child.settingsGroup ?? entry.settingsGroup });
      }
    }
  }
  const shortProperties = contexts.some(({ contextKey }) => contextKey === 'short-rent') && hasPermission('short-rent', 'property.read') && canOpen('/app/short-rent/properties');
  if (shortProperties) {
    for (const [section, label] of Object.entries(PORTAL_SECTIONS)) {
      entries.set('portal-' + section, { ...hub, path: hub.path + '?portal=' + section, navKey: label, settingsGroup: 'reference', icon: 'Landmark' });
    }
  }
  const labels = {
    reference: t('accountSettings.portals.title'),
    channels: t('nav.settingsGroups.channels'),
    workspace: t('accountSettings.groups.agency'),
    money: t('accountSettings.groups.money'),
    website: t('nav.settingsGroups.website'),
    operations: t('accountSettings.groups.operations'),
    communication: t('nav.settingsGroups.communication'),
    compliance: t('accountSettings.groups.compliance'),
  };
  const descriptions = new Map<string, string>();
  for (const entry of entries.values()) {
    const id = entry.path.split(/[=/]/).at(-1);
    const hint = t('accountSettings.descriptions.' + id, { defaultValue: '' });
    if (hint) descriptions.set(entry.path, hint);
  }
  const groups = groupSettingsEntries([...entries.values()], query, t, labels, descriptions);
  const options = shortProperties ? propertySettingsOptions(t, query, hasPermission('short-rent', 'property.write') && canOpen('/app/short-rent/properties/create')) : [];

  return (
    <div className="space-y-5">
      <label className="relative block">
        <Search aria-hidden="true" className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input type="search" className="min-h-11 ps-10" aria-label={t('workspaceView.search')} placeholder={t('workspaceView.search')} value={query} onChange={event => setQuery(event.target.value)} />
      </label>
      {options.length > 0 && <PropertySettingsLinks options={options} searching={Boolean(query.trim())} />}
      {!options.length && !groups.length && <p role="status">{t('workspaceView.noMatches')}</p>}
      <SettingsLinkGroups groups={groups} labels={labels} descriptions={descriptions} />
    </div>
  );
}
