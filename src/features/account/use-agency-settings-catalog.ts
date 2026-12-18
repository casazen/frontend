import { useMemo } from 'react';
import type { TFunction } from 'i18next';
import type { WorkspaceContextValue } from '@/contexts/workspace-context';
import { isFeatureEnabled, type FeatureFlags } from '@/config/feature-flags';
import { useTranslation } from 'react-i18next';
import { getManifestEntry, getNavChildren, isEntryAvailable, type RouteManifestEntry, type SettingsGroup } from '@/config/route-manifest';
import { useCommercialRouteAccess } from '@/hooks/use-commercial-profile';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { canOpenHouseGuide, propertySettingsOptions } from '@/features/settings/property-settings-options';
import { groupSettingsEntries } from '@/features/settings/settings-groups';
import { PORTAL_SECTIONS } from './portal-sections';
import { reachableEntry } from './account-home-model';
import { isOrgBillingAdmin } from '@/lib/org-billing-admin';

const configurationPages: { path: string; group: SettingsGroup; label?: string }[] = [
  { path: '/app/short-rent/vetrina', group: 'website' },
  { path: '/app/long-rent/properties', group: 'business', label: 'accountSettings.longRentProperties' },
  { path: '/app/account/people', group: 'workspace' },
  { path: '/app/account/people/roles', group: 'workspace', label: 'team.roles.title' },
  { path: '/app/account/people/invite', group: 'workspace', label: 'team.invite.cta' },
  { path: '/app/account/properties', group: 'business' },
  { path: '/app/account/owners', group: 'workspace' },
  { path: '/app/account/channel-commissions', group: 'money' },
  { path: '/app/account/owner-settlement', group: 'money' },
  { path: '/app/account/settlement-companies', group: 'money' },
];

const directoryOrder: SettingsGroup[] = ['workspace', 'operations', 'reference', 'business', 'channels', 'access', 'website', 'communication', 'money'];
const topicOf: Record<string, SettingsGroup> = {
  'nav.trustedSuppliers': 'operations',
  'guestPortal.host.title': 'access',
  'nav.identification': 'access',
  'nav.policeSender': 'reference',
  'nav.taxProfile': 'money',
  'nav.billingSetup': 'money',
};

const sectionGroups: Record<string, SettingsGroup> = { company: 'workspace', payments: 'money', mandates: 'money', billing: 'money', privacy: 'workspace' } as const;

export function useAgencySettingsCatalog() {
  const { t } = useTranslation();
  const { contexts, hasPermission } = useWorkspace();
  const { flags } = useFeatureFlags();
  const canOpen = useCommercialRouteAccess();
  return useMemo(() => buildCatalog(t, { contexts, hasPermission }, flags, canOpen), [t, contexts, hasPermission, flags, canOpen]);
}

export function canOpenMandates({ contexts, hasPermission }: Pick<WorkspaceContextValue, 'contexts' | 'hasPermission'>, flags: FeatureFlags, canOpen: (path: string) => boolean) {
  const financial = getManifestEntry('/app/account/owners/:ownerId/financial');
  return !!financial && isOrgBillingAdmin(contexts) && isFeatureEnabled(flags, 'ownerMandateRepresentation')
    && isEntryAvailable(financial, hasPermission, flags, canOpen);
}

function buildCatalog(t: TFunction, reach: Pick<WorkspaceContextValue, 'contexts' | 'hasPermission'>, flags: FeatureFlags, canOpen: (path: string) => boolean) {
  const { contexts, hasPermission } = reach;
  const showPayments = canOpen('/app/short-rent/settings/payments') && reachableEntry(['/app/short-rent/settings/payments'], reach);
  const sections = [
    { id: 'company', label: t('nav.organization') },
    ...(canOpenMandates(reach, flags, canOpen) ? [{ id: 'mandates', label: t('ownerMandate.clause.settings') }] : []),
    ...(showPayments ? [{ id: 'payments', label: t('settings.connectPaymentsTitle') }] : []),
    ...(reachableEntry(['/app/account/billing'], reach) ? [{ id: 'billing', label: t('accountSettings.billing.title') }] : []),
    ...(isOrgBillingAdmin(contexts) ? [{ id: 'privacy', label: t('accountSettings.privacy.title') }] : []),
  ];
  const entries = new Map<string, RouteManifestEntry>();
  const hub = getManifestEntry('/app/account/settings')!;
  for (const section of sections) {
    entries.set(section.id, { ...hub, path: hub.path + '?section=' + section.id, navKey: undefined, navLabel: section.label, settingsGroup: sectionGroups[section.id] });
  }
  for (const page of configurationPages) {
    const entry = getManifestEntry(page.path);
    if (entry && !(flags.longRentInternal && entry.context === 'long-rent') && contexts.some(context => context.contextKey === entry.context) && isEntryAvailable(entry, hasPermission, flags, canOpen)) {
      entries.set(entry.path, { ...entry, navKey: page.label ?? entry.navKey, settingsGroup: page.group });
    }
  }
  const children = (path: string) => getNavChildren(path, hasPermission, flags, canOpen);
  for (const { contextKey } of contexts) {
    if (contextKey !== 'short-rent' && (contextKey !== 'long-rent' || flags.longRentInternal)) continue;
    const root = '/app/' + contextKey + '/settings';
    for (const entry of children(root)) {
      // These editors already appear in the account sections. The two rental areas also share plan and invitation pages.
      if (['nav.organization', 'nav.billing', 'nav.stripeConnect'].includes(entry.navKey ?? '')) continue;
      const key = entry.path.startsWith(root + '/') ? entry.path.slice(root.length) : entry.path;
      if (!entries.has(key)) entries.set(key, { ...entry, settingsGroup: topicOf[entry.navKey ?? ''] ?? entry.settingsGroup });
      for (const child of children(entry.path)) {
        if (child.path.startsWith(root + '/')) entries.set(child.path, { ...child, settingsGroup: child.settingsGroup ?? entry.settingsGroup });
      }
    }
  }
  const shortProperties = contexts.some(({ contextKey }) => contextKey === 'short-rent') && hasPermission('short-rent', 'property.read') && canOpen('/app/short-rent/properties');
  if (shortProperties) {
    const canEdit = hasPermission('short-rent', 'property.write') && canOpen('/app/short-rent/properties/create');
    for (const option of propertySettingsOptions(t, '', canEdit, canOpenHouseGuide(hasPermission, flags, canOpen))) {
      entries.set('property-' + option.key, { ...hub, path: hub.path + '?option=' + option.key, navKey: undefined, navLabel: option.label,
        settingsGroup: option.key === 'ical' ? 'channels' : 'business', icon: option.key === 'ical' ? 'Calendar' : 'Building2' });
    }
    for (const [section, label] of Object.entries(PORTAL_SECTIONS)) {
      entries.set('portal-' + section, { ...hub, path: hub.path + '?portal=' + section, navKey: label, settingsGroup: 'reference', icon: 'Landmark' });
    }
  }
  const labels: Partial<Record<SettingsGroup, string>> = {
    reference: t('accountSettings.portals.title'),
    channels: t('accountSettings.groups.channels'),
    business: t('accountSettings.groups.properties'),
    access: t('accountSettings.groups.guests'),
    workspace: t('accountSettings.groups.agency'),
    money: t('accountSettings.groups.money'),
    website: t('nav.settingsGroups.website'),
    operations: t('accountSettings.groups.operations'),
    communication: t('accountSettings.groups.communication'),
    compliance: t('accountSettings.groups.compliance'),
  };
  const descriptions = new Map<string, string>();
  for (const entry of entries.values()) {
    const id = entry.path.split(/[=/]/).at(-1);
    const hint = t('accountSettings.descriptions.' + id, { defaultValue: '' });
    if (hint) descriptions.set(entry.path, hint);
  }
  const groups = reachableEntry([hub.path], reach) && canOpen(hub.path)
    ? groupSettingsEntries([...entries.values()], '', t, labels, descriptions)
    : [];
  groups.sort((a, b) => directoryOrder.indexOf(a.group) - directoryOrder.indexOf(b.group));

  return { groups, labels, descriptions };
}
