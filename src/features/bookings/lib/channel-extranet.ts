import type { Booking } from '@/types';

/** Where the host changes a booking of a portal: its page on Airbnb, the front door of the extranet of the others. `null` for a channel without a known address. */
export function channelExtranetUrl(booking: Pick<Booking, 'source' | 'externalCode'>): string | null {
  switch (booking.source) {
    case 'BookingCom': return 'https://admin.booking.com/';
    case 'Airbnb': return booking.externalCode ? `https://www.airbnb.com/hosting/reservations/details/${encodeURIComponent(booking.externalCode)}` : 'https://www.airbnb.com/hosting/reservations';
    case 'Expedia': return 'https://www.expediapartnercentral.com/';
    default: return null;
  }
}
