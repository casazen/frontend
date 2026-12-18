import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { checkinQueueApi } from '@/api/checkin-queue.api';
import type { CheckinQueueFilter } from '@/types/checkin-queue.types';

export function useCheckinQueue(filter: CheckinQueueFilter, propertyId?: string, enabled = true) {
  return useQuery({
    queryKey: ['checkin-queue', filter, propertyId ?? null],
    queryFn: () => checkinQueueApi.list(filter, propertyId ? { propertyId } : {}),
    enabled,
    staleTime: 30_000,
    refetchOnWindowFocus: true,
    placeholderData: keepPreviousData,
  });
}
