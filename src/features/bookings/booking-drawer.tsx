import { useState } from 'react';
import type { TFunction } from 'i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Mail, Phone } from 'lucide-react';
import type { DetailContentProps } from '@/components/shared/detail-drawer/detail-registry';
import { ErrorState } from '@/components/shared/error-state';
import { Monogram } from '@/components/shared/monogram';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { SkeletonLine } from '@/components/ui/skeleton';
import { useWorkspace } from '@/hooks/use-workspace';
import { getBookingStatusLabel } from '@/lib/i18n-labels';
import { formatStayDate } from '@/lib/stay-dates';
import { useBooking } from '@/queries/use-bookings';
import { useRefreshDashboard } from '@/queries/use-dashboard';
import { useProperties } from '@/queries/use-properties';
import type { Booking } from '@/types';
import { PropertyThumb } from '@/features/properties/components/property-thumb';
import { ChannelName } from './components/booking-facts';
import { BookingOriginBadge } from './components/booking-origin-badge';
import { CheckInDialog } from './components/check-in-dialog';
import { bookingHasMessages } from './lib/booking-messages';
import { bookingNights, stayDateOf } from './lib/booking-price';
import { bookingSourceName, CHANNEL_ICONS, channelOf, originRepeatsChannel } from './lib/ota-stay';
import { canOpenCheckOut, canRegisterArrival } from './lib/stay-actions';
import { BOOKING_STATUS_VARIANTS } from './schemas/booking.schema';

const LINK = 'inline-flex min-h-11 min-w-0 items-center gap-2 break-all text-sm hover:underline';

function nextStep(booking: Booking, canWrite: boolean, t: TFunction): { text: string; label: string; to?: string; arrival?: true } | null {
  if (!canWrite) return null;
  if (booking.status === 'Pending' && booking.onSiteRequestState === 'AwaitingHostApproval') {
    return { text: t('detailDrawer.booking.respond'), label: t('detailDrawer.booking.respondCta'), to: `/app/short-rent/bookings/${booking.id}` };
  }
  if (canRegisterArrival(booking)) return { text: t('detailDrawer.booking.arrival'), label: t('booking.arrival.action'), arrival: true };
  if (canOpenCheckOut(booking)) {
    return { text: t('detailDrawer.booking.departure'), label: t('booking.card.checkOutAction'), to: `/app/short-rent/bookings/${booking.id}/checkout` };
  }
  return null;
}

export function BookingDrawerContent({ id }: DetailContentProps) {
  const { t, i18n } = useTranslation();
  const { hasPermission } = useWorkspace();
  const { data: booking, isLoading, isError, error, refetch } = useBooking(id);
  const { data: properties } = useProperties({ mode: 'short' });
  const refresh = useRefreshDashboard();
  const [arrivalOpen, setArrivalOpen] = useState(false);
  const [params] = useSearchParams();

  if (isLoading) return <SkeletonLine lines={5} />;
  if (isError || !booking) return <ErrorState title={t('detailDrawer.booking.loadError')} error={error} onRetry={() => void refetch()} />;

  const locale = i18n.language;
  const showMessages = bookingHasMessages(booking) && hasPermission('short-rent', 'booking.read');
  const step = nextStep(booking, hasPermission('short-rent', 'booking.write'), t);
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
            <Badge variant={BOOKING_STATUS_VARIANTS[booking.status] ?? 'secondary'}>{getBookingStatusLabel(booking.status, t)}</Badge>
          </div>
          {booking.propertyName ? (
            <p className="flex min-w-0 items-center gap-1.5 text-sm text-foreground/70">
              <PropertyThumb photoUrls={photoUrls} className="h-5 w-7 rounded [&_svg]:size-3" />
              <span className="min-w-0 break-words">{booking.propertyName}</span>
            </p>
          ) : null}
        </div>
      </div>

      {step ? (
        <div className="space-y-2 rounded-lg bg-primary-soft p-4 ring-1 ring-inset ring-primary/20" data-testid="booking-drawer-next">
          <p className="text-xs font-semibold uppercase tracking-wide text-primary-text">{t('detailDrawer.booking.now')}</p>
          <p className="text-sm">{step.text}</p>
          {step.arrival ? (
            <Button type="button" className="h-auto min-h-11 whitespace-normal py-2" onClick={() => setArrivalOpen(true)}>
              {step.label}
            </Button>
          ) : (
            <Button asChild className="h-auto min-h-11 whitespace-normal py-2">
              <Link to={step.to ?? '#'}>{step.label}</Link>
            </Button>
          )}
        </div>
      ) : null}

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
              {originRepeatsChannel(booking) ? null : <BookingOriginBadge booking={booking} className="mt-1 flex w-fit" />}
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

      <CheckInDialog
        booking={arrivalOpen ? booking : null}
        open={arrivalOpen}
        onOpenChange={(open) => {
          setArrivalOpen(open);
          if (!open) refresh();
        }}
      />
    </div>
  );
}
