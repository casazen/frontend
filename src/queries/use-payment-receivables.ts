import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { paymentReceivablesApi, taxReceivablesApi } from '@/api/payment-receivables.api';
import type { PaymentReceivableQuery } from '@/types/payment-receivables.types';
import { PAYMENTS_KEY } from './use-payments';

// Under the payments key: whatever records a payment or sends a link already reads the payments again, and with them what is left to collect.
export const PAYMENT_RECEIVABLES_KEY = [PAYMENTS_KEY, 'receivables'] as const;

export function usePaymentReceivables(query: PaymentReceivableQuery, enabled: boolean) {
  return useQuery({
    queryKey: [...PAYMENT_RECEIVABLES_KEY, query],
    queryFn: () => paymentReceivablesApi.list(query),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useTaxReceivables() {
  return useInfiniteQuery({
    queryKey: [PAYMENTS_KEY, 'tax-receivables'],
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) => taxReceivablesApi.list(pageParam, signal),
    getNextPageParam: (page) => page.nextOffset ?? undefined,
    staleTime: 0,
  });
}
