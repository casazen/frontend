import type { TFunction } from 'i18next';
import type { Booking } from '@/types';

export function bookingGuestsText(booking: Pick<Booking, 'numberOfGuests' | 'numberOfAdults' | 'numberOfChildren'>, t: TFunction): string {
  const minors = booking.numberOfChildren ?? 0;
  if (booking.numberOfAdults == null && minors === 0) return t('booking.list.guestCount', { count: booking.numberOfGuests });
  const adults = booking.numberOfAdults ?? Math.max(booking.numberOfGuests - minors, 0);
  return [
    t('bookingWorkspace.guests.adults', { count: adults }),
    minors > 0 ? t('bookingWorkspace.guests.minors', { count: minors }) : '',
  ].filter(Boolean).join(', ');
}
