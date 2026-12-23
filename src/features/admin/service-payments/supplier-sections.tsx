import { useTranslation } from 'react-i18next';
import { DeskTabs } from '@/components/shared/desk/desk-header';
import { useAdminServicePaymentCounts } from '@/queries/use-admin-service-payments';
import { STAFF_SERVICE_PAYMENTS_PATH, STAFF_SUPPLIERS_PATH } from './paths';

export function StaffSupplierSections({ current }: { current: 'suppliers' | 'payments' }) {
  const { t } = useTranslation();
  const counts = useAdminServicePaymentCounts().data;
  return (
    <DeskTabs
      label={t('admin.suppliers.title')}
      selectLabel={t('desk.section')}
      items={[
        { label: t('nav.suppliers'), href: STAFF_SUPPLIERS_PATH, current: current === 'suppliers' },
        { label: t('nav.supplierPayments'), href: STAFF_SERVICE_PAYMENTS_PATH, current: current === 'payments', count: counts?.review, countLabel: counts ? t('admin.servicePayments.toCheck', { count: counts.review }) : undefined },
      ]}
    />
  );
}
