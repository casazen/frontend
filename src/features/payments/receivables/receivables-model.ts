import type { StatusTone } from '@/lib/status-dictionary';
import { RECEIVABLE_FILTERS, type PaymentReceivable, type ReceivableFilter } from '@/types/payment-receivables.types';

export const RECEIVABLES_PAGE_SIZE = 50;

export const RECEIVABLE_PILLS: readonly Exclude<ReceivableFilter, 'all'>[] = ['link_sent', 'overdue', 'due_soon', 'from_guest', 'from_channel'];

export type ReceivableState = 'overdue' | 'linkSent' | 'dueSoon' | 'upcoming' | 'fromChannel';

export const STATE_TONE: Readonly<Record<ReceivableState, StatusTone>> = {
  overdue: 'danger',
  linkSent: 'info',
  dueSoon: 'warning',
  upcoming: 'neutral',
  fromChannel: 'neutral',
};

export type ReceivableAction = 'remind' | 'record' | 'sendLink';

export function filterOf(value: string | null): ReceivableFilter {
  return RECEIVABLE_FILTERS.find((filter) => filter === value) ?? 'all';
}

export function pageOf(value: string | null): number {
  const page = Number(value);
  return Number.isInteger(page) && page > 1 ? page : 1;
}

// An overdue row stays «Scaduto» even after a link: the lateness is what the host has to see first.
export function stateOf(row: Pick<PaymentReceivable, 'status' | 'paymentLinkSentAt'>): ReceivableState {
  if (row.status === 'from_channel') return 'fromChannel';
  if (row.status === 'overdue') return 'overdue';
  if (row.paymentLinkSentAt) return 'linkSent';
  return row.status === 'due_soon' ? 'dueSoon' : 'upcoming';
}

/**
 * The one action of the row, as on the board: what a channel owes is paid by the channel, so nothing is offered there; a guest who already has
 * a link gets a reminder, a late guest is recorded, the others get the link.
 */
export function actionOf(row: Pick<PaymentReceivable, 'payer' | 'status' | 'paymentLinkSentAt'>): ReceivableAction | null {
  if (row.payer === 'channel') return null;
  if (row.paymentLinkSentAt) return 'remind';
  return row.status === 'overdue' ? 'record' : 'sendLink';
}

export interface CurrencyGroup {
  currency: string;
  rows: PaymentReceivable[];
}

export function groupByCurrency(rows: readonly PaymentReceivable[], order: readonly string[]): CurrencyGroup[] {
  const groups = new Map<string, PaymentReceivable[]>(order.map((currency) => [currency, []]));
  for (const row of rows) {
    const group = groups.get(row.currency);
    if (group) group.push(row);
    else groups.set(row.currency, [row]);
  }
  return [...groups].filter(([, list]) => list.length > 0).map(([currency, list]) => ({ currency, rows: list }));
}

export function currencyName(currency: string, locale: string): string {
  try {
    const name = new Intl.DisplayNames([locale], { type: 'currency' }).of(currency) ?? currency;
    return name.charAt(0).toLocaleUpperCase(locale) + name.slice(1);
  } catch {
    return currency;
  }
}
