import type { BookingPaymentLink } from '@/types';
import type { BookingGuestSlots, BookingMoney, BookingMoved, BookingMoveOptions, BookingNote, BookingNoteAudience, BookingOwnerNet, BookingPaymentReminder } from '@/types/booking-workspace.types';
import { ApiClient } from './client';

const booking = (id: string) => `/bookings/${encodeURIComponent(id)}`;

export const bookingWorkspaceApi = {
  money: (bookingId: string) => ApiClient.get<BookingMoney>(`${booking(bookingId)}/money`),

  notes: (bookingId: string) => ApiClient.get<BookingNote[]>(`${booking(bookingId)}/notes`),

  addNote: (bookingId: string, body: { audience: BookingNoteAudience; text: string }) =>
    ApiClient.post<BookingNote>(`${booking(bookingId)}/notes`, body),

  editNote: (bookingId: string, noteId: string, text: string) =>
    ApiClient.put<BookingNote>(`${booking(bookingId)}/notes/${encodeURIComponent(noteId)}`, { text }),

  deleteNote: (bookingId: string, noteId: string) =>
    ApiClient.delete<void>(`${booking(bookingId)}/notes/${encodeURIComponent(noteId)}`),

  paymentLink: (bookingId: string, body: { amount: number | null; description: string | null }) =>
    ApiClient.post<BookingPaymentLink>(`${booking(bookingId)}/payment-link`, body),

  guestSlots: (bookingId: string) => ApiClient.get<BookingGuestSlots>(`${booking(bookingId)}/guest-slots`),

  moveTargets: (bookingId: string) => ApiClient.get<BookingMoveOptions>(`${booking(bookingId)}/move-targets`),

  move: (bookingId: string, propertyId: string) => ApiClient.post<BookingMoved>(`${booking(bookingId)}/move`, { propertyId }),

  remindPayment: (bookingId: string) => ApiClient.post<BookingPaymentReminder>(`${booking(bookingId)}/payment-link/remind`, {}),

  summaryPdf: (bookingId: string, lang: 'it' | 'en') => ApiClient.getBlob(`${booking(bookingId)}/summary.pdf?lang=${lang}`),

  // 204 when the property has no owner: there is no net to show.
  ownerNet: async (bookingId: string): Promise<BookingOwnerNet | null> =>
    (await ApiClient.get<BookingOwnerNet | '' | undefined>(`${booking(bookingId)}/owner-net`)) || null,
};
