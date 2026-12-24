import { useQuery } from '@tanstack/react-query';
import { gdprApi } from '@/api/gdpr.api';
import { useBooking } from '@/queries/use-bookings';
import type { GuestDataExport, GuestPrivacySummary } from '@/types';

export type PrivacyRequestType = 'GuestDataCopyRequested' | 'GuestDataErasureRequested';

export interface PrivacyRequest {
  guestId: string;
  requestId: string | null;
  summary: GuestPrivacySummary;
}

/** The request of the guest behind the activity, found again on the server: its number closes the activity. */
export function usePrivacyRequest(bookingId: string, type: PrivacyRequestType) {
  const booking = useBooking(bookingId);
  const guestId = booking.data?.guestId;
  const request = useQuery({
    queryKey: ['today-panels', 'privacy', guestId, type],
    queryFn: async (): Promise<PrivacyRequest> => {
      const [open, summary] = await Promise.all([gdprApi.getPortalRequests(guestId ?? ''), gdprApi.getSummary(guestId ?? '')]);
      return { guestId: guestId ?? '', requestId: open.find((entry) => entry.activityType === type)?.id ?? null, summary };
    },
    enabled: Boolean(guestId),
    gcTime: 0, staleTime: Infinity, refetchOnWindowFocus: false, retry: false,
  });
  return {
    booking: booking.data,
    data: request.data,
    error: booking.error ?? request.error,
    retry: () => void (booking.isError ? booking.refetch() : request.refetch()),
  };
}

export function saveGuestData(guestId: string, data: GuestDataExport): void {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `gdpr-export-${guestId}.json`;
  link.click();
  URL.revokeObjectURL(url);
}
