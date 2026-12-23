import type { BookingPaymentLink } from '@/types';
import type { BookingGuestSlots, BookingMoney, BookingMoneyCharge, BookingMoved, BookingMoveOptions, BookingNote, BookingNoteAudience, BookingOwnerNet, BookingPaymentReminder } from '@/types/booking-workspace.types';
import { ApiClient } from './client';

const booking = (id: string) => `/bookings/${encodeURIComponent(id)}`;

export const bookingWorkspaceApi = {
  money: (bookingId: string) => ApiClient.get<BookingMoney>(`${booking(bookingId)}/money`),

  addCharge: (bookingId: string, body: { name: string; amount: number }) =>
    ApiClient.post<BookingMoneyCharge>(`${booking(bookingId)}/charges`, body),

  removeCharge: (bookingId: string, chargeId: string) =>
    ApiClient.delete<void>(`${booking(bookingId)}/charges/${encodeURIComponent(chargeId)}`),

  collectCharge: (bookingId: string, chargeId: string, body: { method: 'CashOnArrival' | 'BankTransfer'; receivedOn: string }) =>
    ApiClient.post<BookingMoneyCharge>(`${booking(bookingId)}/charges/${encodeURIComponent(chargeId)}/collect`, body),

  shareCharge: (bookingId: string, chargeId: string, send: boolean) =>
    ApiClient.post<{ url: string; sent: boolean }>(`${booking(bookingId)}/charges/${encodeURIComponent(chargeId)}/payment-link`, { send }),

  // The tourist tax is paid in the payments of the guest portal: its link is the link of the portal, opened there.
  taxLink: async (bookingId: string, send: boolean): Promise<{ url: string; sent: boolean }> => {
    const { url } = await ApiClient.post<{ url: string }>(`${booking(bookingId)}/guest-portal`);
    if (send) await ApiClient.post<void>(`${booking(bookingId)}/guest-portal/resend`);
    const payments = new URL(url, window.location.origin);
    payments.searchParams.set('page', 'payments');
    return { url: payments.href, sent: send };
  },

  notes: (bookingId: string) => ApiClient.get<BookingNote[]>(`${booking(bookingId)}/notes`),

  addNote: (bookingId: string, body: { audience: BookingNoteAudience; text: string }) =>
    ApiClient.post<BookingNote>(`${booking(bookingId)}/notes`, body),

  editNote: (bookingId: string, noteId: string, text: string) =>
    ApiClient.put<BookingNote>(`${booking(bookingId)}/notes/${encodeURIComponent(noteId)}`, { text }),

  deleteNote: (bookingId: string, noteId: string) =>
    ApiClient.delete<void>(`${booking(bookingId)}/notes/${encodeURIComponent(noteId)}`),

  paymentLink: (bookingId: string, body: { amount: number | null; description: string | null; send?: boolean }) =>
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
