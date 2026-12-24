import { useState } from 'react';
import { stayChanged } from '@/features/bookings/lib/booking-change';
import { useWorkspace } from '@/hooks/use-workspace';
import { useBookingEditQuote, useUpdateBooking } from '@/queries/use-bookings';
import type { Booking, BookingEditQuote, UpdateBookingDto, UpdatedBooking } from '@/types';

const sameChange = (a: UpdateBookingDto, b: UpdateBookingDto) =>
  a.checkInDate === b.checkInDate && a.checkOutDate === b.checkOutDate && a.numberOfGuests === b.numberOfGuests;

/** New dates of a direct booking move money: the first save only reads what would happen, the second one, with that on screen, does it. */
export function useStayChange(booking: Booking) {
  const { hasPermission } = useWorkspace();
  const update = useUpdateBooking();
  const ask = useBookingEditQuote();
  const [seen, setSeen] = useState<{ change: UpdateBookingDto; quote: BookingEditQuote } | null>(null);
  const showsMoney = booking.source === 'Direct' && hasPermission('short-rent', 'payment.read');

  const quoteOf = (change: UpdateBookingDto | null) => (change && seen && sameChange(change, seen.change) ? seen.quote : null);
  const asksFirst = (change: UpdateBookingDto | null) => change !== null && showsMoney && stayChanged(booking, change) && quoteOf(change) === null;

  const apply = async (change: UpdateBookingDto): Promise<UpdatedBooking | null> => {
    if (asksFirst(change)) {
      setSeen({ change, quote: await ask.mutateAsync({ id: booking.id, data: change }) });
      return null;
    }
    return update.mutateAsync({ id: booking.id, data: change });
  };

  const refused = (change: UpdateBookingDto | null) => {
    const quote = quoteOf(change);
    return quote !== null && quote.action !== 'none' && !hasPermission('short-rent', 'payment.write');
  };
  return { apply, asksFirst, quoteOf, refused };
}
