import type { PlatformInvoice } from '@/api/admin-billing.api';
import { formatCurrency } from '@/lib/utils';

export function invoiceNumber(invoice: PlatformInvoice) {
  return invoice.fiscalNumber || invoice.stripeInvoiceNumber || invoice.stripeInvoiceId || invoice.id;
}

export function awaitingTotals(invoice: PlatformInvoice) {
  return invoice.automationKind === 'commission' && invoice.vatTreatment === 'unclassified' && !invoice.totalAmount;
}

// Older rows with no currency must not be labelled as EUR.
export function invoiceMoney(invoice: PlatformInvoice, locale: string, amount = invoice.totalAmount) {
  return invoice.currency && /^[a-z]{3}$/i.test(invoice.currency)
    ? formatCurrency(amount, invoice.currency, locale)
    : amount.toLocaleString(locale, { minimumFractionDigits: 2 });
}
