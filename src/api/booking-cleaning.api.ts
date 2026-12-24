import type {
  BookingCleaningAssignment, BookingCleaningDetails, BookingCleaningMove, BookingCleaningOptions, BookingCleaningSchedule, BookingCleaningSelfPlan,
} from '@/types/booking-cleaning.types';
import { ApiClient } from './client';

const path = (bookingId: string) => `/bookings/${encodeURIComponent(bookingId)}/cleaning`;

export const bookingCleaningApi = {
  options: (bookingId: string, start?: string) => ApiClient.get<BookingCleaningOptions>(path(bookingId), start ? { start } : undefined),
  assign: (bookingId: string, supplierOrgId: string, details: BookingCleaningDetails = {}) =>
    ApiClient.put<BookingCleaningAssignment>(path(bookingId), { supplierOrgId, ...details }),
  schedule: (bookingId: string) => ApiClient.get<BookingCleaningSchedule>(`${path(bookingId)}/schedule`),
  move: (bookingId: string, start: string) => ApiClient.put<BookingCleaningMove>(`${path(bookingId)}/schedule`, { start }),
  cancel: (bookingId: string, reason: string) => ApiClient.post<{ outcome: 'cancelled' | 'alreadyCancelled' }>(`${path(bookingId)}/cancel`, { reason }),
  planOwn: (bookingId: string, details: BookingCleaningDetails) => ApiClient.post<BookingCleaningSelfPlan>(`${path(bookingId)}/own`, details),
};
