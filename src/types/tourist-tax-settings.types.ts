import type { BookingChannel } from './booking.types';
import type { TouristTaxRate } from './tourist-tax.types';

export interface TouristTaxInUse {
  comuni: {
    istatCode: string | null;
    city: string;
    country: string;
    propertyCount: number;
    rates: TouristTaxRate[];
    /** `null`: nobody is known to collect it, so the host is asked on each booking. */
    collectors: { channel: BookingChannel; collector: 'Channel' | 'Host' | null }[];
  }[];
}

export interface TouristTaxPaymentSettings {
  enabled: boolean;
  requiredBeforeAccessCode: boolean;
  paymentsReady: boolean;
}
