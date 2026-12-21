import type { TFunction } from 'i18next';
import type { OpenSubscriptionInvoice, PaymentCard } from '@/api/subscription-payment.api';

export interface PaymentNotice {
  kind: 'paid' | 'processing' | 'declined' | 'authFailed' | 'failed';
  numbers: string[];
  message?: string;
}

const BRANDS: Record<string, string> = {
  visa: 'Visa',
  mastercard: 'Mastercard',
  amex: 'American Express',
  discover: 'Discover',
  diners: 'Diners Club',
  jcb: 'JCB',
  unionpay: 'UnionPay',
  cartes_bancaires: 'Cartes Bancaires',
};

export function cardLabel(card: PaymentCard, t: TFunction): string {
  const brand = card.type === 'sepa_debit'
    ? t('subscriptionPayment.method.sepa')
    : card.brand ? BRANDS[card.brand.toLowerCase()] ?? card.brand : t('subscriptionPayment.method.card');
  return t('subscriptionPayment.method.label', { brand, last4: card.last4 });
}

export function formatAmount(minorUnits: number, currency: string, language: string): string {
  return new Intl.NumberFormat(language, { style: 'currency', currency: currency.toUpperCase() }).format(minorUnits / 100);
}

// Invoices in different currencies cannot be summed into one confirmation, so the total exists only for a single currency.
export function payableTotal(invoices: readonly OpenSubscriptionInvoice[], ids: readonly string[]): { amount: number; currency: string } | null {
  const chosen = invoices.filter(invoice => ids.includes(invoice.id));
  if (chosen.length === 0) return null;
  const currency = chosen[0].currency;
  if (chosen.some(invoice => invoice.currency !== currency)) return null;
  return { amount: chosen.reduce((sum, invoice) => sum + invoice.amountDue, 0), currency };
}

export const SUBSCRIPTION_PAYMENT_ANCHOR = 'subscription-payment';

export function revealSubscriptionPayment(): boolean {
  const panel = document.getElementById(SUBSCRIPTION_PAYMENT_ANCHOR);
  if (!panel) return false;
  const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
  panel.scrollIntoView?.({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
  panel.focus({ preventScroll: true });
  return true;
}
