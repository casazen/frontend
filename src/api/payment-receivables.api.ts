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
