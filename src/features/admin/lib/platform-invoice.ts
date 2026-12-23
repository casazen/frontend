import type { PlatformInvoice, PlatformInvoiceOrigin } from '@/api/admin-billing.api';
import type { PlatformBill } from '@/api/platform-fiscal.api';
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

export function invoiceKind(kind: string | null | undefined) {
  switch (kind) {
    case 'manual': return 'direct';
    case 'commission':
    case 'credit':
      return kind;
    default:
      return 'subscription';
  }
}

const ORIGIN_LABELS: Record<PlatformInvoiceOrigin, string> = {
  subscription: 'subscription',
  ai_credit: 'aiCredit',
  sdi_credit: 'sdiCredit',
  sdi_module: 'sdiModule',
  concordato: 'concordato',
  lease_registration: 'leaseRegistration',
  commission: 'commission',
  manual: 'direct',
  credit: 'credit',
  charge: 'charge',
};

export function invoiceOrigin(origin: PlatformInvoiceOrigin | null | undefined, kind?: string | null) {
  return origin ? ORIGIN_LABELS[origin] ?? invoiceKind(kind) : invoiceKind(kind);
}

export function canPrepare(invoice: PlatformInvoice | PlatformBill) {
  const overview = 'sdiStatus' in invoice;
  const status = overview ? invoice.sdiStatus : invoice.status;
  const number = overview ? invoice.fiscalNumber : invoice.number;
  const problem = overview ? invoice.sdiError : invoice.problem;
  if (status === 'failed' && invoice.dispatchState === 'failed' && problem === 'openapi_invalid_xml') {
    return !overview || !invoice.sdiTransmissionId;
  }
  if (invoice.dispatchState && invoice.dispatchState !== 'rejected') return false;
  if (status === 'rejected') return Boolean(number);
  if (status === 'review' && invoice.hasDraft) return true;
  if (overview && invoice.sdiTransmissionId) return false;
  if (status === 'ready') return !invoice.hasDraft && problem === 'provider_unconfigured';
  return !number && (['review', 'manual_required', 'pending', 'queued'].includes(status)
    || (status === 'failed' && !invoice.hasDraft && !invoice.dispatchState));
}

export function invoiceStep(invoice: PlatformInvoice) {
  if (invoice.sdiStatus === 'rejected') return 'rejection';
  if (!canPrepare(invoice)) {
    if (invoice.dispatchState === 'uncertain' || invoice.sdiStatus === 'failed') return 'inspect';
    if (invoice.sdiStatus === 'submitted') return 'outcome';
    if (invoice.sdiStatus === 'delivered') return invoice.approvedSandbox ? 'documents' : 'outcome';
    if (invoice.hasReceipt) return 'documents';
    return 'details';
  }
  if (invoice.taxReviewReason) return 'tax';
  if (invoice.hasDraft) return 'resume';
  if (!invoice.customerCountry || (!invoice.vatId && !invoice.fiscalCode)) return 'complete';
  return 'prepare';
}

export function invoiceStatus(invoice: PlatformInvoice | PlatformBill) {
  const status = 'sdiStatus' in invoice ? invoice.sdiStatus : invoice.status;
  const state = invoice.dispatchState;
  if (state === 'uncertain' || state === 'non_delivery' || state === 'sending') return state;
  if (invoice.approvedSandbox && status === 'delivered') return 'simulated';
  if (invoice.hasDraft && status === 'review') return 'draft';
  return status;
}
