import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { ErrorState } from '@/components/shared/error-state';
import { StatusBadge } from '@/components/shared/status/status-badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ChannelName } from '@/features/bookings/components/booking-facts';
import { BOOKINGS_PATH } from '@/features/bookings/lib/booking-list-query';
import { bookingNights, stayDateOf } from '@/features/bookings/lib/booking-price';
import { bookingSourceName, CHANNEL_ICONS, channelOf } from '@/features/bookings/lib/ota-stay';
import { formatStayDate } from '@/lib/stay-dates';
import { useBookingList } from '@/queries/use-bookings';
import type { BookingListItem, PropertyDetailDto } from '@/types';
import { propertyBookingsPath, propertyNewBookingPath } from '../properties-paths';
import { OverviewCard } from '@/components/shared/overview-card';

const SHOWN = 4;
const TH = 'bg-muted px-3 py-2 text-start text-xs font-semibold text-foreground/70';
const TD = 'px-3 py-2.5 align-middle max-sm:p-0';

interface PropertyBookingsCardProps {
  property: PropertyDetailDto;
  canReadBookings: boolean;
  canCreateBooking: boolean;
}

export function PropertyBookingsCard({ property, canReadBookings, canCreateBooking }: PropertyBookingsCardProps) {
  const { t, i18n } = useTranslation();
  const summary = property.bookingsSummary;
  const nextCheckIn = summary.nextCheckIn ? formatStayDate(stayDateOf(summary.nextCheckIn), i18n.language, { day: 'numeric', month: 'short' }) : '—';
  const figures = [
    [t('property.bookings.total'), summary.totalBookings],
    [t('property.bookings.upcoming'), summary.upcomingBookings],
    [t('property.bookings.active'), summary.activeBookings],
    [t('property.bookings.nextCheckIn'), nextCheckIn],
  ] as const;

  return (
    <OverviewCard title={t('property.bookings.title')} data-testid="property-bookings-card">
      <dl className="grid min-w-0 gap-3 sm:grid-cols-2 max-sm:gap-1.5">
        {figures.map(([label, value]) => (
          <div key={label} className="flex min-w-0 flex-col gap-0.5 rounded-lg border border-border px-4 py-3 max-sm:flex-row max-sm:items-baseline max-sm:justify-between max-sm:gap-3 max-sm:border-0 max-sm:p-0">
            <dt className="text-xs font-semibold uppercase tracking-wide text-foreground/70 max-sm:text-sm max-sm:font-normal max-sm:normal-case max-sm:tracking-normal">{label}</dt>
            <dd className="text-[1.375rem] font-semibold leading-tight tabular-nums text-[var(--ink-800)] max-sm:text-sm">{value}</dd>
          </div>
        ))}
      </dl>
      {canReadBookings ? <UpcomingStays propertyId={property.id} /> : null}
      {canReadBookings || canCreateBooking ? (
        <div className="flex flex-wrap gap-2">
          {canReadBookings ? (
            <Button asChild variant="ghost" size="sm">
              <Link to={propertyBookingsPath(property.id)} data-testid="property-overview-bookings">{t('property.detail.allBookings')}</Link>
            </Button>
          ) : null}
          {canCreateBooking ? (
            <Button asChild variant="outline" size="sm">
              <Link to={propertyNewBookingPath(property.id)} data-testid="property-overview-new-booking">
                <Plus aria-hidden="true" className="size-4" />
                {t('property.detail.newBooking')}
              </Link>
            </Button>
          ) : null}
        </div>
      ) : null}
    </OverviewCard>
  );
}

function UpcomingStays({ propertyId }: { propertyId: string }) {
  const { t } = useTranslation();
  const stays = useBookingList({ propertyId, view: 'upcoming', sort: 'checkIn:asc', page: 1, pageSize: SHOWN });
  const items = stays.data?.items ?? [];

  return (
    <div className="min-w-0 space-y-2" data-testid="property-overview-stays">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-foreground/70">{t('property.bookings.upcomingTitle')}</h3>
      {stays.isLoading ? (
        <div role="status" aria-busy="true">
          <span className="sr-only">{t('shared.loading.srOnly')}</span>
          <Skeleton aria-hidden="true" className="h-20 w-full motion-reduce:animate-none" />
        </div>
      ) : stays.isError ? (
        <ErrorState testId="property-overview-stays-error" title={t('property.bookings.upcomingError')} error={stays.error} onRetry={() => void stays.refetch()} />
      ) : items.length === 0 ? (
        <p className="text-sm text-foreground/70">{t('property.bookings.upcomingEmpty')}</p>
      ) : (
        <table className="w-full text-sm max-sm:block">
          <thead className="max-sm:sr-only">
            <tr>
              <th scope="col" className={TH}>{t('property.bookings.guest')}</th>
              <th scope="col" className={TH}>{t('property.bookings.stay')}</th>
              <th scope="col" className={TH}>{t('property.bookings.channel')}</th>
              <th scope="col" className={TH}>{t('property.list.columns.status')}</th>
            </tr>
          </thead>
          <tbody className="max-sm:block">
            {items.map((booking) => <StayRow key={booking.id} booking={booking} />)}
          </tbody>
        </table>
      )}
    </div>
  );
}

function StayRow({ booking }: { booking: BookingListItem }) {
  const { t, i18n } = useTranslation();
  const checkIn = stayDateOf(booking.checkInDate);
  const checkOut = stayDateOf(booking.checkOutDate);
  const sameMonth = checkIn.slice(0, 7) === checkOut.slice(0, 7);
  const from = formatStayDate(checkIn, i18n.language, sameMonth ? { day: 'numeric' } : { day: 'numeric', month: 'short' });
  const to = formatStayDate(checkOut, i18n.language, { day: 'numeric', month: 'short' });
  const name = `${booking.guest?.firstName ?? ''} ${booking.guest?.lastName ?? ''}`.trim() || booking.bookingCode;

  return (
    <tr className="border-b border-border/70 last:border-b-0 max-sm:grid max-sm:grid-cols-[minmax(0,1fr)_auto] max-sm:gap-x-3 max-sm:gap-y-1 max-sm:py-2.5">
      <th scope="row" className={`${TD} text-start font-semibold`}>
        <Link to={`${BOOKINGS_PATH}/${booking.id}`} className="break-words hover:underline focus-visible:outline-2 focus-visible:outline-ring" data-testid="property-overview-stay">{name}</Link>
      </th>
      <td className={`${TD} max-sm:col-start-1 max-sm:text-foreground/70`}>{`${from} → ${to} · ${t('booking.list.nights', { count: bookingNights(booking) })}`}</td>
      <td className={`${TD} max-sm:col-start-1`}>
        <ChannelName name={bookingSourceName(booking, t)} brand={booking.source} origin={booking.origin} icon={CHANNEL_ICONS[channelOf(booking.channel)]} />
      </td>
      <td className={`${TD} max-sm:col-start-2 max-sm:row-span-3 max-sm:row-start-1`}><StatusBadge kind="booking" status={booking.status} /></td>
    </tr>
  );
}
