import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Mail, Phone } from 'lucide-react';
import type { DetailContentProps } from '@/components/shared/detail-drawer/detail-registry';
import { ErrorState } from '@/components/shared/error-state';
import { Monogram } from '@/components/shared/monogram';
import { BookingAttendanceBadge } from './components/booking-attendance-badge';
import { Button } from '@/components/ui/button';
import { SkeletonLine } from '@/components/ui/skeleton';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { formatStayDate } from '@/lib/stay-dates';
import { useBooking } from '@/queries/use-bookings';
import { useProperties } from '@/queries/use-properties';
import { PropertyThumb } from '@/features/properties/components/property-thumb';
import { ChannelName } from './components/booking-facts';
import { ChannelOriginBadge } from './components/booking-origin-badge';
import { bookingHasMessages } from './lib/booking-messages';
import { bookingNights, stayDateOf } from './lib/booking-price';
import { bookingSourceName, CHANNEL_ICONS, channelOf } from './lib/ota-stay';
import { PlannerBookingDrawer } from './planner/planner-drawer';
import { BookingDrawerNextStep } from './components/booking-drawer-next-step';

const LINK = 'inline-flex min-h-11 min-w-0 items-center gap-2 break-all text-sm hover:underline';

export function BookingDrawerContent({ id }: DetailContentProps) {
  const { t, i18n } = useTranslation();
  const { hasPermission } = useWorkspace();
  const { data: booking, isLoading, isError, error, refetch } = useBooking(id);
  const { data: properties } = useProperties({ mode: 'short' });
  const [params] = useSearchParams();
  const plannerOn = useFeatureFlags().flags.plannerCompact;

  if (isLoading) return <SkeletonLine lines={5} />;
  if (isError || !booking) return <ErrorState title={t('detailDrawer.booking.loadError')} error={error} onRetry={() => void refetch()} />;
  if (plannerOn) return <PlannerBookingDrawer booking={booking} />;

  const locale = i18n.language;
  const showMessages = bookingHasMessages(booking) && hasPermission('short-rent', 'booking.read');
  const nights = bookingNights(booking);
  const guest = booking.guest;
  const guestName = `${guest.firstName} ${guest.lastName}`.trim();
  const photoUrls = Array.isArray(properties) ? properties.find((property) => property.id === booking.propertyId)?.photoUrls : undefined;
  const date = (value: string) => formatStayDate(stayDateOf(value), locale, { weekday: 'short', day: 'numeric', month: 'long' });

  return (
    <div className="space-y-5 pb-2" data-testid="booking-drawer">
      <div className="flex min-w-0 items-center gap-3">
        {guestName ? <Monogram name={guestName} className="size-10 rounded-full" /> : null}
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="min-w-0 break-words text-lg font-semibold">{guestName}</p>
            <BookingAttendanceBadge booking={booking} />
          </div>
          {booking.propertyName ? (
            <p className="flex min-w-0 items-center gap-1.5 text-sm text-foreground/70">
              <PropertyThumb photoUrls={photoUrls} className="h-5 w-7 rounded [&_svg]:size-3" />
              <span className="min-w-0 break-words">{booking.propertyName}</span>
            </p>
          ) : null}
        </div>
      </div>

      <BookingDrawerNextStep booking={booking} />

      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
        <dt className="text-foreground/70">{t('booking.detail.checkIn')}</dt>
        <dd className="font-medium">{date(booking.checkInDate)}</dd>
        <dt className="text-foreground/70">{t('booking.detail.checkOut')}</dt>
        <dd className="font-medium">{date(booking.checkOutDate)}</dd>
        <dt className="text-foreground/70">{t('booking.detail.nights')}</dt>
        <dd className="font-medium">{nights}</dd>
        <dt className="text-foreground/70">{t('booking.detail.guests')}</dt>
        <dd className="font-medium">{booking.numberOfGuests}</dd>
        {booking.source ? (
          <>
            <dt className="text-foreground/70">{t('booking.detailPage.source')}</dt>
            <dd className="font-medium">
              <ChannelName
                name={bookingSourceName(booking, t)}
                brand={booking.source}
                origin={booking.origin}
                icon={CHANNEL_ICONS[channelOf(booking.source)]}
                testId="booking-drawer-source"
              />
              <ChannelOriginBadge booking={booking} className="mt-1 flex w-fit" />
            </dd>
          </>
        ) : null}
      </dl>

      <div className="flex flex-col">
        {guest.email ? (
          <a href={`mailto:${guest.email}`} className={LINK}>
            <Mail aria-hidden="true" className="size-4 shrink-0 text-foreground/70" />
            {guest.email}
          </a>
        ) : null}
        {guest.phone ? (
          <a href={`tel:${guest.phone}`} className={LINK}>
            <Phone aria-hidden="true" className="size-4 shrink-0 text-foreground/70" />
            {guest.phone}
          </a>
        ) : null}
      </div>

      {showMessages && params.get('focus') === 'messages' && (
        <Button asChild variant="outline"><Link to={`/app/short-rent/bookings/${booking.id}?tab=messages`}>{t('booking.messages.title')}</Link></Button>
      )}
    </div>
  );
}
