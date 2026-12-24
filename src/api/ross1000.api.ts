import { ApiClient } from './client';
import axios from '@/lib/axios';
import { withJsonErrorBody } from '@/lib/file-download';
import type { Ross1000Capacity, Ross1000Month, Ross1000Preview } from '@/types/ross1000.types';

const base = (propertyId: string) => `/properties/${encodeURIComponent(propertyId)}/ross1000`;

export const ross1000Api = {
  getMonth: (propertyId: string, month: string) => ApiClient.get<Ross1000Month>(`${base(propertyId)}/months/${month}`),

  downloadMonthFile: async (propertyId: string, month: string): Promise<Blob> => {
    try {
      return (await axios.get<Blob>(`${base(propertyId)}/months/${month}/file`, { responseType: 'blob' })).data;
    } catch (error) {
      throw await withJsonErrorBody(error);
    }
  },

  saveCapacity: (propertyId: string, day: string, capacity: Ross1000Capacity) => ApiClient.put<void>(`${base(propertyId)}/${day}/capacity`, capacity),

  preview: (propertyId: string, day: string, capacity: Ross1000Capacity) => ApiClient.post<Ross1000Preview>(`${base(propertyId)}/${day}/preview`, capacity),

  send: (propertyId: string, day: string, capacity: Ross1000Capacity, hash: string) =>
    ApiClient.post<Ross1000Preview>(`${base(propertyId)}/${day}/send`, { capacity, hash }),
};
