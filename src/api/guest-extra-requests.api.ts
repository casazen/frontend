import { UnexpectedApiResponseError } from '@/lib/api-errors';
import type { DeclineGuestExtraRequest, GuestExtraRequest, GuestExtraRequestList, GuestExtraRequestTab } from '@/types/guest-extra-request.types';
import { ApiClient } from './client';

const PATH = '/guest-extra-requests';

const item = (id: string) => `${PATH}/${encodeURIComponent(id)}`;

export const guestExtraRequestsApi = {
  list: async (tab: GuestExtraRequestTab, bookingId?: string): Promise<GuestExtraRequestList> => {
    const answer = await ApiClient.get<GuestExtraRequestList | undefined>(PATH, bookingId ? { tab, bookingId } : { tab });
    if (!answer || !Array.isArray(answer.items) || typeof answer.counts !== 'object' || answer.counts === null) throw new UnexpectedApiResponseError(PATH);
    return answer;
  },

  count: async (): Promise<number> => {
    const answer = await ApiClient.get<{ pending: number } | undefined>(`${PATH}/count`);
    return typeof answer?.pending === 'number' && answer.pending > 0 ? Math.floor(answer.pending) : 0;
  },

  get: (id: string) => ApiClient.get<GuestExtraRequest>(item(id)),

  approve: (id: string, agreedTime?: string) => ApiClient.post<GuestExtraRequest>(`${item(id)}/approve`, agreedTime ? { agreedTime } : {}),

  decline: (id: string, body: DeclineGuestExtraRequest) => ApiClient.post<GuestExtraRequest>(`${item(id)}/decline`, body),

  withdraw: (id: string) => ApiClient.post<GuestExtraRequest>(`${item(id)}/withdraw`),
};
