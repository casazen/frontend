import { ApiClient } from './client';
import type { SupplierTier } from '@/site/supplier-pricing';
import { saveBlobAs } from '@/lib/file-download';
import axios from '@/lib/axios';

export interface SupplierPlan {
  plan: SupplierTier;
  ai: boolean;
  smart: boolean;
  business: boolean;
  sdiLimit: number;
  canCheckout: boolean;
  canManage: boolean;
}

export interface Deadline {
  id: string;
  title: string;
  dueDate: string;
  amountCents: number;
  currency: string;
  status: string;
  overdue: boolean;
  canRemind: boolean;
  lastReminderAt: string | null;
}

const billing = '/supplier/billing/fiscal-addon';
const params = (month: string) => ({ year: Number(month.slice(0, 4)), month: Number(month.slice(5, 7)) });

export const supplierPlanApi = {
  read: () => ApiClient.get<SupplierPlan>('/supplier/plan'),
  checkout: (body: { plan: SupplierTier; ai: boolean; requestId: string }) =>
    ApiClient.post<{ url: string }>('/supplier/plan/checkout', body),
  deadlines: (month: string) => ApiClient.get<{ items: Deadline[] }>(billing + '/deadlines', params(month)),
  remind: (id: string) => ApiClient.post<void>(billing + '/deadlines/' + encodeURIComponent(id) + '/remind'),
  async report(month: string) {
    const { data } = await axios.get<Blob>(billing + '/report', { params: params(month), responseType: 'blob' });
    if (!data.size || !/csv|octet-stream/i.test(data.type)) throw new Error('Invalid invoice report');
    saveBlobAs(data, 'fatture-' + month + '.csv');
  },
};
