import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ChevronDown, Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatCurrency } from '@/lib/utils';
import { useAmenityLabels } from '@/queries/use-amenity-catalog';
import type { PropertyDetailDto } from '@/types';
import { propertyEditPath } from '../properties-paths';
import { formatPropertyLocation } from '../property-location';

export function PropertyMoreDetails({ property, canWrite, id, defaultOpen = false }: { property: PropertyDetailDto; canWrite: boolean; id?: string; defaultOpen?: boolean }) {
  const { t } = useTranslation();
  const amenityLabel = useAmenityLabels();
  const [open, setOpen] = useState(defaultOpen);
  const description = property.description?.trim();
  const rules = property.houseRules?.trim();
  const facts = [
    [t('property.more.address'), formatPropertyLocation(property)],
    [t('property.hero.bedrooms', { count: property.bedrooms }), property.bedrooms],
    [t('property.hero.bathrooms', { count: property.bathrooms }), property.bathrooms],
    [t('property.info.nightlyRate'), formatCurrency(property.nightlyRate, property.currency)],
    [t('property.info.cleaning'), formatCurrency(property.cleaningFee, property.currency)],
    [t('property.info.deposit'), formatCurrency(property.damageDeposit, property.currency)],
    [t('property.info.timezone'), property.timezone],
  ] as const;

  return (
    <details id={id} open={open} onToggle={(event) => setOpen(event.currentTarget.open)} className="group min-w-0 scroll-mt-6 rounded-lg border border-border bg-card max-md:rounded-[10px]" data-testid="property-more-details">
      <summary className="flex min-h-14 cursor-pointer max-md:min-h-12 list-none items-center justify-between gap-3 rounded-lg px-4 text-base font-semibold focus-visible:outline-2 focus-visible:outline-ring sm:px-5 [&::-webkit-details-marker]:hidden">
        <h2 className="text-base font-semibold">{t('property.more.title')}</h2>
        <ChevronDown aria-hidden="true" className="size-4 shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none" />
      </summary>
      <div className="grid min-w-0 gap-3.5 border-t border-border/70 px-4 py-4 text-[0.8125rem] max-md:gap-2.5 max-md:px-3.5 max-md:pb-3.5 max-md:pt-2.5 sm:px-5">
        <dl className="grid min-w-0 gap-x-6 gap-y-3 max-md:gap-y-1.5 max-md:text-sm md:grid-cols-2 lg:grid-cols-4">
          {facts.map(([label, value]) => (
            <div key={label} className="min-w-0 max-md:flex max-md:justify-between max-md:gap-3">
              <dt className="text-foreground/70 md:text-xs">{label}</dt>
              <dd className="min-w-0 break-words font-medium tabular-nums max-md:text-right md:font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
        {description || canWrite ? <TextBlock title={t('property.detail.description')}>{description || t('property.detail.noDescription')}</TextBlock> : null}
        {rules ? <TextBlock title={t('property.form.houseRules')}>{rules}</TextBlock> : null}
        {property.amenities.length > 0 ? <TextBlock title={t('property.form.amenities.title')}>{property.amenities.map(amenityLabel).join(' · ')}</TextBlock> : null}
        {canWrite ? (
          <Button asChild variant="outline" size="sm" className="justify-self-start max-md:w-full">
            <Link to={propertyEditPath(property.id)} data-testid="property-edit-description"><Pencil aria-hidden="true" className="size-4" />{t('property.detail.edit')}</Link>
          </Button>
        ) : null}
      </div>
    </details>
  );
}

function TextBlock({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="min-w-0 max-w-prose">
      <h3 className="font-semibold">{title}</h3>
      <p className="whitespace-pre-line break-words">{children}</p>
    </div>
  );
}
