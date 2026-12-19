import { searchWithDetail } from '@/lib/detail-address';
import { PAYMENTS_PATH } from './payment-list';

export { neighbours } from '@/components/shared/detail-drawer/list-neighbours';

export const PAYMENT_DRAWER_KIND = 'payment';
export const RECORD_PAYMENT_TASK = 'record-payment';

export function paymentPanelHref(paymentId: string): string {
  return `${PAYMENTS_PATH}${searchWithDetail('', { kind: PAYMENT_DRAWER_KIND, id: paymentId })}`;
}

export function paymentFullPageHref(paymentId: string): string {
  return `${PAYMENTS_PATH}/${encodeURIComponent(paymentId)}?view=page`;
}

export function recordPaymentPanelHref(bookingId?: string | null, search = ''): string {
  const next = new URLSearchParams(search);
  next.set('task', RECORD_PAYMENT_TASK);
  if (bookingId) next.set('booking', bookingId);
  else next.delete('booking');
  return `${PAYMENTS_PATH}?${next.toString()}`;
}

export function withoutRecordPanel(params: URLSearchParams): URLSearchParams {
  const next = new URLSearchParams(params);
  next.delete('task');
  next.delete('booking');
  return next;
}
