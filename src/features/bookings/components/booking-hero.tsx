import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Building2, LogIn, LogOut, Moon, Users, Wallet } from 'lucide-react';
import { IconStatTile } from '@/components/shared/icon-stat-tile';
import { useWorkspace } from '@/hooks/use-workspace';
import { displayableMediaUrls } from '@/lib/media-url';
import { formatStayDate, todayInRome } from '@/lib/stay-dates';
import { formatCurrency } from '@/lib/utils';
import { useProperty } from '@/queries/use-properties';
import type { Booking } from '@/types';
import { bookingNights, stayDateOf } from '../lib/booking-price';

/** The strip over the tabs that are not Soggiorno: the photo of the flat and the numbers of the stay, so the check-in, the payment and the history are never read out of context. */
export function BookingHero({ booking }: { booking: Booking }) {
  const { t, i18n } = useTranslation();
  const { hasPermission } = useWorkspace();
  const property = useProperty(hasPermission('short-rent', 'property.read') ? booking.propertyId : '').data;
  const cover = displayableMediaUrls(property?.photoUrls)[0];
  const [failedCover, setFailedCover] = useState<string>();
  const thisYear = todayInRome().slice(0, 4);
  const day = (value: string) => {
    const stay = stayDateOf(value);
    return (
      <time dateTime={stay}>
        {formatStayDate(stay, i18n.language, stay.startsWith(thisYear) ? { weekday: 'short', day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' })}
      </time>
    );
  };

  return (
    <section
      aria-label={t('booking.hero.label')}
      className="@container flex min-w-0 items-stretch gap-4 rounded-2xl border border-border bg-card p-3 shadow-xs"
      data-testid="booking-hero"
    >
      <div className="relative hidden w-40 shrink-0 overflow-hidden rounded-xl bg-primary-soft sm:block">
        {cover && cover !== failedCover ? (
          <img src={cover} alt="" className="absolute inset-0 size-full object-cover" onError={() => setFailedCover(cover)} />
        ) : (
          <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center text-primary-text">
            <Building2 strokeWidth={1.5} className="size-10" />
          </span>
        )}
      </div>
      <ul role="list" className="grid min-w-0 flex-1 grid-cols-2 gap-2 @xl:grid-cols-3 @4xl:grid-cols-5">
        <IconStatTile icon={LogIn} tone="info" label={t('booking.hero.arrival')}>
          {day(booking.checkInDate)}
        </IconStatTile>
        <IconStatTile icon={LogOut} tone="warning" label={t('booking.hero.departure')}>
          {day(booking.checkOutDate)}
        </IconStatTile>
        <IconStatTile icon={Moon} label={t('booking.hero.nights', { count: bookingNights(booking) })}>
          {bookingNights(booking)}
        </IconStatTile>
        <IconStatTile icon={Users} tone="success" label={t('booking.hero.guests', { count: booking.numberOfGuests })}>
          {booking.numberOfGuests}
        </IconStatTile>
        <IconStatTile icon={Wallet} tone="warning" label={t('booking.hero.total')} className="col-span-2 @xl:col-span-2 @4xl:col-span-1">
          {formatCurrency(booking.totalPrice, booking.currency)}
        </IconStatTile>
      </ul>
    </section>
  );
}
