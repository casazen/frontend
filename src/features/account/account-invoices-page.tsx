import { BillingAdminRequired } from '@/features/billing/components/billing-admin-required';
import { FiscalDocumentsPage } from '@/features/fiscal/documents/fiscal-documents-page';
import { FiscalDelegationPanel } from '@/features/fiscal/fiscal-delegation-panel';
import { useWorkspace } from '@/hooks/use-workspace';

// The organization owns the mandate. The document list retains its payment and property permissions.
export function AccountInvoicesPage() {
  const { hasPermission } = useWorkspace();
  if (!hasPermission('account', 'org.billing.manage')) return <BillingAdminRequired />;
  return <FiscalDocumentsPage administration={<FiscalDelegationPanel insideDocuments />} />;
}
