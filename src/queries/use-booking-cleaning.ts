import { keepPreviousData, useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { bookingCleaningApi } from '@/api/booking-cleaning.api';
import { refreshWork } from '@/lib/work-queries';
import type { BookingCleaningDetails } from '@/types/booking-cleaning.types';
import { STAY_JOURNEY_KEY, STAY_TASKS_KEY } from './use-stay-journey';

const BOOKING_CLEANING_KEY = 'booking-cleaning';

export function useBookingCleaning(bookingId: string, enabled: boolean, start?: string) {
  return useQuery({
    queryKey: start ? [BOOKING_CLEANING_KEY, bookingId, start] : [BOOKING_CLEANING_KEY, bookingId],
    queryFn: () => (start ? bookingCleaningApi.options(bookingId, start) : bookingCleaningApi.options(bookingId)),
    enabled,
    refetchOnMount: 'always',
    retry: false,
    ...(start ? { placeholderData: keepPreviousData } : {}),
  });
}

export function useBookingCleaningSchedule(bookingId: string) {
  return useQuery({
    queryKey: [BOOKING_CLEANING_KEY, bookingId, 'schedule'],
    queryFn: () => bookingCleaningApi.schedule(bookingId),
    refetchOnMount: 'always',
    retry: false,
  });
}

// The cleaning becomes an intervention and closes the stay's task: the Cruscotto, the stay tasks and the interventions change with it.
function refreshCleaning(client: QueryClient, bookingId: string) {
  refreshWork(client, 'write');
  for (const queryKey of [[BOOKING_CLEANING_KEY, bookingId], [STAY_TASKS_KEY], [STAY_JOURNEY_KEY, bookingId], ['service-requests'], ['latest-interventions']]) {
    void client.invalidateQueries({ queryKey });
  }
}

export function useAssignBookingCleaning(bookingId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (supplierOrgId: string) => bookingCleaningApi.assign(bookingId, supplierOrgId),
    onSuccess: () => refreshCleaning(client, bookingId),
  });
}

/** The writes of the panels of a cleaning, each followed by the reading of what it changes. */
export function useBookingCleaningActions(bookingId: string) {
  const client = useQueryClient();
  const then = async <T,>(work: Promise<T>): Promise<T> => {
    const result = await work;
    refreshCleaning(client, bookingId);
    return result;
  };
  return {
    assign: (supplierOrgId: string, details: BookingCleaningDetails) => then(bookingCleaningApi.assign(bookingId, supplierOrgId, details)),
    planOwn: (details: BookingCleaningDetails) => then(bookingCleaningApi.planOwn(bookingId, details)),
    move: (start: string) => then(bookingCleaningApi.move(bookingId, start)),
    cancel: (reason: string) => then(bookingCleaningApi.cancel(bookingId, reason)),
  };
}
