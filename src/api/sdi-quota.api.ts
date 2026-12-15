import { ApiClient } from './client';
import type { SdiQuota } from '@/types/billing.types';

const quotaPath = (supplier: boolean) => supplier
  ? '/supplier/billing/fiscal-addon/quota'
  : '/billing/fiscal-addon/quota';

export const sdiQuotaApi = {
  read: (supplier: boolean) => ApiClient.get<SdiQuota>(quotaPath(supplier)),
  topUp: (supplier: boolean, period: string, requestId: string) =>
    ApiClient.post<{ url: string }>(quotaPath(supplier) + '/top-up', { period, requestId }),
};
