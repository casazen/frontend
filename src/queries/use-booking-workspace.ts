import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { bookingWorkspaceApi } from '@/api/booking-workspace.api';
import { BOOKINGS_KEY } from './use-bookings';
import { PAYMENT_RECEIVABLES_KEY } from './use-payment-receivables';
import type { BookingNoteAudience, BookingPaymentReminder } from '@/types/booking-workspace.types';

const MONEY_KEY = 'booking-money';
const NOTES_KEY = 'booking-notes';
const OWNER_NET_KEY = 'booking-owner-net';
export const GUEST_SLOTS_KEY = 'booking-guest-slots';

export function useBookingMoney(bookingId: string, enabled = true, options: { refetchOnMount?: 'always' } = {}) {
  return useQuery({
    queryKey: [MONEY_KEY, bookingId],
    queryFn: () => bookingWorkspaceApi.money(bookingId),
    enabled: enabled && bookingId !== '',
    staleTime: 30_000,
    retry: false,
    ...options,
  });
}

function useMoneyMutation<TInput, TOutput>(bookingId: string, mutationFn: (input: TInput) => Promise<TOutput>) {
  const client = useQueryClient();
  return useMutation({
    gcTime: 0,
    mutationFn,
    onSettled: () => Promise.all([
      client.invalidateQueries({ queryKey: [MONEY_KEY, bookingId] }),
      client.invalidateQueries({ queryKey: [BOOKINGS_KEY] }),
      client.invalidateQueries({ queryKey: ['booking-timeline', bookingId] }),
      client.invalidateQueries({ queryKey: PAYMENT_RECEIVABLES_KEY }),
    ]),
  });
}

export function useAddBookingCharge(bookingId: string) {
  return useMoneyMutation(bookingId, (body: { name: string; amount: number }) => bookingWorkspaceApi.addCharge(bookingId, body));
}

export function useRemoveBookingCharge(bookingId: string) {
  return useMoneyMutation(bookingId, (chargeId: string) => bookingWorkspaceApi.removeCharge(bookingId, chargeId));
}

export function useCollectBookingCharge(bookingId: string) {
  return useMoneyMutation(bookingId, ({ chargeId, ...body }: { chargeId: string; method: 'CashOnArrival' | 'BankTransfer'; receivedOn: string }) =>
    bookingWorkspaceApi.collectCharge(bookingId, chargeId, body));
}

export function useShareBookingCharge(bookingId: string) {
  return useMoneyMutation(bookingId, ({ chargeId, send }: { chargeId: string; send: boolean }) => bookingWorkspaceApi.shareCharge(bookingId, chargeId, send));
}

export function useBookingTaxLink(bookingId: string) {
  return useMutation({ gcTime: 0, mutationFn: (send: boolean) => bookingWorkspaceApi.taxLink(bookingId, send) });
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

// Read every time the dialog opens: what is free changes with every other booking.
export function useBookingMoveTargets(bookingId: string, enabled: boolean) {
  return useQuery({
    queryKey: ['booking-move-targets', bookingId],
    queryFn: () => bookingWorkspaceApi.moveTargets(bookingId),
    enabled: enabled && bookingId !== '',
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
}

/** The stay changes unit: the planner, the lists, its tasks and the interventions of both units are read again. */
export function useMoveBooking(bookingId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (propertyId: string) => bookingWorkspaceApi.move(bookingId, propertyId),
    onSuccess: () => Promise.all([
      client.invalidateQueries({ queryKey: [BOOKINGS_KEY] }),
      client.invalidateQueries({ queryKey: ['service-requests'] }),
      client.invalidateQueries({ queryKey: ['stay-journey'] }),
      client.invalidateQueries({ queryKey: ['stay-tasks'] }),
      client.invalidateQueries({ queryKey: [MONEY_KEY, bookingId] }),
      client.invalidateQueries({ queryKey: [OWNER_NET_KEY, bookingId] }),
    ]),
  });
}

/** A payment link of a chosen amount: the link is a credential, so the mutation is not kept (`gcTime: 0`). */
export function useBookingPaymentLink(bookingId: string) {
  const client = useQueryClient();
  return useMutation({
    gcTime: 0,
    mutationFn: (body: { amount: number | null; description: string | null; send?: boolean }) => bookingWorkspaceApi.paymentLink(bookingId, body),
    onSettled: () => Promise.all([
      client.invalidateQueries({ queryKey: [MONEY_KEY, bookingId] }),
      client.invalidateQueries({ queryKey: ['payments'] }),
    ]),
  });
}

const REMINDER_KEY = 'booking-payment-reminder';

export type ReminderTimes = Pick<BookingPaymentReminder, 'remindedAt' | 'nextAllowedAt'>;

/** The last reminder sent from this session: the server does not say when the previous one left, so the panel remembers its own answer. */
export function useLastPaymentReminder(bookingId: string) {
  return useQuery<ReminderTimes | null>({
    queryKey: [REMINDER_KEY, bookingId],
    queryFn: () => null,
    enabled: false,
    initialData: null,
    staleTime: Infinity,
  });
}

export function useRemindPayment(bookingId: string) {
  const client = useQueryClient();
  return useMutation({
    gcTime: 0,
    mutationFn: () => bookingWorkspaceApi.remindPayment(bookingId),
    onSuccess: (reminder) => {
      // The answer carries the link, a credential: only the two times are kept.
      client.setQueryData<ReminderTimes>([REMINDER_KEY, bookingId], { remindedAt: reminder.remindedAt, nextAllowedAt: reminder.nextAllowedAt });
      return Promise.all([
        client.invalidateQueries({ queryKey: [MONEY_KEY, bookingId] }),
        client.invalidateQueries({ queryKey: PAYMENT_RECEIVABLES_KEY }),
      ]);
    },
  });
}
