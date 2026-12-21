import type { PaymentReceivablePage, PaymentReceivableQuery } from '@/types/payment-receivables.types';
import { ApiClient } from './client';

export const paymentReceivablesApi = {
  list: ({ filter, page, pageSize, propertyId }: PaymentReceivableQuery) =>
    ApiClient.get<PaymentReceivablePage>('/payments/receivables', {
      filter,
      page,
      ...(pageSize ? { pageSize } : {}),
      ...(propertyId ? { propertyId } : {}),
    }),
};

export interface TaxReceivable {
  bookingId: string;
  code: string;
  guest: string;
  property: string;
  checkIn: string;
  checkOut: string;
  balance: number;
  currency: string;
  verifyChannel: boolean;
  canRecord: boolean;
}

export const taxReceivablesApi = {
  list: (offset: number, signal: AbortSignal) =>
    ApiClient.get<{ items: TaxReceivable[]; nextOffset: number | null }>('/payments/tourist-tax', { offset }, { signal }),
};
