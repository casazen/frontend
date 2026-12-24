import type { TFunction } from 'i18next';
import type { Booking } from '@/types';
import type { BookingGuestSlot } from '@/types/booking-workspace.types';
import { stayDateOf } from './booking-price';

export function bookingGuestsText(booking: Pick<Booking, 'numberOfGuests' | 'numberOfAdults' | 'numberOfChildren'>, t: TFunction, minorAges: readonly number[] = []): string {
  const minors = booking.numberOfChildren ?? 0;
  if (booking.numberOfAdults == null && minors === 0) return t('booking.list.guestCount', { count: booking.numberOfGuests });
  const adults = booking.numberOfAdults ?? Math.max(booking.numberOfGuests - minors, 0);
  return [
    t('bookingWorkspace.guests.adults', { count: adults }),
    minors > 0 ? `${t('bookingWorkspace.guests.minors', { count: minors })}${minorAges.length > 0 ? ` (${minorAges.map((age) => t('bookingWorkspace.guests.years', { count: age })).join(', ')})` : ''}` : '',
  ].filter(Boolean).join(', ');
}

export function ageOn(dateOfBirth: string, day: string): number {
  const birth = dateOfBirth.slice(0, 10);
  return Number(day.slice(0, 4)) - Number(birth.slice(0, 4)) - (day.slice(5, 10) < birth.slice(5) ? 1 : 0);
}

/** The ages on the day of arrival of the minors whose date of birth is known. */
export function minorAgesOf(booking: Pick<Booking, 'checkInDate'>, slots: readonly BookingGuestSlot[] | undefined): number[] {
  const arrival = stayDateOf(booking.checkInDate);
  return (slots ?? []).flatMap((slot) => (slot.dateOfBirth ? [ageOn(slot.dateOfBirth, arrival)] : [])).filter((age) => age >= 0 && age < 18);
}
