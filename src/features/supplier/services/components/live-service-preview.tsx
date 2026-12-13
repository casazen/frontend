import { useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { grossCents } from '@/lib/supplier-pricing';
import { getServiceCategoryLabel } from '@/lib/i18n-labels';
import { priceInputOf, type ServiceFormValues } from '../lib/service-form';
import { formatDuration, formatPrice } from '../lib/service-labels';
import { ServicePreviewCard } from './service-preview-card';

export function LiveServicePreview({ photoUrl }: { photoUrl?: string | null }) {
  const { t, i18n } = useTranslation();
  const { control } = useFormContext<ServiceFormValues>();
  const values = useWatch({ control });
  const price = priceInputOf({ priceMode: values.priceMode ?? 'fixed', fixedUnit: values.fixedUnit ?? 'PerJob', amount: values.amount ?? '' });
  const customerPrice = { ...price, priceFromCents: price.priceFromCents == null ? null : grossCents(price.priceFromCents) };

  return (
    <ServicePreviewCard
      name={values.name ?? ''}
      summary={values.summary ?? ''}
      categoryLabel={values.category ? getServiceCategoryLabel(values.category, t) : undefined}
      priceLabel={formatPrice(customerPrice, t, i18n.language)}
      durationLabel={formatDuration(values.durationMinutes ?? null, t)}
      includesVat={values.pricesIncludeVat ?? false}
      supplementCount={(values.supplements ?? []).filter((supplement) => (supplement?.label ?? '').trim() !== '').length}
      photoUrl={photoUrl}
    />
  );
}
