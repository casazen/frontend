import { getManifestEntry, isEntryAvailable } from './route-manifest';

// Keep paths, permissions and feature switches in the manifest. These groups describe
// staff tasks across menu sections, including pages that have no sidebar entry.
export const STAFF_PATHS = {
  support: ['users', 'workspaces', 'invite-qr', 'property-preparation', 'onboarding-assist'],
  suppliers: ['suppliers', 'suppliers/payments', 'suppliers/invite', 'service-disputes'],
  fiscal: ['settings/invoicing', 'platform-invoices', 'billing', 'sdi-usage', 'settings/e-invoicing-service'],
  rules: ['cin', 'compliance/tax-rates', 'compliance/ltr-reference-data', 'compliance/istat-regions'],
  operations: ['jobs', 'agents', 'integrations', 'settings', 'profile'],
  // The AI playground needs its own server grant. Only AgentPlaygroundLink may offer it.
  content: ['ai', 'seo', 'marketing', 'demo'],
};

export type StaffPath = keyof typeof STAFF_PATHS;

const shortLabels: Record<string, string> = {
  'invite-qr': 'admin.staff.qr',
  'settings/invoicing': 'admin.staff.issuer',
  'settings/e-invoicing-service': 'admin.staff.service',
};

export function staffSteps(group: StaffPath, allowed: (path: string) => boolean) {
  return STAFF_PATHS[group].flatMap(step => {
    const href = '/app/admin/' + step;
    const label = shortLabels[step] ?? getManifestEntry(href)?.navKey;
    return label && allowed(href) ? [{ href, label }] : [];
  });
}

export function staffAccess(
  hasPermission: Parameters<typeof isEntryAvailable>[1],
  flags: Parameters<typeof isEntryAvailable>[2],
  canOpenPath: Parameters<typeof isEntryAvailable>[3],
) {
  return (path: string) => {
    const entry = getManifestEntry(path.split('?')[0]);
    return !!entry && entry.context === 'admin' && isEntryAvailable(entry, hasPermission, flags, canOpenPath);
  };
}
