import { useTranslation } from 'react-i18next';
import { RouteTabs } from '@/components/ui/route-tabs';
import { useFeatureFlags } from '@/hooks/use-feature-flags';

export const EARNINGS_PATH = '/app/supplier/earnings';
export const INVOICES_PATH = '/app/supplier/invoices';

/**
 * The two tabs of «Incassi e fatture» (board 66): the earnings, only while online payments are on, and the invoices. Without the earnings
 * there is one page only, so no tab is drawn.
 */
export function SupplierMoneyTabs() {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  if (!flags.supplierOnlinePayments) return null;
  return (
    <RouteTabs
      label={t('nav.sectionLabel', { section: t('nav.supplierMoney') })}
      items={[
        { href: EARNINGS_PATH, label: t('nav.supplierEarnings'), testId: 'supplier-money-tab-earnings' },
        { href: INVOICES_PATH, label: t('nav.supplierInvoices'), testId: 'supplier-money-tab-invoices' },
      ]}
      selectTestId="supplier-money-tab-select"
    />
  );
}
