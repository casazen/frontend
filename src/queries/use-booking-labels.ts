import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { bookingLabelsApi } from '@/api/booking-labels.api';
import type { BookingLabelInput } from '@/types/booking-label.types';

const LABELS_KEY = ['booking-labels'] as const;

export function useBookingLabels(enabled = true) {
  return useQuery({ queryKey: [...LABELS_KEY, 'list'], queryFn: () => bookingLabelsApi.list(), enabled });
}

export function useLabelsOfBooking(bookingId: string, enabled = true) {
  return useQuery({ queryKey: [...LABELS_KEY, 'booking', bookingId], queryFn: () => bookingLabelsApi.ofBooking(bookingId), enabled: enabled && bookingId !== '' });
}

function useLabelsChanged() {
  const client = useQueryClient();
  return () => Promise.all([client.invalidateQueries({ queryKey: LABELS_KEY }), client.invalidateQueries({ queryKey: ['bookings'] })]);
}

export function useSaveBookingLabel() {
  const changed = useLabelsChanged();
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: BookingLabelInput }) => (id ? bookingLabelsApi.update(id, body) : bookingLabelsApi.create(body)),
    onSuccess: changed,
  });
}

export function useDeleteBookingLabel() {
  const changed = useLabelsChanged();
  return useMutation({ mutationFn: bookingLabelsApi.remove, onSuccess: changed });
}

export function useAssignBookingLabels(bookingId: string) {
  const changed = useLabelsChanged();
  return useMutation({ mutationFn: (labelIds: string[]) => bookingLabelsApi.assign(bookingId, labelIds), onSuccess: changed });
}
