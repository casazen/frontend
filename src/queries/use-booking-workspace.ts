import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { bookingWorkspaceApi } from '@/api/booking-workspace.api';
import type { BookingNoteAudience } from '@/types/booking-workspace.types';

const MONEY_KEY = 'booking-money';
const NOTES_KEY = 'booking-notes';
const OWNER_NET_KEY = 'booking-owner-net';
export const GUEST_SLOTS_KEY = 'booking-guest-slots';

export function useBookingMoney(bookingId: string, enabled = true) {
  return useQuery({
    queryKey: [MONEY_KEY, bookingId],
    queryFn: () => bookingWorkspaceApi.money(bookingId),
    enabled: enabled && bookingId !== '',
    staleTime: 30_000,
    retry: false,
  });
}

export function useBookingNotes(bookingId: string, enabled = true) {
  return useQuery({
    queryKey: [NOTES_KEY, bookingId],
    queryFn: () => bookingWorkspaceApi.notes(bookingId),
    enabled: enabled && bookingId !== '',
  });
}

export function useAddBookingNote(bookingId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: { audience: BookingNoteAudience; text: string }) => bookingWorkspaceApi.addNote(bookingId, body),
    onSuccess: () => client.invalidateQueries({ queryKey: [NOTES_KEY, bookingId] }),
  });
}

export function useDeleteBookingNote(bookingId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (noteId: string) => bookingWorkspaceApi.deleteNote(bookingId, noteId),
    onSuccess: () => client.invalidateQueries({ queryKey: [NOTES_KEY, bookingId] }),
  });
}

export function useBookingOwnerNet(bookingId: string, enabled = true) {
  return useQuery({
    queryKey: [OWNER_NET_KEY, bookingId],
    queryFn: () => bookingWorkspaceApi.ownerNet(bookingId),
    enabled: enabled && bookingId !== '',
    retry: false,
  });
}

// The slots carry names and masked documents of the guests: they are read for the tab and not kept once it closes.
export function useBookingGuestSlots(bookingId: string, enabled = true) {
  return useQuery({
    queryKey: [GUEST_SLOTS_KEY, bookingId],
    queryFn: () => bookingWorkspaceApi.guestSlots(bookingId),
    enabled: enabled && bookingId !== '',
    gcTime: 0,
    retry: false,
  });
}

/** A payment link of a chosen amount: the link is a credential, so the mutation is not kept (`gcTime: 0`). */
export function useBookingPaymentLink(bookingId: string) {
  const client = useQueryClient();
  return useMutation({
    gcTime: 0,
    mutationFn: (body: { amount: number | null; description: string | null }) => bookingWorkspaceApi.paymentLink(bookingId, body),
    onSettled: () => Promise.all([
      client.invalidateQueries({ queryKey: [MONEY_KEY, bookingId] }),
      client.invalidateQueries({ queryKey: ['payments'] }),
    ]),
  });
}
