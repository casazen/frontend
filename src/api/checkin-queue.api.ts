import type { CheckinQueue, CheckinQueueFilter } from '@/types/checkin-queue.types';
import { ApiClient } from './client';

export interface CheckinQueueQuery {
  propertyId?: string;
  from?: string;
  to?: string;
  page?: number;
}

export const checkinQueueApi = {
  list: (filter: CheckinQueueFilter, query: CheckinQueueQuery = {}) => ApiClient.get<CheckinQueue>('/checkin-queue', { filter, ...query }),
};
