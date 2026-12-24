import type { TFunction } from 'i18next';
import type { NavCountKey, NavGroup, RouteManifestEntry } from '@/config/route-manifest';

export function getNavLabel(entry: RouteManifestEntry, t: TFunction): string {
  if (entry.navKey) {
    return t(entry.navKey);
  }
  return entry.navLabel ?? entry.path;
}

/**
 * The name of an entry on the tabs of its section: the name of the page (`navTabKey`) when the menu names the whole section («Impostazioni»
 * in the menu, «Organizzazione» on the tab), otherwise the name of the menu.
 */
export function getNavTabLabel(entry: RouteManifestEntry, t: TFunction): string {
  return entry.navTabKey ? t(entry.navTabKey) : getNavLabel(entry, t);
}

export function getNavBarLabel(entry: RouteManifestEntry, t: TFunction): string | null {
  return entry.navBarKey ? t(entry.navBarKey) : null;
}

// The keys are written out (`*Key:` properties) so that the i18n test finds a missing translation.
const NAV_GROUP_LABELS: Record<NavGroup, { labelKey: string }> = {
  everyday: { labelKey: 'nav.group.everyday' },
  offer: { labelKey: 'nav.group.offer' },
  management: { labelKey: 'nav.group.management' },
  portfolio: { labelKey: 'nav.group.portfolio' },
  work: { labelKey: 'nav.group.work' },
  activity: { labelKey: 'nav.group.activity' },
  platform: { labelKey: 'nav.group.platform' },
  account: { labelKey: 'nav.group.account' },
  owners: { labelKey: 'nav.group.owners' },
  support: { labelKey: 'nav.group.support' },
  content: { labelKey: 'nav.group.content' },
  system: { labelKey: 'nav.group.system' },
  stays: { labelKey: 'nav.group.stays' },
  properties: { labelKey: 'nav.group.properties' },
  services: { labelKey: 'nav.group.services' },
  administration: { labelKey: 'nav.group.administration' },
  contracts: { labelKey: 'nav.group.contracts' },
  estate: { labelKey: 'nav.group.estate' },
  fiscal: { labelKey: 'nav.group.fiscal' },
};

export function getNavGroupLabel(group: NavGroup, t: TFunction): string {
  return t(NAV_GROUP_LABELS[group].labelKey);
}

const NAV_COUNT_LABELS: Record<NavCountKey, { labelKey: string }> = {
  bookingRequests: { labelKey: 'nav.count.bookingRequests' },
  supplierRequests: { labelKey: 'nav.count.supplierRequests' },
  supplierDisputes: { labelKey: 'nav.count.supplierDisputes' },
  compliance: { labelKey: 'nav.count.compliance' },
  activities: { labelKey: 'nav.count.activities' },
  approvals: { labelKey: 'nav.toApprove' },
  verifications: { labelKey: 'nav.verifications' },
  alloggiati: { labelKey: 'nav.count.alloggiati' },
  istat: { labelKey: 'nav.count.istat' },
  cin: { labelKey: 'nav.count.cin' },
  messages: { labelKey: 'nav.count.messages' },
  paymentsToCollect: { labelKey: 'nav.count.paymentsToCollect' },
  guestRequests: { labelKey: 'nav.count.guestRequests' },
  supplierSetup: { labelKey: 'nav.count.supplierSetup' },
  settingsTodo: { labelKey: 'nav.count.supplierSetup' },
  staffInvoices: { labelKey: 'nav.count.staffInvoices' },
  staffDisputes: { labelKey: 'nav.count.staffDisputes' },
  staffPayments: { labelKey: 'nav.count.staffPayments' },
  staffAssist: { labelKey: 'nav.count.staffAssist' },
  staffJobs: { labelKey: 'nav.count.staffJobs' },
  staffWorkspaces: { labelKey: 'nav.count.staffWorkspaces' },
  longRentDeadlines: { labelKey: 'nav.count.longRentDeadlines' },
  longRentRents: { labelKey: 'nav.count.longRentRents' },
  longRentLeases: { labelKey: 'nav.count.longRentLeases' },
  longRentRequests: { labelKey: 'nav.count.longRentRequests' },
};

export function getNavCountLabel(key: NavCountKey, count: number, t: TFunction): string {
  return t(NAV_COUNT_LABELS[key].labelKey, { count });
}
