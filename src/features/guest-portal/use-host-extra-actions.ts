import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ApiClient } from '@/api/client';
import { getHttpStatus } from '@/lib/api-errors';
import { canPayExtraOrder, type HostExtraOrder, type Language } from './guest-host-extra-model';

export interface HostExtraPayment {
  clientSecret: string;
  publishableKey: string;
  stripeAccountId: string;
}

// Stripe confirms the card before its webhook reaches us: for this long a submitted order reads as being paid, not as to pay.
const SETTLING_MS = 60_000;

export function useHostExtraActions(path: string, language: Language, onReserved?: (order: HostExtraOrder) => void, cart = false) {
  const queryClient = useQueryClient();
  const [activePayment, setActivePayment] = useState<{ id: string; session: HostExtraPayment }>();
  const [paymentError, setPaymentError] = useState('');
  const [settling, setSettling] = useState<Record<string, number>>({});
  const [cartPayment, setCartPayment] = useState<{ ids: readonly string[]; session: HostExtraPayment }>();
  const refresh = () => Promise.all([
    queryClient.invalidateQueries({ queryKey: ['guest-host-extras', path, language] }),
    queryClient.invalidateQueries({ queryKey: ['guest-portal', path.split('/').pop()] }),
  ]);
  const pay = useMutation({
    mutationFn: async (id: string) => ({
      id,
      session: await ApiClient.post<HostExtraPayment>(`${path}/host-extra-orders/${id}/payment`, undefined, { public: true }),
    }),
    onSuccess: (next) => { setActivePayment(next); setPaymentError(''); },
    onError: refresh,
  });
  const reserve = useMutation({
    mutationFn: ({ id, quantity, note }: { id: string; quantity: number; note?: string }) => ApiClient.post<HostExtraOrder>(
      `${path}/host-extras/${id}/orders`, { quantity, requestId: crypto.randomUUID(), ...(note ? { note } : {}) }, { public: true },
    ),
    onSuccess: (order) => {
      void refresh();
      // With the cart an extra ready to pay waits there to be paid with the others.
      if (cart && order.status === 'ReadyToPay') { setCartPayment(undefined); return; }
      if (canPayExtraOrder(order.status)) pay.mutate(order.id);
      onReserved?.(order);
    },
  });
  // Any change to the cart releases its payment on the server, so the card form of the old total goes too.
  const payCart = useMutation({
    mutationFn: async (ids: readonly string[]) => ({
      ids,
      session: await ApiClient.post<HostExtraPayment>(`${path}/host-extra-orders/payment`, { orderIds: ids }, { public: true }),
    }),
    onSuccess: (next) => { setCartPayment(next); setPaymentError(''); },
    onError: refresh,
  });
  const changeQuantity = useMutation({
    mutationFn: ({ id, quantity }: { id: string; quantity: number }) =>
      ApiClient.put<HostExtraOrder>(`${path}/host-extra-orders/${id}/quantity`, { quantity }, { public: true }),
    onSuccess: () => { setCartPayment(undefined); return refresh(); },
    onError: refresh,
  });
  const confirmAuthorization = useMutation({
    mutationFn: (id: string) => ApiClient.post(`${path}/host-extra-orders/${id}/authorization`, undefined, { public: true }),
    onSettled: refresh,
  });
  const cancel = useMutation({
    mutationFn: (id: string) => ApiClient.delete(`${path}/host-extra-orders/${id}`, { public: true }),
    onSuccess: () => { setActivePayment(undefined); setCartPayment(undefined); return refresh(); },
  });

  /** The card form was submitted: an authorization still needs our confirmation, a payment only a fresh read. */
  function submitted(order: HostExtraOrder) {
    setActivePayment(undefined);
    setSettling((current) => ({ ...current, [order.id]: Date.now() + SETTLING_MS }));
    if (order.status === 'AwaitingAuthorization') confirmAuthorization.mutate(order.id);
    else void refresh();
  }

  function cartSubmitted(ids: readonly string[]) {
    setCartPayment(undefined);
    const until = Date.now() + SETTLING_MS;
    setSettling((current) => ({ ...current, ...Object.fromEntries(ids.map((id) => [id, until])) }));
    void refresh();
  }

  const isSettling = (id: string, now = Date.now()) => (settling[id] ?? 0) > now;
  // A 409 on a payment means the order moved on (usually paid a moment ago): the fresh read shows it, it is no error.
  const payFailed = pay.isError && getHttpStatus(pay.error) !== 409;
  const failed = reserve.isError || payFailed || cancel.isError || confirmAuthorization.isError;
  const cartFailed = payCart.isError || changeQuantity.isError || cancel.isError || reserve.isError;
  const cartBusy = payCart.isPending || changeQuantity.isPending || cancel.isPending || reserve.isPending;
  return {
    reserve, pay, cancel, confirmAuthorization, activePayment, setActivePayment, paymentError, setPaymentError, submitted, refresh, failed, isSettling,
    payCart, changeQuantity, cartPayment, cartSubmitted, cartFailed, cartBusy,
  };
}
