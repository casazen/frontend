import type { BookingLabel, BookingLabelInput, BookingLabelWithCount } from '@/types/booking-label.types';
import { ApiClient } from './client';

const label = (id: string) => `/booking-labels/${encodeURIComponent(id)}`;
const ofBooking = (bookingId: string) => `/bookings/${encodeURIComponent(bookingId)}/labels`;

export const bookingLabelsApi = {
  list: () => ApiClient.get<BookingLabelWithCount[]>('/booking-labels'),
  create: (body: BookingLabelInput) => ApiClient.post<BookingLabelWithCount>('/booking-labels', body),
  update: (id: string, body: BookingLabelInput) => ApiClient.put<BookingLabelWithCount>(label(id), body),
  remove: (id: string) => ApiClient.delete<void>(label(id)),
  ofBooking: (bookingId: string) => ApiClient.get<BookingLabel[]>(ofBooking(bookingId)),
  assign: (bookingId: string, labelIds: string[]) => ApiClient.put<BookingLabel[]>(ofBooking(bookingId), { labelIds }),
};
