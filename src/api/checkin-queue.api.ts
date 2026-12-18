import type { CheckinQueue, CheckinQueueFilter } from '@/types/checkin-queue.types';
import { ApiClient } from './client';

export const checkinQueueApi = {
  list: (filter: CheckinQueueFilter, query: { propertyId?: string; page?: number } = {}) =>
    ApiClient.get<CheckinQueue>('/checkin-queue', { filter, ...query }),
};
