import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CalendarRange, Moon, Users } from 'lucide-react';
import { InfoCard } from '@/components/shared/calm';
import { ErrorState } from '@/components/shared/error-state';
import { Monogram } from '@/components/shared/monogram';
import { StatusBadge } from '@/components/shared/status/status-badge';
import { Skeleton } from '@/components/ui/skeleton';
import { BookingOriginBadge } from '@/features/bookings/components/booking-origin-badge';
import { ChannelLogo } from '@/features/bookings/components/channel-logo';
import { BOOKINGS_PATH } from '@/features/bookings/lib/booking-list-query';
import { bookingNights, stayDateOf } from '@/features/bookings/lib/booking-price';
import { formatStayDate } from '@/lib/stay-dates';
import { useBookingList } from '@/queries/use-bookings';
import type { BookingListItem } from '@/types';

const SHOWN = 4;

const guestName = (booking: BookingListItem) => `${booking.guest?.firstName ?? ''} ${booking.guest?.lastName ?? ''}`.trim();

/** The next stays of one property, as the list of bookings sorts them: who arrives, when, for how long and from which channel. */
export function PropertyUpcomingStays({ propertyId }: { propertyId: string }) {
  const { t } = useTranslation();
  const stays = useBookingList({ propertyId, view: 'upcoming', sort: 'checkIn:asc', page: 1, pageSize: SHOWN });
  const items = stays.data?.items ?? [];

  return (
    <InfoCard
      icon={CalendarRange}
      title={t('property.bookings.upcomingTitle')}
      data-testid="property-upcoming-stays"
    >
      {stays.isLoading ? (
        <div role="status" aria-busy="true" className="space-y-2">
          <span className="sr-only">{t('shared.loading.srOnly')}</span>
          {[0, 1, 2].map((slot) => (
            <Skeleton key={slot} aria-hidden="true" className="h-16 w-full rounded-xl motion-reduce:animate-none" />
          ))}
        </div>
      ) : stays.isError ? (
        <ErrorState testId="property-upcoming-error" title={t('property.bookings.upcomingError')} error={stays.error} onRetry={() => void stays.refetch()} />
      ) : items.length === 0 ? (
        <div className="flex items-center gap-3 rounded-xl border border-dashed border-border px-4 py-5 text-sm text-foreground/70" data-testid="property-upcoming-empty">
          <span aria-hidden="true" className="cz-icon-tile rounded-full bg-info-soft text-info-foreground [--cz-icon-size:1.125rem] [--cz-icon-tile-size:2.5rem]">
            <CalendarRange strokeWidth={1.75} />
          </span>
          {t('property.bookings.upcomingEmpty')}
        </div>
      ) : (
        <ul role="list" className="space-y-2">
          {items.map((booking) => (
            <UpcomingStay key={booking.id} booking={booking} />
          ))}
        </ul>
      )}
    </InfoCard>
  );
}

function UpcomingStay({ booking }: { booking: BookingListItem }) {
  const { t, i18n } = useTranslation();
  const name = guestName(booking) || booking.bookingCode;
  const checkIn = stayDateOf(booking.checkInDate);
  const day = formatStayDate(checkIn, i18n.language, { day: 'numeric' });
  const month = formatStayDate(checkIn, i18n.language, { month: 'short' });
  const range = `${formatStayDate(checkIn, i18n.language, { day: 'numeric', month: 'short' })} – ${formatStayDate(stayDateOf(booking.checkOutDate), i18n.language, { day: 'numeric', month: 'short' })}`;

  return (
    <li>
      <Link
        to={`${BOOKINGS_PATH}/${booking.id}`}
        className="flex min-w-0 items-center gap-3 rounded-xl border border-border/70 bg-background px-3 py-2.5 transition-colors hover:border-border hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        data-testid="property-upcoming-stay"
      >
        <span aria-hidden="true" className="flex w-12 shrink-0 flex-col items-center rounded-lg bg-primary-soft py-1 text-primary-text">
          <span className="text-lg font-bold leading-none tabular-nums">{day}</span>
          <span className="text-[0.7rem] font-semibold uppercase tracking-wide">{month}</span>
        </span>
        <Monogram name={name} className="hidden size-10 rounded-full text-xs sm:flex" />
        <span className="min-w-0 flex-1">
          <span className="block break-words font-semibold">{name}</span>
          <span className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm text-foreground/70">
            <span>{range}</span>
            <span className="inline-flex items-center gap-1">
              <Moon aria-hidden="true" className="size-3.5" />
              {t('booking.list.nights', { count: bookingNights(booking) })}
            </span>
            <span className="inline-flex items-center gap-1">
              <Users aria-hidden="true" className="size-3.5" />
              {t('booking.list.guestCount', { count: booking.numberOfGuests })}
            </span>
          </span>
        </span>
        <span className="hidden shrink-0 flex-col items-end gap-1 sm:flex">
          <ChannelLogo
            brand={booking.channel}
            origin={booking.origin}
            label={t(`booking.channels.${booking.channel}`)}
            fallback={<BookingOriginBadge booking={booking} />}
          />
          <StatusBadge kind="booking" status={booking.status} />
        </span>
      </Link>
    </li>
  );
}
