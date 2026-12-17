import { keepPreviousData, useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { guestExtraRequestsApi } from '@/api/guest-extra-requests.api';
import { formatDeadline, priceOf } from '@/features/guest-requests/guest-request-model';
import i18n from '@/i18n/config';
import { getHttpStatus, getProblemCode, getProblemMessage } from '@/lib/api-errors';
import { refreshWork } from '@/lib/work-queries';
import { BOOKINGS_KEY } from '@/queries/use-bookings';
import type { GuestExtraDeclineReason, GuestExtraRequest, GuestExtraRequestTab } from '@/types/guest-extra-request.types';
import { isAxiosError } from 'axios';

export const GUEST_EXTRA_REQUESTS_KEY = 'guest-extra-requests';

export const BOOKING_EXTRAS_KEY = 'booking-extras';

const STALE_MS = 30_000;

export function useGuestExtraRequests(tab: GuestExtraRequestTab, { bookingId, enabled = true }: { bookingId?: string; enabled?: boolean } = {}) {
  return useQuery({
    queryKey: [GUEST_EXTRA_REQUESTS_KEY, 'list', tab, bookingId ?? null],
    queryFn: () => guestExtraRequestsApi.list(tab, bookingId),
    enabled,
    staleTime: STALE_MS,
    refetchOnWindowFocus: true,
    placeholderData: bookingId ? undefined : keepPreviousData,
  });
}

export function useGuestExtraRequestCount(enabled = true) {
  return useQuery({
    queryKey: [GUEST_EXTRA_REQUESTS_KEY, 'count'],
    queryFn: () => guestExtraRequestsApi.count(),
    enabled,
    staleTime: STALE_MS,
    refetchOnWindowFocus: true,
  });
}

export function useGuestExtraRequest(id: string, enabled = true) {
  return useQuery({
    queryKey: [GUEST_EXTRA_REQUESTS_KEY, 'one', id],
    queryFn: () => guestExtraRequestsApi.get(id),
    enabled: enabled && id !== '',
    staleTime: STALE_MS,
    retry: false,
  });
}

// An approved early check-in or late check-out also changes the agreed times of the booking.
export function invalidateGuestExtraRequests(queryClient: QueryClient, bookingId?: string): Promise<unknown> {
  refreshWork(queryClient, 'write');
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: [GUEST_EXTRA_REQUESTS_KEY] }),
    queryClient.invalidateQueries({ queryKey: [BOOKING_EXTRAS_KEY] }),
    bookingId ? queryClient.invalidateQueries({ queryKey: [BOOKINGS_KEY, bookingId] }) : undefined,
  ]);
}

export type GuestRequestFailure = 'unavailable' | 'timeRequired' | 'other';

export function guestRequestFailure(error: unknown): GuestRequestFailure {
  const code = isAxiosError(error) ? getProblemCode(error.response?.data) : undefined;
  if (code === 'guest_host_extra_time_required') return 'timeRequired';
  if (code === 'guest_host_extra_unavailable' || getHttpStatus(error) === 404) return 'unavailable';
  return 'other';
}

function toastFailure(error: unknown, fallbackKey: string): void {
  const failure = guestRequestFailure(error);
  if (failure === 'unavailable') toast.error(i18n.t('guestRequests.errors.unavailable'));
  else if (failure === 'timeRequired') toast.error(i18n.t('guestRequests.errors.timeRequired'));
  else toast.error(getProblemMessage(error, i18n.t) ?? i18n.t(fallbackKey));
}

const firstName = (request: Pick<GuestExtraRequest, 'guestFirstName' | 'guestName'>) => request.guestFirstName || request.guestName;

export function useApproveGuestExtraRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    gcTime: 0,
    mutationFn: ({ id, agreedTime }: { id: string; bookingId?: string; agreedTime?: string }) => guestExtraRequestsApi.approve(id, agreedTime),
    onSuccess: (request) => {
      const locale = i18n.language;
      const amount = priceOf(request, locale, i18n.t);
      toast.success(request.paymentDueAt
        ? i18n.t('guestRequests.toast.approved', { name: firstName(request), amount, deadline: formatDeadline(request.paymentDueAt, locale, i18n.t) })
        : i18n.t('guestRequests.toast.approvedNoDeadline', { name: firstName(request), amount }));
    },
    onError: (error) => toastFailure(error, 'guestRequests.errors.approve'),
    onSettled: (_data, _error, { bookingId }) => invalidateGuestExtraRequests(queryClient, bookingId),
  });
}

export function useDeclineGuestExtraRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    gcTime: 0,
    mutationFn: ({ id, reason, message }: { id: string; bookingId?: string; reason: GuestExtraDeclineReason; message?: string }) =>
      guestExtraRequestsApi.decline(id, message ? { reason, message } : { reason }),
    onSuccess: (request) => {
      toast.success(i18n.t('guestRequests.toast.declined', { name: firstName(request) }));
    },
    onError: (error) => toastFailure(error, 'guestRequests.errors.decline'),
    onSettled: (_data, _error, { bookingId }) => invalidateGuestExtraRequests(queryClient, bookingId),
  });
}

export function useWithdrawGuestExtraRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    gcTime: 0,
    mutationFn: ({ id }: { id: string; bookingId?: string }) => guestExtraRequestsApi.withdraw(id),
    onSuccess: (request) => {
      toast.success(i18n.t('guestRequests.toast.withdrawn', { name: firstName(request) }));
    },
    onError: (error) => toastFailure(error, 'guestRequests.errors.withdraw'),
    onSettled: (_data, _error, { bookingId }) => invalidateGuestExtraRequests(queryClient, bookingId),
  });
}
