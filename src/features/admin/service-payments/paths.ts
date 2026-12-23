export const SERVICE_PAYMENT_DRAWER_KIND = 'service-payment';
export const SERVICE_DISPUTE_DRAWER_KIND = 'service-dispute';
export const STAFF_DRAWER_KINDS: readonly string[] = [SERVICE_DISPUTE_DRAWER_KIND, SERVICE_PAYMENT_DRAWER_KIND];
export const STAFF_SUPPLIERS_PATH = '/app/admin/suppliers';
export const STAFF_SERVICE_PAYMENTS_PATH = '/app/admin/suppliers/payments';

export const stripePaymentUrl = (paymentIntentId: string) => `https://dashboard.stripe.com/payments/${encodeURIComponent(paymentIntentId)}`;

/** The links already sent by email name the list and the panel with words of their own (`?view=…&dispute=…`): the same page, said as the lists say it. */
export function currentStaffSearch(params: URLSearchParams, param: string, kind: string): string | null {
  const view = params.get('view');
  const id = params.get(param);
  if (view === null && id === null) return null;
  const next = new URLSearchParams(params);
  next.delete('view');
  next.delete(param);
  if (view) next.set('chip', view);
  if (id) next.set('detail', `${kind}:${id}`);
  return next.toString();
}
