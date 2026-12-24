import { isFeatureEnabled } from '@/config/feature-flags';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { ORG_BILLING_ADMIN_PERMISSION } from '@/lib/org-billing-admin';
import { useTrustedSuppliers } from '@/queries/trustedSuppliers';
import { delegatedPortalBase } from './delegated-portal-paths';

export function useDelegatedPortalPath(supplierOrgId: string): string | null {
  const { flags } = useFeatureFlags();
  const { hasPermission } = useWorkspace();
  const mayOpen = isFeatureEnabled(flags, 'supplierDelegatedAccess') && hasPermission('short-rent', ORG_BILLING_ADMIN_PERMISSION);
  const { data } = useTrustedSuppliers(mayOpen);
  if (!mayOpen || !Array.isArray(data)) return null;
  const trusted = data.find((supplier) => supplier.supplierOrgId === supplierOrgId && supplier.delegatedAccessEnabled === true);
  return trusted ? `${delegatedPortalBase(trusted.id)}/services` : null;
}
