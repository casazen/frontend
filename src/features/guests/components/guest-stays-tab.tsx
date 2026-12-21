import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PlainSection } from '@/components/shared/calm';
import { ErrorState } from '@/components/shared/error-state';
import { StatusBadge } from '@/components/shared/status/status-badge';
import { Skeleton } from '@/components/ui/skeleton';
import { ChannelName } from '@/features/bookings/components/booking-facts';
import { BOOKINGS_PATH } from '@/features/bookings/lib/booking-list-query';
import { bookingNights } from '@/features/bookings/lib/booking-price';
import { bookingSourceName, CHANNEL_ICONS, channelOf } from '@/features/bookings/lib/ota-stay';
import { PropertyNameWithThumb } from '@/features/properties/components/property-thumb';
import { todayInRome } from '@/lib/stay-dates';
import { formatCurrency } from '@/lib/utils';
import type { Booking } from '@/types';
import { focusStayOf, sortStays, stayRangeText } from '../lib/guest-stays';

const ROW =
  'group/open flex min-h-11 min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-md py-3 outline-hidden ring-offset-background focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2';

interface GuestStaysTabProps {
  stays: readonly Booking[];
  /** The photos of each property by its id, for the cover next to its name. */
  propertyPhotos?: ReadonlyMap<string, readonly string[]>;
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  onRetry: () => void;
  /** The code of each booking first, as in the panel over the list. */
  withCode?: boolean;
}

export function GuestStaysTab({ stays, propertyPhotos, isLoading, isError, error, onRetry, withCode = false }: GuestStaysTabProps) {
  const { t, i18n } = useTranslation();
  const today = todayInRome();
  const focus = focusStayOf(stays, today);
  const sorted = sortStays(stays);
  const ordered = focus ? [focus.booking, ...sorted.filter(stay => stay.id !== focus.booking.id)] : sorted;

  return (
    <PlainSection title={t('guests.detailPage.staysTitle')} count={sorted.length} data-testid="guest-stays">
      {isLoading ? (
        <div role="status" aria-busy="true" className="space-y-3" data-testid="guest-stays-loading">
          <span className="sr-only">{t('shared.loading.srOnly')}</span>
          <Skeleton aria-hidden="true" className="h-12 w-full motion-reduce:animate-none" />
          <Skeleton aria-hidden="true" className="h-12 w-full motion-reduce:animate-none" />
        </div>
      ) : isError ? (
        <ErrorState testId="guest-stays-error" title={t('guests.detailPage.staysLoadError')} error={error} onRetry={onRetry} />
      ) : sorted.length === 0 ? (
        <p className="text-foreground/70" data-testid="guest-stays-empty">
          {t('guests.noBookingsDescription')}
        </p>
      ) : (
        <ul role="list" className="divide-y divide-border border-y border-border">
          {ordered.map((booking) => {
            const phase = focus?.booking.id === booking.id ? focus.phase : undefined;
            const nights = bookingNights(booking);
            const details = [
              stayRangeText(booking, i18n.language, today),
              nights > 0 ? t('booking.list.nights', { count: nights }) : '',
              booking.numberOfGuests > 0 ? t('booking.list.guestCount', { count: booking.numberOfGuests }) : '',
            ].filter(Boolean).join(' · ');
            return (
              <li key={booking.id}>
                <Link to={`${BOOKINGS_PATH}/${booking.id}`} className={ROW} data-testid={`guest-stay-${booking.id}`}>
                  <span className="min-w-0 flex-1 basis-56">
                    {phase && <span className="block text-xs font-semibold text-primary-text">{t(`guests.detailPage.focus.${phase}`)}</span>}
                    {withCode && booking.bookingCode ? (
                      <span className="block font-mono text-sm text-primary-text group-hover/open:underline" data-testid={`guest-stay-${booking.id}-code`}>{booking.bookingCode}</span>
                    ) : null}
                    {booking.propertyName ? (
                      <span className="flex font-semibold group-hover/open:underline">
                        <PropertyNameWithThumb name={booking.propertyName} photoUrls={propertyPhotos?.get(booking.propertyId)} />
                      </span>
                    ) : (
                      <span className="block font-semibold">—</span>
                    )}
                    <span className="block break-words text-sm text-foreground/70">{details}</span>
                  </span>
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="text-sm" data-testid={`guest-stay-${booking.id}-source`}>
                      <ChannelName name={bookingSourceName(booking, t)} brand={booking.source} origin={booking.origin} icon={CHANNEL_ICONS[channelOf(booking.source)]} />
                    </span>
                    <span className="text-sm font-medium tabular-nums">{formatCurrency(booking.totalPrice, booking.currency)}</span>
                    <StatusBadge kind="booking" status={booking.status} />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </PlainSection>
  );
}
