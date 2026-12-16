import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Bath, BedDouble, CalendarCheck, Users, Wallet } from 'lucide-react';
import { stayDateOf } from '@/features/bookings/lib/booking-price';
import { displayableMediaUrls } from '@/lib/media-url';
import { formatStayDate } from '@/lib/stay-dates';
import { formatCurrency } from '@/lib/utils';
import type { PropertyDetailDto } from '@/types';
import { IconStatTile } from '@/components/shared/icon-stat-tile';

/** The strip under the title of every tab of a property: its cover and the numbers a host checks first. */
export function PropertyHero({ property }: { property: PropertyDetailDto }) {
  const { t, i18n } = useTranslation();
  const cover = displayableMediaUrls(property.photoUrls)[0];
  const [failedCover, setFailedCover] = useState<string | null>(null);
  const nextCheckIn = property.bookingsSummary.nextCheckIn;
  const nextArrival = nextCheckIn ? formatStayDate(stayDateOf(nextCheckIn), i18n.language, { day: 'numeric', month: 'short' }) : '';

  return (
    <section
      aria-label={t('property.hero.label')}
      className="@container flex min-w-0 items-stretch gap-4 border-y border-border py-3"
      data-testid="property-hero"
    >
      {cover && cover !== failedCover && (
        <div className="relative hidden w-40 shrink-0 overflow-hidden rounded-md sm:block">
          <img src={cover} alt="" className="absolute inset-0 size-full object-cover" onError={() => setFailedCover(cover)} />
        </div>
      )}
      <ul role="list" className="grid min-w-0 flex-1 grid-cols-2 gap-2 @xl:grid-cols-3 @4xl:grid-cols-5">
        <IconStatTile icon={BedDouble} label={t('property.hero.bedrooms', { count: property.bedrooms })}>
          {property.bedrooms}
        </IconStatTile>
        <IconStatTile icon={Bath} tone="info" label={t('property.hero.bathrooms', { count: property.bathrooms })}>
          {property.bathrooms}
        </IconStatTile>
        <IconStatTile icon={Users} tone="success" label={t('property.hero.guests')}>
          {property.maxGuests}
        </IconStatTile>
        <IconStatTile icon={Wallet} tone="warning" label={t('property.hero.nightly')}>
          {formatCurrency(property.nightlyRate, property.currency)}
        </IconStatTile>
        <IconStatTile icon={CalendarCheck} tone="info" label={t('property.hero.nextArrival')} className="col-span-2 @xl:col-span-2 @4xl:col-span-1">
          {nextArrival || t('property.hero.noArrival')}
        </IconStatTile>
      </ul>
    </section>
  );
}
