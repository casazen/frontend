import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { checkinQueueApi, type CheckinQueueQuery } from '@/api/checkin-queue.api';
import type { CheckinQueueFilter } from '@/types/checkin-queue.types';

export const CHECKIN_QUEUE_KEY = 'checkin-queue';

export function useCheckinQueue(filter: CheckinQueueFilter, query: CheckinQueueQuery = {}, enabled = true) {
  return useQuery({
    queryKey: [CHECKIN_QUEUE_KEY, filter, query],
    queryFn: () => checkinQueueApi.list(filter, query),
    enabled,
    staleTime: 30_000,
    refetchOnWindowFocus: true,
    placeholderData: keepPreviousData,
  });
}
