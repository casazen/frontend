import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/components/layout/page-header';
import { GuestSupplierOperations } from '@/features/guest-portal/guest-supplier-operations';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { AdminSuppliersList } from './components/admin-suppliers-list';
import { SupplierMarketplaceCard } from './components/supplier-marketplace-card';
import { SupplierIdentityReviews } from './supplier-identity-reviews';

export function AdminSuppliersPage() {
  const { flags } = useFeatureFlags();
  const { t } = useTranslation();

  return (
    <div className="space-y-6" data-testid="admin-suppliers-page">
      <PageHeader title={t('admin.suppliers.title')} description={t('admin.suppliers.description')} />
      <AdminSuppliersList />
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <SupplierMarketplaceCard />
        <SupplierIdentityReviews />
      </div>
      {flags.guestPortal && flags.guestPortalSupplierServices && <GuestSupplierOperations scope={{ role: 'admin' }} />}
    </div>
  );
}
