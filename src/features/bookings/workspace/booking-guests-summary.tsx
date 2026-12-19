import { useTranslation } from 'react-i18next';
import { Mail, Phone } from 'lucide-react';
import type { Booking } from '@/types';
import { bookingOriginName } from '../lib/ota-stay';

/** Who is expected: adults and minors, and the holder's contacts. The row of each expected guest is `BookingGuestSlotsSection` (`bookingGuestSlots`). */
export function BookingGuestsSummary({ booking, guestName }: { booking: Booking; guestName: string }) {
  const { t } = useTranslation();
  const adults = booking.numberOfAdults ?? booking.numberOfGuests;
  const minors = booking.numberOfChildren ?? 0;
  const channel = bookingOriginName(booking, t);
  return (
    <section className="flex flex-wrap items-start justify-between gap-4 rounded-xl border bg-card p-4 text-sm" data-testid="booking-guests-summary">
      <div>
        <h2 className="font-semibold">{t('bookingWorkspace.guests.expected')}</h2>
        <p className="mt-1">
          {t('bookingWorkspace.guests.adults', { count: adults })}
          {minors > 0 ? `, ${t('bookingWorkspace.guests.minors', { count: minors })}` : ''}
        </p>
        {channel && <p className="text-xs text-muted-foreground">{t('bookingWorkspace.guests.from', { channel })}</p>}
      </div>
      <div className="min-w-0">
        <h2 className="font-semibold">{t('bookingWorkspace.guests.holder')}</h2>
        <p className="mt-1">{guestName}</p>
        {booking.guest?.email && <a className="flex min-h-11 items-center gap-1 break-all text-primary-text hover:underline" href={`mailto:${booking.guest.email}`}><Mail aria-hidden="true" className="size-4 shrink-0" />{booking.guest.email}</a>}
        {booking.guest?.phone && <a className="flex min-h-11 items-center gap-1 text-primary-text hover:underline" href={`tel:${booking.guest.phone}`}><Phone aria-hidden="true" className="size-4 shrink-0" />{booking.guest.phone}</a>}
      </div>
    </section>
  );
}
