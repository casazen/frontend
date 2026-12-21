import type { TFunction } from 'i18next';
import { isFeatureEnabled, type FeatureFlags } from '@/config/feature-flags';
import { formatPrice } from '@/features/supplier/services/lib/service-labels';
import { formatMoney } from '@/features/supplier/services/lib/service-money';
import { commissionCents, grossCents } from '@/lib/supplier-pricing';
import type { HostSupplierService } from '@/types/host-supplier-catalog';
import type { SupplierPicker } from '@/types/service-request';
import { isCatalogService, type RequestValues } from './request-model';

export function priceLine(values: RequestValues, t: TFunction, language: string, trusted: boolean): string {
  if (!isCatalogService(values.serviceId)) return t('requestWizard.review.priceTbd');
  if (trusted && values.serviceEstimateCents !== null) return formatMoney(values.serviceEstimateCents, language);
  if (values.serviceEstimateCents !== null) return t('requestWizard.review.priceEstimate', {
    price: formatMoney(grossCents(values.serviceEstimateCents), language),
    net: formatMoney(values.serviceEstimateCents, language),
    fee: formatMoney(commissionCents(values.serviceEstimateCents), language),
  });
  if (values.serviceRequiresQuote) return t('requestWizard.review.priceQuote');
  if (values.servicePriceFromCents !== null) {
    return t('requestWizard.review.priceFrom', {
      price: formatPrice({ requiresQuote: false, priceFromCents: trusted ? values.servicePriceFromCents : grossCents(values.servicePriceFromCents), priceUnit: values.servicePriceUnit as HostSupplierService['priceUnit'] }, t, language),
    });
  }
  return t('requestWizard.review.priceTbd');
}

// The server charges in the app every request to a marketplace supplier while online payments are on; the host's own supplier is paid
// outside CasaZen, as agreed with it, and the CasaZen guarantee covers only the marketplace.
export function paidInApp(flags: Partial<FeatureFlags> | undefined, supplier: Pick<SupplierPicker, 'hostOrigin'> | undefined): boolean {
  return isFeatureEnabled(flags, 'supplierOnlinePayments') && supplier !== undefined && supplier.hostOrigin !== true;
}
