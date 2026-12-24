import { getServiceCategoryLabel } from '@/lib/i18n-labels';
import { coverageLabels } from '@/lib/supplier-coverage';
import { grossCents } from '@/lib/supplier-pricing';
import type { TFunction } from 'i18next';
import { priceUnitLabel } from '@/features/supplier/services/lib/service-labels';
import { exactMoney } from '@/lib/exact-money';
import { formatWorkDuration } from '@/lib/work-duration';
import type { SupplierPicker, SupplierPickerService } from '@/types/service-request';
import type { SupplierServicePriceUnit } from '@/types/supplier-services';

const JOB_WORDS: Record<string, string> = { cleaning: 'cleaning', laundry: 'delivery', linen: 'delivery', maintenance: 'visit' };

function unitWords(unit: SupplierServicePriceUnit, category: string | undefined, t: TFunction): string {
  if (unit === 'PerHour') return t('marketplace.supplierCard.per.hour');
  const word = unit === 'PerJob' && category ? JOB_WORDS[category] : undefined;
  return word ? t(`marketplace.supplierCard.per.${word}`) : priceUnitLabel(unit, t);
}

/** «da 45,00 € a pulizia»: with the cents, as every price of the Marketplace. */
function fromPrice(cents: number, unit: SupplierServicePriceUnit, category: string | undefined, t: TFunction, locale: string): string {
  return t('supplier.services.price.fromUnit', { amount: exactMoney(cents, locale), unit: unitWords(unit, category, t) });
}

export function ratingLabel(supplier: SupplierPicker, locale: string): string | null {
  return supplier.rating == null ? null : supplier.rating.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

export function servicePriceLabel(
  service: Pick<SupplierPickerService, 'category' | 'priceFromCents' | 'priceUnit'>,
  t: TFunction,
  locale: string,
  trusted = false,
): string {
  if (service.priceFromCents == null) return t('supplier.services.price.onQuote');
  return fromPrice(trusted ? service.priceFromCents : grossCents(service.priceFromCents), service.priceUnit, service.category, t, locale);
}

export function supplierPriceLabel(supplier: SupplierPicker, t: TFunction, locale: string): string | null {
  if (supplier.priceFromCents == null || !supplier.priceFromUnit) return null;
  const cheapest = supplier.services?.find((service) => service.priceFromCents === supplier.priceFromCents && service.priceUnit === supplier.priceFromUnit);
  const category = cheapest?.category ?? (supplier.categories.length === 1 ? supplier.categories[0] : undefined);
  return fromPrice(supplier.hostOrigin ? supplier.priceFromCents : grossCents(supplier.priceFromCents), supplier.priceFromUnit, category, t, locale);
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
