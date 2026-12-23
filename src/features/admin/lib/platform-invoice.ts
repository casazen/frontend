import type { TFunction } from 'i18next';
import { INVOICE_STATES, SDI_STATUSES, type InvoiceState, type PlatformInvoice, type PlatformInvoiceCounts, type PlatformInvoiceOrigin } from '@/api/admin-billing.api';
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

/** The pills of the register: a draft is with what is to check, as both wait for the same person. */
export const STATE_FILTERS = INVOICE_STATES.filter((state) => state !== 'draft');

export function stateQuery(filter: string | undefined) {
  if (filter === 'review') return { sdiStatus: SDI_STATUSES.find((status) => status === filter) };
  return { state: STATE_FILTERS.find((state) => state === filter) };
}

export function stateCount({ states }: PlatformInvoiceCounts, filter: InvoiceState) {
  return (states[filter] ?? 0) + (filter === 'review' ? states.draft ?? 0 : 0);
}

/** «Commissioni novembre 2026»: a month of commissions has no reference of its own. */
export function invoiceKindText(invoice: PlatformInvoice, t: TFunction, locale: string) {
  const kind = t(`platformFiscal.${invoiceOrigin(invoice.origin, invoice.automationKind)}`);
  if (!/^\d{4}-\d{2}$/.test(invoice.commissionPeriod ?? '')) return kind;
  const month = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${invoice.commissionPeriod}-01T00:00:00Z`));
  return t(invoice.commissionGuarantee ? 'admin.billing.commissionGuaranteeOf' : 'admin.billing.commissionOf', { month });
}

export function invoiceStatus(invoice: PlatformInvoice | PlatformBill) {
  const status = 'sdiStatus' in invoice ? invoice.sdiStatus : invoice.status;
  const state = invoice.dispatchState;
  if (state === 'uncertain' || state === 'non_delivery' || state === 'sending') return state;
  if (invoice.approvedSandbox && status === 'delivered') return 'simulated';
  if (invoice.hasDraft && status === 'review') return 'draft';
  return status;
}
