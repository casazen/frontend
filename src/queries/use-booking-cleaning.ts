import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { bookingCleaningApi } from '@/api/booking-cleaning.api';
import { refreshWork } from '@/lib/work-queries';
import { STAY_JOURNEY_KEY, STAY_TASKS_KEY } from './use-stay-journey';

const BOOKING_CLEANING_KEY = 'booking-cleaning';

export function useBookingCleaning(bookingId: string, enabled: boolean) {
  return useQuery({
    queryKey: [BOOKING_CLEANING_KEY, bookingId],
    queryFn: () => bookingCleaningApi.options(bookingId),
    enabled,
    refetchOnMount: 'always',
    retry: false,
  });
}

// The cleaning becomes an intervention and closes the stay's task: the Cruscotto, the stay tasks and the interventions change with it.
export function useAssignBookingCleaning(bookingId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (supplierOrgId: string) => bookingCleaningApi.assign(bookingId, supplierOrgId),
    onSuccess: () => {
      refreshWork(client, 'write');
      for (const queryKey of [[BOOKING_CLEANING_KEY, bookingId], [STAY_TASKS_KEY], [STAY_JOURNEY_KEY, bookingId], ['service-requests'], ['latest-interventions']]) {
        void client.invalidateQueries({ queryKey });
      }
    },
  });
}
