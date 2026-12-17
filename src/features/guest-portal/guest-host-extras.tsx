import { ServiceCatalog, type CatalogCard } from '@/components/shared/service-catalog/service-catalog';
import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, Clock3 } from 'lucide-react';
import { ApiClient } from '@/api/client';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { StripeIntentPayment } from '@/features/public-booking/components/stripe-intent-payment';
import { stripeLocale } from '@/lib/stripe-appearance';

import { approvalProgress, canPayExtraOrder, extraLabels, extraStatusLabel, extraText, extraTone, formatDeadline, formatExtraPrice,
  hostExtraStatus, timeLeft, useGuestHostExtras, type HostExtraOrder, type Language } from './guest-host-extra-model';

interface Payment {
  clientSecret: string;
  publishableKey: string;
  stripeAccountId: string;
}

export function GuestHostExtras({ path, language, highlight, focusOffer, children }: {
  path: string; language: Language; highlight?: string; focusOffer?: string; children?: (items: CatalogCard[], action: (id: string) => ReactNode) => ReactNode;
}) {
  const labels = extraLabels[language];
  const { flags } = useFeatureFlags();
  const redesign = Boolean(flags.guestPortalRedesign);
  const content = useGuestHostExtras(path, language, true, true);
  const queryClient = useQueryClient();
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [activePayment, setActivePayment] = useState<{ id: string; session: Payment }>();
  const [paymentError, setPaymentError] = useState('');
  const [sentRequest, setSentRequest] = useState('');
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['guest-host-extras', path, language] });
  const reserve = useMutation({
    mutationFn: ({ id, quantity }: { id: string; quantity: number }) => ApiClient.post<HostExtraOrder>(
      `${path}/host-extras/${id}/orders`, { quantity, requestId: crypto.randomUUID() }, { public: true },
    ),
    onSuccess: (order) => {
      void refresh();
      if (canPayExtraOrder(order.status)) pay.mutate(order.id);
      else if (order.status === 'Requested') setSentRequest(order.id);
    },
  });
  const pay = useMutation({
    mutationFn: async (id: string) => ({
      id,
      session: await ApiClient.post<Payment>(`${path}/host-extra-orders/${id}/payment`, undefined, { public: true }),
    }),
    onSuccess: (next) => { setActivePayment(next); setPaymentError(''); },
    onError: refresh,
  });
  const confirmAuthorization = useMutation({
    mutationFn: (id: string) => ApiClient.post(`${path}/host-extra-orders/${id}/authorization`, undefined, { public: true }),
    onSettled: refresh,
  });
  const cancel = useMutation({
    mutationFn: (id: string) => ApiClient.delete(`${path}/host-extra-orders/${id}`, { public: true }),
    onSuccess: () => { setActivePayment(undefined); return refresh(); },
  });

  const orders = content.data?.orders ?? [];
  const highlighted = highlight && orders.some((order) => order.id === highlight) ? highlight : undefined;
  useEffect(() => {
    if (highlighted) document.getElementById(`stay-extra-${highlighted}`)?.scrollIntoView?.({ block: 'center' });
  }, [highlighted]);

  const offerToFocus = focusOffer && content.data?.offers.some((offer) => offer.id === focusOffer) ? focusOffer : undefined;
  useEffect(() => {
    if (offerToFocus) document.getElementById(`stay-offer-${offerToFocus}`)?.scrollIntoView?.({ block: 'center' });
  }, [offerToFocus]);

  const returnUrl = new URL(window.location.pathname, window.location.origin);
  returnUrl.search = new URLSearchParams({ lang: language, page: 'extras' }).toString();

  const offers = content.data?.offers ?? [];
  const items = offers.map(offer => ({
    id: 'extra-' + offer.id, name: offer.name, summary: offer.description, category: labels[0],
    price: offer.unitPrice, priceLabel: formatExtraPrice(language, offer.unitPrice * (quantities[offer.id] ?? 1), offer.currency),
  }));
  const dueOrders = redesign ? orders.filter((order) => order.status === 'ReadyToPay' && order.paymentDueAt) : [];

  function action(id: string) {
    const offer = offers.find(item => 'extra-' + item.id === id);
    if (!offer) return null;
    const quantity = quantities[offer.id] ?? 1;
    return <div className="grid gap-2" id={`stay-offer-${offer.id}`} data-highlight={offer.id === offerToFocus || undefined}>
              {offer.byQuantity && <label>{labels[5]} <input type="number" min="1" max="100" value={quantity}
                onChange={(event) => setQuantities((current) => ({ ...current, [offer.id]: event.target.valueAsNumber || 1 }))} /></label>}
              {redesign && <p className="stay-extra-note">
                {extraText(language, offer.requiresApproval && flags.guestExtrasPayAfterApproval ? 'approvalNote' : 'instantNote')}
              </p>}
              <button type="button" disabled={reserve.isPending || !Number.isInteger(quantity) || quantity < 1 || quantity > 100}
                onClick={() => reserve.mutate({ id: offer.id, quantity })}>
                {offer.requiresApproval ? labels[3] : labels[4]}
              </button>
    </div>;
  }

  function payButton(order: HostExtraOrder) {
    return <button type="button" className="stay-action-primary" disabled={pay.isPending}
      onClick={() => pay.mutate(order.id)}>{order.status === 'AwaitingAuthorization' ? labels[3] : labels[6]}</button>;
  }

  return (
    <div className="stay-stack" data-testid="guest-host-extras">
      {content.isPending && <p role="status">{labels[1]}</p>}
      {(content.isError || reserve.isError || pay.isError || cancel.isError || confirmAuthorization.isError) && <p role="alert">{labels[8]}</p>}
      {sentRequest && orders.some((order) => order.id === sentRequest && order.status === 'Requested') && (
        <p role="status" className="stay-extra-sent"><Check aria-hidden="true" />{extraText(language, 'requested')}</p>
      )}
      {dueOrders.length > 0 && (
        <section className="stay-pay-banner" aria-labelledby="stay-pay-banner-title" data-testid="guest-extra-pay-banner">
          <h2 id="stay-pay-banner-title">{extraText(language, 'toPayTitle')}</h2>
          <p>{extraText(language, 'toPayBody')}</p>
          <ul>
            {dueOrders.map((order) => <li key={order.id}>
              <strong>{order.name}</strong> · {formatExtraPrice(language, order.amount, order.currency)}
              <Deadline language={language} dueAt={order.paymentDueAt!} />
            </li>)}
          </ul>
        </section>
      )}
      {orders.length ? <h2 className="stay-stack-title">{redesign ? extraText(language, 'yourExtras') : labels[9]}</h2> : null}
      {orders.map((order) => {
        const step = redesign ? approvalProgress(order) : null;
        return (
          <article className="stay-card stay-content stay-order" key={order.id} id={`stay-extra-${order.id}`}
            data-tone={redesign ? extraTone(order) : undefined} data-highlight={order.id === highlighted || undefined}>
            <h3>{order.name}{order.agreedTime && (order.status === 'Paid' || order.status === 'Fulfilled') && <> · <time dateTime={order.agreedTime}>{order.agreedTime}</time></>}</h3>
            <p>{formatExtraPrice(language, order.amount, order.currency)} · {redesign
              ? <span className="stay-extra-status">{extraStatusLabel(language, order)}</span>
              : hostExtraStatus(language, order.status)}</p>
            {step !== null && (
              <ol className="stay-extra-steps" aria-label={extraText(language, 'progress')}>
                {(['stepRequested', 'stepApproved', 'stepPaid'] as const).map((key, index) => (
                  <li key={key} data-done={index < step || (index === step && step === 2) || undefined}
                    aria-current={index === step && step < 2 ? 'step' : undefined}>{extraText(language, key)}</li>
                ))}
              </ol>
            )}
            {redesign && order.status === 'ReadyToPay' && order.paymentDueAt && <Deadline language={language} dueAt={order.paymentDueAt} />}
            {canPayExtraOrder(order.status) && activePayment?.id !== order.id && payButton(order)}
            {canPayExtraOrder(order.status) && activePayment?.id === order.id && (
              <StripeIntentPayment mode="payment" {...activePayment.session} locale={stripeLocale(language)}
                returnUrl={returnUrl.href}
                submitLabel={order.status === 'AwaitingAuthorization' ? labels[3] : undefined}
                onSubmitted={() => {
                  setActivePayment(undefined);
                  if (order.status === 'AwaitingAuthorization') confirmAuthorization.mutate(order.id);
                  else void refresh();
                }} onError={setPaymentError} />
            )}
            {paymentError && activePayment?.id === order.id && <p role="alert">{paymentError}</p>}
            {(order.status === 'Requested' || canPayExtraOrder(order.status)) && <button type="button" className="stay-action-link" disabled={cancel.isPending}
              onClick={() => cancel.mutate(order.id)}>{labels[7]}</button>}
          </article>
        );
      })}
      {children ? children(items, action) : content.isSuccess && <ServiceCatalog compact language={language} items={items} renderAction={action} empty={labels[2]} />}
    </div>
  );
}

function Deadline({ language, dueAt }: { language: Language; dueAt: string }) {
  const left = timeLeft(language, dueAt);
  return (
    <p className="stay-extra-deadline" data-lapsed={!left || undefined}>
      <Clock3 aria-hidden="true" />
      {left
        ? <>{extraText(language, 'payBy', { date: formatDeadline(language, dueAt) })} · {extraText(language, 'left', { time: left })}</>
        : extraText(language, 'lapsed')}
    </p>
  );
}
