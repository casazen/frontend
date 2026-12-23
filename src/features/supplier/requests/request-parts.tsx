import { closedWithRefund } from '@/features/service-requests/refund-closure';
import { createElement, type ReactNode } from 'react';
import { ChevronDown, Lock, Mail } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { BrandLogo } from '@/components/shared/brand-logo';
import { MoneySplit } from '@/components/shared/money-split';
import { heldMoneyParts } from '@/lib/service-money-split';
import { Monogram } from '@/components/shared/monogram';
import { Timeline, type TimelineEvent, type TimelineTone } from '@/components/shared/timeline/timeline';
import { InterventionPhotos } from '@/features/service-requests/interventions/intervention-parts';
import { categoryIcon } from '@/features/marketplace/lib/category-icons';
import { formatRomeDateTime, formatStayDate } from '@/lib/stay-dates';
import { cn } from '@/lib/utils';
import type {
  ServiceRequestHistoryEntry,
  ServiceRequestStatus,
  SupplierServiceRequest,
  SupplierServiceRequestDetail,
} from '@/types/service-request';
import { formatMoney } from '../services/lib/service-money';
import {
  allowsManualPayment, 
  isBackup,
  phaseOf,
  supplierServicePrice,
  reasonText,
  requestTitle,
} from './request-model';

function NameWithFace({ name }: { name: string }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      <Monogram name={name} className="size-6 rounded-full text-[0.6rem] leading-none" />
      <span className="min-w-0 break-words">{name}</span>
    </span>
  );
}

const SIDE_BOX = 'rounded-xl bg-card ring-1 ring-inset ring-border';
const SERVICE_ICON = 'size-4 shrink-0 text-foreground/60';

function MoreGroup({ title, sub, open, testId, children }: { title: string; sub?: string; open?: boolean; testId: string; children: ReactNode }) {
  return (
    <details open={open} className="group" data-testid={testId}>
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">
          <span className="block break-words font-semibold">{title}</span>
          {sub ? <span className="block break-words text-sm text-foreground/70">{sub}</span> : null}
        </span>
        <ChevronDown aria-hidden="true" className="size-5 shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none" />
      </summary>
      <div className="space-y-2 px-4 pb-4 text-sm">{children}</div>
    </details>
  );
}

function Row({ label, children, testId, tall = false }: { label: string; children: ReactNode; testId?: string; tall?: boolean }) {
  return (
    <div className={cn('grid gap-x-4 gap-y-0.5 sm:grid-cols-[11rem_1fr]', tall && 'sm:items-center')}>
      <dt className="text-foreground/70">{label}</dt>
      <dd className="min-w-0 break-words font-medium" data-testid={testId}>
        {children}
      </dd>
    </div>
  );
}

// The last five are the money CasaZen holds (SP-15c): blocked on the card, charged and held, released, in dispute, a transfer to retry.
const PAYMENT_STATUSES = new Set([
  'Requested',
  'Processing',
  'Paid',
  'Failed',
  'PartiallyRefunded',
  'Refunded',
  'NeedsReview',
  'Authorized',
  'Held',
  'Released',
  'Disputed',
  'TransferFailed',
]);

function JobGroup({ request, open }: { request: SupplierServiceRequest; open: boolean }) {
  const { t, i18n } = useTranslation();
  return (
    <MoreGroup testId="supplier-request-job" title={t('supplier.requests.job.title')} sub={t('supplier.requests.job.sub')} open={open}>
      <dl className="space-y-2">
        <Row label={t('supplier.requests.job.service')} testId="supplier-request-service">
          <span className="flex min-w-0 items-center gap-2">
            {createElement(categoryIcon(request.category), { 'aria-hidden': true, className: SERVICE_ICON })}
            <span className="min-w-0 break-words">{requestTitle(request, t)}</span>
          </span>
        </Row>
        {request.propertyName ? <Row label={t('supplier.requests.job.property')}>{request.propertyName}</Row> : null}
        {request.stay ? (
          <Row label={t('supplier.requests.job.stay')} testId="supplier-request-stay">
            {t('supplier.requests.job.stayDates', { from: formatStayDate(request.stay.checkIn, i18n.language), to: formatStayDate(request.stay.checkOut, i18n.language) })}
          </Row>
        ) : null}
        {request.completionNotes && (
          <Row label={t('supplier.requests.evidence.report')}>
            <span className="whitespace-pre-line">{request.completionNotes}</span>
          </Row>
        )}
      </dl>
      <InterventionPhotos request={request} />
      {!request.stay && request.rentalContext === 'LongRent' ? <p className="text-foreground/70">{t('supplier.requests.job.longRent')}</p> : null}
    </MoreGroup>
  );
}

function ContactGroup({ request, open }: { request: SupplierServiceRequest; open: boolean }) {
  const { t } = useTranslation();
  const contact = request.hostContact;
  const phase = phaseOf(request);
  const closed = !request.contactDisclosed && (phase === 'rejected' || phase === 'cancelled');
  let content: ReactNode;
  if (request.contactDisclosed) {
    content = (
      <dl className="space-y-2">
        {request.address ? <Row label={t('supplier.requests.contact.address')} testId="supplier-request-address">{request.address}</Row> : null}
        {contact?.name ? (
          <Row label={t('supplier.requests.contact.name')} testId="supplier-request-host-name">
            <NameWithFace name={contact.name} />
          </Row>
        ) : null}
        {contact?.email ? (
          <Row label={t('supplier.requests.contact.email')} tall>
            <a href={`mailto:${contact.email}`} className="inline-flex min-h-11 items-center gap-1 underline" data-testid="supplier-request-host-email">
              <Mail aria-hidden="true" className="size-4" />
              {contact.email}
            </a>
          </Row>
        ) : null}
        {!contact?.phone && !contact?.email ? <p className="text-foreground/70">{t('supplier.requests.contact.none')}</p> : null}
      </dl>
    );
  } else {
    if (!closed) return null;
    content = (
      <p className="flex items-start gap-2 text-foreground/70">
        <Lock aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        <span>{t('supplier.requests.contact.closed')}</span>
      </p>
    );
  }
  return (
    <MoreGroup
      testId="supplier-request-contact"
      title={t('supplier.requests.contact.title')}
      sub={t(request.contactDisclosed ? 'supplier.requests.contact.subShown' : 'supplier.requests.contact.subClosed')}
      open={open}
    >
      {content}
    </MoreGroup>
  );
}

function PaymentGroup({ request }: { request: SupplierServiceRequest }) {
  const { t, i18n } = useTranslation();
  const payment = request.payment;
  if (!payment) return null;
  const money = (cents: number | null | undefined) => (cents === null || cents === undefined ? null : formatMoney(cents, i18n.language, request.price?.currency));
  const service = supplierServicePrice(request);
  const refunded = payment.serviceRefundedCents ?? (closedWithRefund(request) && ['Refunded', 'PartiallyRefunded'].includes(payment.status ?? '') ? service : 0);
  const status = service != null && service > 0 && refunded === service ? 'Refunded' : payment.status ? (PAYMENT_STATUSES.has(payment.status) ? payment.status : 'unknown') : null;
  const netAmount = money(closedWithRefund(request) ? 0 : service == null ? payment.netCents : Math.max(0, service - (refunded ?? 0)));
  const plan = service == null ? payment.hostDocuments : null;
  const gross = money(service ?? plan?.grossCents ?? payment.amountCents);
  const commission = service != null || plan?.commissionCents === 0 ? null : money(plan?.commissionCents ?? payment.commissionCents);
  const priceLines = (request.price?.lines ?? []).filter(line => service == null || line.kind !== 'platformFee');
  const agreed = money(request.price?.quotedAmountCents);
  const parts =
    payment.serviceRefundedCents != null && payment.status && payment.netCents
      ? heldMoneyParts({ status: payment.status, amountCents: payment.netCents, guaranteeCents: 0, refundedCents: payment.serviceRefundedCents }, 'supplier', t)
      : null;
  const how = payment.paidVia === 'Offline' ? 'paidOutside' : allowsManualPayment(request) ? 'outside' : (request.requiresPrepayment || request.paymentMode === 'Online') ? 'inside' : null;

  return (
    <MoreGroup
      testId="supplier-request-payment"
      title={t('supplier.requests.payment.title')}
      sub={netAmount ? t('supplier.requests.payment.subNet', { amount: netAmount }) : undefined}
      open={Boolean(payment.late || payment.needsAmountConfirmation)}
    >
      {priceLines.length > 0 ? (
        <div className="space-y-1" data-testid="supplier-request-price-lines">
          <p className="font-semibold">{t('supplier.requests.payment.lines')}</p>
          <ul role="list" className="divide-y rounded-lg bg-background ring-1 ring-inset ring-border">
            {priceLines.map((line, index) => (
              <li key={`${index}-${line.kind}-${line.label}`} className="flex items-baseline justify-between gap-3 px-3 py-2">
                <span className="min-w-0 break-words">{line.label}</span>
                <span className="shrink-0 whitespace-nowrap tabular-nums">{money(line.amountCents)}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {parts ? <MoneySplit title={t('moneySplit.title', { amount: money(payment.netCents) })} totalLabel={t('serviceGuarantee.servicePrice')} parts={parts} money={(cents) => formatMoney(cents, i18n.language, request.price?.currency)} testId="supplier-money-split" /> : null}
      <dl className="space-y-2">
        {agreed && request.price?.finalAmountCents !== null && request.price?.finalAmountCents !== undefined ? (
          <Row label={t('supplier.requests.payment.agreed')}>{agreed}</Row>
        ) : null}
        {gross && <Row label={t(service != null ? 'serviceGuarantee.servicePrice' : plan ? 'supplier.requests.payment.hostSale' : 'supplier.requests.payment.amount')} testId="supplier-request-payment-amount">{gross}</Row>}
        {refunded != null && refunded > 0 && <Row label={t('serviceGuarantee.serviceRefund')}>{money(refunded)}</Row>}
        {plan && plan.refundedCents > 0 && <Row label={t('supplier.requests.payment.hostSaleRefund')}>{money(plan.refundedCents)}</Row>}
        {payment.billingRequiresAttention != null ? (
          <>
            <Row label={t('supplier.requests.payment.saleInvoice')}>
              {payment.serviceInvoiceNumber ?? t('supplier.requests.payment.invoicePending')}
            </Row>
            {payment.commissionInvoiceNumber ? <Row label={t('supplier.requests.payment.feeInvoice')}>{payment.commissionInvoiceNumber}</Row> : null}
            {payment.creditNoteCount ? <Row label={t('supplier.requests.payment.credits')}>{payment.creditNoteCount}</Row> : null}
            {payment.billingRequiresAttention ? <div role="alert" className="text-destructive">{t('supplier.requests.payment.invoiceReview')}</div> : null}
          </>
        ) : null}
        {commission ? (
          <Row label={t(plan ? 'supplier.requests.payment.hostSaleCommission' : 'supplier.requests.payment.commission')} testId="supplier-request-payment-commission">
            {payment.commissionPercent ? `${commission} (${payment.commissionPercent} %)` : commission}
          </Row>
        ) : null}
        {plan && plan.commissionRefundedCents > 0 && <Row label={t('supplier.requests.payment.hostSaleFeeRefund')}>{money(plan.commissionRefundedCents)}</Row>}
        {netAmount ? <Row label={t('supplier.requests.payment.net')} testId="supplier-request-payment-net">{netAmount}</Row> : null}
        {status ? <Row label={t('supplier.requests.payment.state')} testId="supplier-request-payment-state">{t(`supplier.requests.payment.status.${status}`)}</Row> : null}
        {payment.transferId ? (
          <Row label={t('serviceGuarantee.history.transferId')} testId="supplier-request-transfer">
            <code className="break-all text-xs">{payment.transferId}</code>
          </Row>
        ) : null}
        {payment.paidAt ? <Row label={t('supplier.requests.payment.paidAt')}>{formatRomeDateTime(payment.paidAt, i18n.language, { day: 'numeric', month: 'long', year: 'numeric' })}</Row> : null}
        {how ? (
          <Row label={t('supplier.requests.payment.how')} testId="supplier-request-payment-how">
            {how === 'inside' ? (
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="min-w-0 break-words">{t('supplier.requests.payment.inside')}</span>
                <BrandLogo brand="Stripe" variant="chip" />
              </span>
            ) : (
              t(`supplier.requests.payment.${how}`)
            )}
          </Row>
        ) : null}
        {payment.sentCount && payment.lastSentAt ? (
          <Row label={t('supplier.requests.payment.reminders')} testId="supplier-request-payment-reminders">
            {t('supplier.requests.payment.remindersValue', {
              count: payment.sentCount,
              date: formatRomeDateTime(payment.lastSentAt, i18n.language, { day: 'numeric', month: 'long' }),
            })}
          </Row>
        ) : null}
      </dl>
      {payment.late ? <p className="font-medium">{t('supplier.requests.payment.late')}</p> : null}
      {payment.needsAmountConfirmation ? <p className="font-medium">{t('supplier.requests.now.amountToConfirm')}</p> : null}
    </MoreGroup>
  );
}

const HISTORY_TONES: Record<ServiceRequestStatus, TimelineTone> = {
  Richiesto: 'info',
  PresoInCarico: 'success',
  InCorso: 'info',
  Completato: 'success',
  Pagato: 'success',
  Rifiutato: 'neutral',
  Annullato: 'warning',
};

const HISTORY_KEYS: Record<ServiceRequestStatus, string> = {
  Richiesto: 'supplier.requests.history.Richiesto',
  PresoInCarico: 'supplier.requests.history.PresoInCarico',
  InCorso: 'supplier.requests.history.InCorso',
  Completato: 'supplier.requests.history.Completato',
  Pagato: 'supplier.requests.history.Pagato',
  Rifiutato: 'supplier.requests.history.Rifiutato',
  Annullato: 'supplier.requests.history.Annullato',
};

const EVENT_KEYS: Record<string, string> = {
  quote_sent: 'supplier.requests.history.quoteSent',
  quote_rejected: 'supplier.requests.history.quoteRejected',
  quote_withdrawn: 'supplier.requests.history.quoteWithdrawn',
  quote_accepted: 'supplier.requests.history.quoteAccepted',
  quote_expired: 'supplier.requests.history.quoteExpired',
};

function historyEvents(history: readonly ServiceRequestHistoryEntry[], t: (key: string, options?: Record<string, unknown>) => string): TimelineEvent[] {
  return history.map((entry, index) => {
    const byClient = entry.actor === 'Host' || entry.actor === 'Customer' || entry.event === 'quote_accepted';
    const automatic = entry.status === 'PresoInCarico' && entry.actor === 'System';
    const eventKey = entry.event && Object.prototype.hasOwnProperty.call(EVENT_KEYS, entry.event) ? EVENT_KEYS[entry.event] : undefined;
    const key =
      eventKey ??
      (automatic
        ? 'supplier.requests.history.PresoInCaricoAuto'
        : entry.status === 'Annullato' && entry.actor === 'Supplier'
          ? 'supplier.requests.history.AnnullatoBySupplier'
          : entry.status === 'Annullato' && entry.actor === 'System'
            ? 'supplier.requests.history.AnnullatoBySystem'
            : HISTORY_KEYS[entry.status]);
    return {
      id: `${entry.status}-${index}`,
      at: entry.at,
      title: key ? t(key) : entry.status,
      description: automatic ? t('supplier.requests.history.PresoInCaricoAutoNote') : (reasonText(entry.reason, t) ?? undefined),
      actor: byClient ? t('supplier.requests.actor.client') : entry.actor === 'System' ? t('supplier.requests.actor.system') : (entry.actorName ?? t('supplier.requests.actor.you')),
      tone: HISTORY_TONES[entry.status] ?? 'neutral',
    };
  });
}

export function RequestHistory({ request, limit }: { request: SupplierServiceRequestDetail; limit?: number }) {
  const { t } = useTranslation();
  return <Timeline testId="supplier-request-history" label={t('supplier.requests.history.label')} events={historyEvents(request.history ?? [], t)} limit={limit} />;
}

export function RequestDetails({ request }: { request: SupplierServiceRequestDetail }) {
  const { t } = useTranslation();
  const phase = phaseOf(request);
  return (
    <div className={cn('divide-y overflow-hidden', SIDE_BOX)} data-testid="supplier-request-details">
      <JobGroup request={request} open={phase === 'toAnswer' || isBackup(request)} />
      <ContactGroup request={request} open={phase === 'scheduled' || phase === 'inProgress'} />
      <PaymentGroup request={request} />
      <MoreGroup testId="supplier-request-history-group" title={t('supplier.requests.history.title')} sub={t('supplier.requests.history.sub')}>
        <RequestHistory request={request} />
      </MoreGroup>
    </div>
  );
}
