import { createElement, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, ConciergeBell } from 'lucide-react';
import { InfoCard } from '@/components/shared/calm';
import { Button } from '@/components/ui/button';
import { describeAmenity, type AmenityGroup } from '@/lib/public-amenities';
import { cn } from '@/lib/utils';
import { useAmenityLabels } from '@/queries/use-amenity-catalog';

interface PropertyAmenitiesGridProps {
  amenities: string[];
}

const SHOWN = 9;

// One colour per family of services, so that a long list is read by groups at a glance; the name is always written next to the icon.
const GROUP_TONE: Record<AmenityGroup, string> = {
  connectivity: 'bg-info-soft text-info-foreground',
  climate: 'bg-warning-soft text-warning-foreground',
  kitchen: 'bg-primary-soft text-primary-text',
  laundry: 'bg-info-soft text-info-foreground',
  outdoor: 'bg-success-soft text-success-foreground',
  parking: 'bg-muted text-foreground/80',
  wellness: 'bg-success-soft text-success-foreground',
  family: 'bg-primary-soft text-primary-text',
  accessibility: 'bg-info-soft text-info-foreground',
  safety: 'bg-danger-soft text-danger-foreground',
  other: 'bg-muted text-foreground/80',
};

export function PropertyAmenitiesGrid({ amenities }: PropertyAmenitiesGridProps) {
  const { t } = useTranslation();
  const amenityLabel = useAmenityLabels();
  const [all, setAll] = useState(false);

  if (!amenities.length) return null;

  const hidden = amenities.length - SHOWN;
  const shown = all ? amenities : amenities.slice(0, SHOWN);

  return (
    <InfoCard
      icon={ConciergeBell}
      title={t('property.form.amenities.title')}
      status={<span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold tabular-nums text-foreground/80">{amenities.length}</span>}
      data-testid="property-amenities"
    >
      <ul role="list" className="@container grid grid-cols-1 gap-2 @xs:grid-cols-2 @xl:grid-cols-3">
        {shown.map((amenity) => {
          const described = describeAmenity(amenity);
          return (
            <li key={amenity} className="flex min-w-0 items-center gap-2.5 rounded-xl border border-border/70 bg-background px-2.5 py-2 text-sm">
              <span aria-hidden="true" className={cn('cz-icon-tile rounded-lg [--cz-icon-size:1rem] [--cz-icon-tile-size:2rem]', GROUP_TONE[described?.group ?? 'other'])}>
                {createElement(described?.icon ?? Check, { strokeWidth: 1.75 })}
              </span>
              <span className="min-w-0 break-words font-medium">{amenityLabel(amenity)}</span>
            </li>
          );
        })}
      </ul>
      {hidden > 0 ? (
        <div>
          <Button type="button" variant="ghost" size="sm" className="-ms-2 min-h-11 px-2 text-primary-text" aria-expanded={all} onClick={() => setAll((value) => !value)} data-testid="property-amenities-toggle">
            {all ? t('property.detail.amenitiesLess') : t('property.detail.amenitiesMore', { count: hidden })}
          </Button>
        </div>
      ) : null}
    </InfoCard>
  );
}
