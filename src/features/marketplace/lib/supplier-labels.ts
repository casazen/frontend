import { getServiceCategoryLabel } from '@/lib/i18n-labels';
import { coverageLabels } from '@/lib/supplier-coverage';
import { grossCents } from '@/lib/supplier-pricing';
import type { TFunction } from 'i18next';
import { priceUnitLabel } from '@/features/supplier/services/lib/service-labels';
import { exactMoney } from '@/lib/exact-money';
import { formatWorkDuration } from '@/lib/work-duration';
import type { SupplierPicker, SupplierPickerService } from '@/types/service-request';
import type { SupplierServicePriceUnit } from '@/types/supplier-services';

/** «da 45,00 € a intervento»: with the cents, as every price of the Marketplace. */
function fromPrice(cents: number, unit: SupplierServicePriceUnit, t: TFunction, locale: string): string {
  return t('supplier.services.price.fromUnit', { amount: exactMoney(cents, locale), unit: priceUnitLabel(unit, t) });
}

export function servicePriceLabel(
  service: Pick<SupplierPickerService, 'priceFromCents' | 'priceUnit'>,
  t: TFunction,
  locale: string,
  trusted = false,
): string {
  if (service.priceFromCents == null) return t('supplier.services.price.onQuote');
  return fromPrice(trusted ? service.priceFromCents : grossCents(service.priceFromCents), service.priceUnit, t, locale);
}

export function supplierPriceLabel(supplier: SupplierPicker, t: TFunction, locale: string): string | null {
  if (supplier.priceFromCents == null || !supplier.priceFromUnit) return null;
  return fromPrice(supplier.hostOrigin ? supplier.priceFromCents : grossCents(supplier.priceFromCents), supplier.priceFromUnit, t, locale);
}

export function responseLabel(supplier: SupplierPicker, t: TFunction): string | null {
  const minutes = supplier.medianResponseMinutes;
  if (minutes == null) return null;
  return t('marketplace.respondsWithin', { time: formatWorkDuration(Math.max(1, minutes), t) });
}

/** «Pulizie · Como e Lecco»: what the supplier does and where. */
export function supplierReach(supplier: SupplierPicker, t: TFunction, locale: string): string {
  const areas = [...coverageLabels(supplier.coverage, t), ...supplier.comuni].slice(0, 3);
  return [supplier.categories.map((category) => getServiceCategoryLabel(category, t)).join(', '), new Intl.ListFormat(locale).format(areas)].filter(Boolean).join(' · ');
}

/** The price and the usual time to an answer on one line. */
export function supplierFacts(supplier: SupplierPicker, t: TFunction, locale: string): string | null {
  return [supplierPriceLabel(supplier, t, locale), responseLabel(supplier, t)].filter(Boolean).join(' · ') || null;
}
