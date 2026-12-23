import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { ErrorState } from '@/components/shared/error-state';
import { StatusBadge } from '@/components/shared/status/status-badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { BOOKINGS_PATH } from '@/features/bookings/lib/booking-list-query';
import { bookingNights, stayDateOf } from '@/features/bookings/lib/booking-price';
import { bookingSourceName } from '@/features/bookings/lib/ota-stay';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { formatStayDate } from '@/lib/stay-dates';
import { useBookingList } from '@/queries/use-bookings';
import type { BookingListItem, PropertyDetailDto } from '@/types';
import { propertyBookingsPath, propertyNewBookingPath } from '../properties-paths';
import { OverviewActions, OverviewCard, QUIET_ACTION } from '@/components/shared/overview-card';

const SHOWN = 4;
const TH = 'border-b bg-surface-2 px-3 py-2.5 text-start text-xs font-semibold text-foreground/70';
const TD = 'px-3 py-2.5 align-middle';

interface PropertyBookingsCardProps {
  property: PropertyDetailDto;
  canReadBookings: boolean;
  canCreateBooking: boolean;
}

export function PropertyBookingsCard({ property, canReadBookings, canCreateBooking }: PropertyBookingsCardProps) {
  const { t, i18n } = useTranslation();
  const summary = property.bookingsSummary;
  const nextCheckIn = summary.nextCheckIn ? formatStayDate(stayDateOf(summary.nextCheckIn), i18n.language, { day: '2-digit', month: '2-digit' }) : '—';
  const figures = [
    [t('property.bookings.total'), summary.totalBookings],
    [t('property.bookings.upcoming'), summary.upcomingBookings],
    [t('property.bookings.active'), summary.activeBookings],
    [t('property.bookings.nextCheckIn'), nextCheckIn],
  ] as const;

  return (
    <OverviewCard title={t('property.bookings.title')} data-testid="property-bookings-card">
      <dl className="grid min-w-0 gap-3 md:grid-cols-2 max-md:gap-1.5">
        {figures.map(([label, value]) => (
          <div key={label} className="flex min-w-0 flex-col gap-0.5 rounded-lg border border-border px-4 py-3 max-md:flex-row max-md:items-baseline max-md:justify-between max-md:gap-3 max-md:border-0 max-md:p-0">
            <dt className="text-xs font-semibold uppercase tracking-wide text-foreground/70 max-md:text-sm max-md:font-normal max-md:normal-case max-md:tracking-normal">{label}</dt>
            <dd className="text-[1.375rem] font-semibold leading-tight tabular-nums text-[var(--ink-800)] max-md:text-sm max-md:font-medium max-md:text-foreground">{value}</dd>
          </div>
        ))}
      </dl>
      {canReadBookings ? <UpcomingStays propertyId={property.id} /> : null}
      {canReadBookings || canCreateBooking ? (
        <OverviewActions pair>
          {canReadBookings ? (
            <Button asChild variant="ghost" size="sm" className={QUIET_ACTION}>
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
        </OverviewActions>
      ) : null}
    </OverviewCard>
  );
}

function UpcomingStays({ propertyId }: { propertyId: string }) {
  const { t } = useTranslation();
  const stays = useBookingList({ propertyId, view: 'upcoming', sort: 'checkIn:asc', page: 1, pageSize: SHOWN });
  const phone = useMediaQuery(PHONE_QUERY);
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
      ) : phone ? (
        <ul role="list" className="space-y-2">
          {items.map((booking) => <StayItem key={booking.id} booking={booking} />)}
        </ul>
      ) : (
        <table className="w-full text-sm">
          <thead>
            <tr>
              <th scope="col" className={TH}>{t('property.bookings.guest')}</th>
              <th scope="col" className={TH}>{t('property.bookings.stay')}</th>
              <th scope="col" className={TH}>{t('property.bookings.channel')}</th>
              <th scope="col" className={TH}>{t('property.list.columns.status')}</th>
            </tr>
          </thead>
          <tbody>
            {items.map((booking) => <StayRow key={booking.id} booking={booking} />)}
          </tbody>
        </table>
      )}
    </div>
  );
}

function useStay(booking: BookingListItem) {
  const { i18n } = useTranslation();
  const checkIn = stayDateOf(booking.checkInDate);
  const checkOut = stayDateOf(booking.checkOutDate);
  const sameMonth = checkIn.slice(0, 7) === checkOut.slice(0, 7);
  return {
    sameMonth,
    from: formatStayDate(checkIn, i18n.language, sameMonth ? { day: 'numeric' } : { day: 'numeric', month: 'short' }),
    to: formatStayDate(checkOut, i18n.language, { day: 'numeric', month: 'short' }),
    name: `${booking.guest?.firstName ?? ''} ${booking.guest?.lastName ?? ''}`.trim() || booking.bookingCode,
  };
}

function StayItem({ booking }: { booking: BookingListItem }) {
  const { from, to, name } = useStay(booking);
  return (
    <li className="flex min-w-0 flex-col items-start gap-0.5">
      <Link to={`${BOOKINGS_PATH}/${booking.id}`} className="break-words text-sm font-semibold focus-visible:outline-2 focus-visible:outline-ring" data-testid="property-overview-stay">{`${name} · ${from}–${to}`}</Link>
      <StatusBadge kind="booking" status={booking.status} icon={booking.status === 'Confirmed' ? 'check' : undefined} look="pill" />
    </li>
  );
}

function StayRow({ booking }: { booking: BookingListItem }) {
  const { t } = useTranslation();
  const { from, to, name } = useStay(booking);

  return (
    <tr className="border-b border-border/70">
      <th scope="row" className={`${TD} text-start font-semibold`}>
        <Link to={`${BOOKINGS_PATH}/${booking.id}`} className="break-words hover:underline focus-visible:outline-2 focus-visible:outline-ring" data-testid="property-overview-stay">{name}</Link>
      </th>
      <td className={TD}>{`${from} → ${to} · ${t('booking.list.nights', { count: bookingNights(booking) })}`}</td>
      <td className={TD}>{booking.source ? <ChannelTag name={bookingSourceName(booking, t)} /> : '—'}</td>
      <td className={TD}><StatusBadge kind="booking" status={booking.status} look="plain" /></td>
    </tr>
  );
}

/** The channel as a short code and its name: the code alone is a picture, so only the name is read. */
function ChannelTag({ name }: { name: string }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      <span aria-hidden="true" className="inline-grid h-5 min-w-[22px] shrink-0 place-items-center rounded-[4px] border border-[var(--stone-400)] bg-card px-1 text-[0.6875rem] font-bold leading-none">{name.slice(0, 2)}</span>
      <span className="min-w-0 break-words">{name}</span>
    </span>
  );
}
