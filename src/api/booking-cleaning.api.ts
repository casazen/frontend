import type { BookingCleaningAssignment, BookingCleaningOptions } from '@/types/booking-cleaning.types';
import { ApiClient } from './client';

const path = (bookingId: string) => `/bookings/${encodeURIComponent(bookingId)}/cleaning`;

export const bookingCleaningApi = {
  options: (bookingId: string) => ApiClient.get<BookingCleaningOptions>(path(bookingId)),
  assign: (bookingId: string, supplierOrgId: string) => ApiClient.put<BookingCleaningAssignment>(path(bookingId), { supplierOrgId }),
};
