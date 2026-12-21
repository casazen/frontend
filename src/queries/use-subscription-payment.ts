import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { SubscriptionPaymentApi, type SubscriptionPayment, type SubscriptionPaymentScope } from '@/api/subscription-payment.api';
import { getHttpStatus } from '@/lib/api-errors';
import { BILLING_SUBSCRIPTION_QUERY_KEY } from '@/queries/use-billing';

export const subscriptionPaymentKey = (scope: SubscriptionPaymentScope) => ['billing', 'payment', scope] as const;

export function useSubscriptionPayment(scope: SubscriptionPaymentScope, enabled = true) {
  return useQuery({
    queryKey: subscriptionPaymentKey(scope),
    queryFn: () => SubscriptionPaymentApi.get(scope),
    enabled,
    retry: (count, error) => count < 1 && (getHttpStatus(error) ?? 500) >= 500,
  });
}

export function useRefreshSubscriptionPayment(scope: SubscriptionPaymentScope) {
  const client = useQueryClient();
  return () => {
    void client.invalidateQueries({ queryKey: subscriptionPaymentKey(scope) });
    void client.invalidateQueries({ queryKey: BILLING_SUBSCRIPTION_QUERY_KEY });
    void client.invalidateQueries({ queryKey: ['platform-fiscal'] });
    if (scope === 'supplier') void client.invalidateQueries({ queryKey: ['supplier'] });
  };
}

export function useStartCardSetup(scope: SubscriptionPaymentScope) {
  return useMutation({ mutationFn: () => SubscriptionPaymentApi.startCardSetup(scope), retry: false, gcTime: 0 });
}

export function useSaveCard(scope: SubscriptionPaymentScope) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (setupIntentId: string) => SubscriptionPaymentApi.saveCard(scope, setupIntentId),
    retry: false,
    onSuccess: (state: SubscriptionPayment) => client.setQueryData<SubscriptionPayment>(subscriptionPaymentKey(scope), previous => ({
      ...state, paidInvoices: state.paidInvoices ?? previous?.paidInvoices,
    })),
  });
}

export function usePayInvoice(scope: SubscriptionPaymentScope) {
  return useMutation({ mutationFn: (invoiceId: string) => SubscriptionPaymentApi.payInvoice(scope, invoiceId), retry: false });
}
