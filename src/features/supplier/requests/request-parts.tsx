import { closedWithRefund } from '@/features/service-requests/refund-closure';
import { createElement, type ReactNode } from 'react';
import { ChevronDown, Lock, Mail, Phone } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { BrandLogo } from '@/components/shared/brand-logo';
import { FocusBlock, PlainSection, type CalmAction } from '@/components/shared/calm';
import { MoneySplit } from '@/components/shared/money-split';
import { heldMoneyParts } from '@/lib/service-money-split';
import { Monogram } from '@/components/shared/monogram';
import { StatusBadge } from '@/components/shared/status/status-badge';
import { Timeline, type TimelineEvent, type TimelineTone } from '@/components/shared/timeline/timeline';
import { Button } from '@/components/ui/button';
import { isFeatureEnabled } from '@/config/feature-flags';
import { InterventionPhotos } from '@/features/service-requests/interventions/intervention-parts';
import { categoryIcon } from '@/features/marketplace/lib/category-icons';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { grossCents } from '@/lib/supplier-pricing';
import { Link } from 'react-router-dom';
import { agendaHref } from '../lib/agenda-range';
import { formatRomeDateTime, formatStayDate, isStayDate, romeDateOf, todayInRome } from '@/lib/stay-dates';
import { cn } from '@/lib/utils';
import { formatWorkDuration } from '@/lib/work-duration';
import type {
  ServiceRequestHistoryEntry,
  ServiceRequestStatus,
  ServiceRequestUrgency,
  SupplierServiceRequest,
  SupplierServiceRequestDetail,
} from '@/types/service-request';
import { InquiryNow } from '../inquiry/inquiry-now';
import { isOpenInquiry } from '../inquiry/inquiry-model';
import { formatMoney } from '../services/lib/service-money';
import { QuoteSummary } from './quote-summary';
import {
  actionsOf,
  allowsManualPayment, awaitingAuthorization,
  hasNoPrice,
  groupDueText,
  isBackup,
  phaseOf,
  supplierServicePrice,
  reasonText,
  requestTitle,
  requestWhen,
  respondByText,
  type RequestAction,
} from './request-model';
import { PHASE_STATUS } from './request-state';
import type { RequestActions } from './use-request-actions';
import { supplierPlaceLabel } from '@/features/service-requests/lib/place';

const URGENCY_KEYS: Record<ServiceRequestUrgency, string> = {
  Normal: 'serviceRequest.urgencyNormal',
  High: 'serviceRequest.urgencyHigh',
  Emergency: 'serviceRequest.urgencyEmergency',
};

export function RequestStateBadge({ request, size }: { request: SupplierServiceRequest; size?: 'default' | 'lg' }) {
  const { t } = useTranslation();
  const phase = phaseOf(request);
  if (closedWithRefund(request)) return <StatusBadge kind="request" status={request.status} label={t('serviceDispute.closedWithRefund')} size={size} />;
  const status = PHASE_STATUS[phase];
  if (!status) return <StatusBadge kind="request" status={request.status} perspective="supplier" size={size} />;

  // A phase is not a state of the API, so the dictionary has no words for it: the badge is the shared one, with the words, the tone and the
  // icon of the phase (waiting, and warning for the backup that became the supplier's turn), and the phase as its `data-status`.
  return (
    <StatusBadge
      kind="request"
      status={request.status}
      perspective="supplier"
      size={size}
      label={t(`supplier.requests.phase.${phase}`)}
      tone={phase === 'backupActive' ? 'warning' : 'info'}
      icon="hourglass"
      data-status={status}
    />
  );
}

/** A button of the quiet row under the block: at least 44 px high, and a long label wraps instead of pushing the page sideways. */
const QUIET_BUTTON = 'h-auto min-h-11 whitespace-normal py-2 text-center leading-tight';

type RunAction = Extract<CalmAction, { onClick: () => void }>;

/**
 * "Adesso": what to do about this request, whose turn it is and what the customer sees, with the buttons of the phase. It is the one
 * highlighted block of the page and of the drawer; a request that waits for somebody else, or is over, shows the same words without
 * the colour and without buttons of its own, because there is nothing it has to do. What the supplier may still do (change or take back
 * a quote, remind the payer, record a payment) is a quiet row of buttons under the words.
 *
 * A request on measure of the showcase (SP-08e) that is still being negotiated has its own block, with the conversation and the offer
 * (`InquiryNow`): it is never taken as it is, nor answered with a quote. `inDrawer` is for the drawer of the list, which only links to the page.
 */
export function RequestNow({ request, actions, inDrawer = false }: { request: SupplierServiceRequest; actions: RequestActions; inDrawer?: boolean }) {
  if (closedWithRefund(request)) return <RefundClosure />;
  if (isOpenInquiry(request)) return <InquiryNow request={request} actions={actions} inDrawer={inDrawer} />;
  return <StandardRequestNow request={request} actions={actions} />;
}

function RefundClosure() {
  const { t } = useTranslation();
  return (
    <PlainSection title={t('serviceDispute.closedWithRefund')} data-testid="supplier-request-now">
      <p>{t('supplier.requests.reason.DisputeResolved')}</p>
    </PlainSection>
  );
}

function StandardRequestNow({ request, actions }: { request: SupplierServiceRequest; actions: RequestActions }) {
  const { t, i18n } = useTranslation();
  const { flags } = useFeatureFlags();
  const phase = phaseOf(request);
  const plan = actionsOf(request, { onlinePayments: isFeatureEnabled(flags, 'supplierOnlinePayments') });
  const waitingAuthorization = awaitingAuthorization(request) && ((phase === 'toAnswer' && !hasNoPrice(request)) || phase === 'backupActive');
  const pending = !allowsManualPayment(request) && (phase === 'scheduled' || phase === 'inProgress') && request.payment?.status !== 'Held';
  const retained = phase === 'completed' && request.payment?.status === 'Held';
  const state = pending ? 'prepayment' : retained ? 'retained' : phase === 'scheduled' && request.autoAccepted ? 'scheduledAuto' : phase;
  const base = `supplier.requests.now.${state}`;
  const online = !retained && phase === 'completed' && (request.requiresPrepayment || request.paymentMode === 'Online');
  const quoteFirst = plan.primary === 'quote';
  const toConfirm = phase === 'completed' && Boolean(request.payment?.needsAmountConfirmation || request.price?.needsCustomerConfirmation);
  const reason = reasonText(phase === 'rejected' ? request.rejectionReason : request.cancellationReason, t);
  const until = groupDueText(request, i18n.language) ?? '';
  const primaryHintKey = phase === 'toAnswer' && request.backup?.role === 'primary' ? `supplier.requests.backup.primaryHint.${request.backup.state}` : null;
  const primaryHint = primaryHintKey && i18n.exists(primaryHintKey) ? t(primaryHintKey, { time: until }) : null;

  const act = (kind: RequestAction): RunAction => {
    const id = request.id;
    const blocked = actions.suspended || actions.busy;
    switch (kind) {
      case 'take':
        return {
          label: t(quoteFirst ? 'supplier.requests.action.takeWithoutQuote' : 'supplier.requests.action.take'),
          onClick: () => actions.take(id),
          loading: actions.takingId === id,
          disabled: actions.suspended || (actions.busy && actions.takingId !== id),
          testId: 'supplier-request-take',
        };
      case 'acceptBackup':
        return {
          label: t('supplier.requests.action.acceptBackup'),
          onClick: () => actions.acceptBackup(id),
          loading: actions.acceptingBackupId === id,
          disabled: actions.suspended || (actions.busy && actions.acceptingBackupId !== id),
          testId: 'supplier-request-accept-backup',
        };
      case 'reject':
        return { label: t('supplier.requests.action.reject'), onClick: () => actions.askReject(id), disabled: blocked, testId: 'supplier-request-reject' };
      case 'recordPayment':
        return { label: t('supplier.requests.action.recordPayment'), onClick: () => actions.askRecordPayment(request), disabled: blocked, testId: 'supplier-request-record-payment' };
      case 'complete':
        return {
          label: t('supplier.requests.action.complete'),
          onClick: () => actions.complete(request),
          loading: actions.completingId === id,
          disabled: actions.suspended || (actions.busy && actions.completingId !== id),
          testId: 'supplier-request-complete',
        };
      case 'cancel':
        return { label: t('supplier.requests.action.cancel'), onClick: () => actions.askCancel(id), disabled: blocked, testId: 'supplier-request-cancel' };
      case 'quote':
        return { label: t('supplier.requests.action.quote'), onClick: () => actions.askQuote(request), disabled: blocked, testId: 'supplier-request-quote' };
      case 'editQuote':
        return { label: t('supplier.requests.action.editQuote'), onClick: () => actions.askQuote(request), disabled: blocked, testId: 'supplier-request-edit-quote' };
      case 'withdrawQuote':
        return { label: t('supplier.requests.action.withdrawQuote'), onClick: () => actions.askWithdrawQuote(id), disabled: blocked, testId: 'supplier-request-withdraw-quote' };
      case 'remindPayment':
        return {
          label: t('supplier.requests.action.remindPayment'),
          onClick: () => actions.remindPayment(id),
          loading: actions.remindingId === id,
          disabled: actions.suspended || (actions.busy && actions.remindingId !== id),
          testId: 'supplier-request-remind-payment',
        };
    }
  };

  const lines = (
    <>
      <p className="min-w-0 break-words">{t(online ? `${base}.youOnline` : quoteFirst ? `${base}.youQuote` : `${base}.you`, { time: until })}</p>
      <details className="mt-1">
        <summary className="w-fit cursor-pointer rounded py-2 text-sm font-medium focus-visible:ring-2 focus-visible:ring-ring">
          {t('supplier.requests.now.label.client')}
        </summary>
        <p className="pb-2 text-sm text-muted-foreground">{t(`${base}.client`)}</p>
      </details>
      {primaryHint ? (
        <p className="mt-2 break-words text-foreground/80" data-testid="supplier-request-backup-hint">
          {primaryHint}
        </p>
      ) : null}
      {reason ? <p className="mt-2 break-words text-foreground/80">{t('supplier.requests.now.reason', { reason })}</p> : null}
      {toConfirm ? <p className="mt-2 break-words font-medium">{t('supplier.requests.now.amountToConfirm')}</p> : null}
      {(phase === 'scheduled' || phase === 'inProgress') && (request.requiresPrepayment || request.paymentMode === 'Online') && request.payment?.status === 'Held' ? (
        <p className="mt-2 break-words text-foreground/80" data-testid="supplier-request-hold-note">
          {t('supplier.requests.now.holdWindow')}
        </p>
      ) : null}
    </>
  );

  const waitingQuote = phase === 'quotePending' && request.quote ? <QuoteSummary quote={request.quote} showcase={request.source === 'showcase'} currency={request.price?.currency} /> : null;
  const more =
    plan.more.length > 0 ? (
      <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:flex-wrap" data-testid="supplier-request-more-actions">
        {plan.more.map((kind) => {
          const action = act(kind);
          return (
            <Button
              key={kind}
              type="button"
              variant="outline"
              className={QUIET_BUTTON}
              loading={action.loading}
              disabled={action.disabled}
              onClick={() => action.onClick()}
              data-testid={action.testId}
            >
              {action.label}
            </Button>
          );
        })}
      </div>
    ) : null;
  const canRemind = plan.more.includes('remindPayment');
  const suspendedHint = actions.suspended ? (
    <p className="text-sm text-foreground/70" data-testid="supplier-request-actions-suspended">
      {t('supplier.requests.suspendedHint')}
    </p>
  ) : null;

  const settlement = request.payment?.status;
  if (phase === 'completed' && settlement && ['Held', 'Disputed', 'TransferFailed', 'Released', 'Refunded', 'PartiallyRefunded'].includes(settlement)) {
    return (
      <PlainSection title={t('supplier.requests.now.quietTitle')} data-testid="supplier-request-now">
        <p className="font-medium">{t(`supplier.requests.payment.status.${settlement}`)}</p>
        {settlement === 'Held' && <p>{t('supplier.requests.now.afterCompletion')}</p>}
      </PlainSection>
    );
  }

  if (!plan.primary) {
    return (
      <PlainSection title={t('supplier.requests.now.quietTitle')} data-testid="supplier-request-now">
        <p className="break-words font-medium">{t(waitingAuthorization ? 'serviceAuthorization.waiting' : `${base}.title`)}</p>
        <div className="text-sm sm:text-base">{waitingAuthorization ? t('serviceAuthorization.waitNote') : lines}</div>
        {waitingQuote}
        {more}
        {canRemind ? <p className="text-sm text-foreground/70">{t('supplier.requests.payment.remindHint')}</p> : null}
        {more ? suspendedHint : null}
      </PlainSection>
    );
  }

  const then = i18n.exists(`${base}.then`) ? t(`${base}.then`) : undefined;
  return (
    <>
      <FocusBlock
        data-testid="supplier-request-now"
        kicker={t('supplier.requests.now.kicker')}
        title={t(`${base}.title`)}
        when={respondByText(request, i18n.language, t) ?? undefined}
        body={lines}
        then={then}
        primary={act(plan.primary)}
        secondary={plan.secondary ? act(plan.secondary) : undefined}
      />
      {more}
      {suspendedHint}
    </>
  );
}

function NameWithFace({ name }: { name: string }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      <Monogram name={name} className="size-6 rounded-full text-[0.6rem] leading-none" />
      <span className="min-w-0 break-words">{name}</span>
    </span>
  );
}

function Fact({ label, value, note, testId }: { label: string; value: ReactNode; note?: ReactNode; testId: string }) {
  return (
    <div className="min-w-0" data-testid={testId}>
      <dt className="text-xs font-semibold uppercase tracking-wide text-foreground/70">{label}</dt>
      <dd className="mt-1 break-words font-semibold">{value}</dd>
      {note ? <dd className="break-words text-sm text-foreground/70">{note}</dd> : null}
    </div>
  );
}

const SIDE_BOX = 'rounded-xl bg-card ring-1 ring-inset ring-border';
const SERVICE_ICON = 'size-4 shrink-0 text-foreground/60';

export function RequestFacts({ request, compact = false, withDetails = false }: { request: SupplierServiceRequest; compact?: boolean; withDetails?: boolean }) {
  const { t, i18n } = useTranslation();
  const phase = phaseOf(request);
  const when = requestWhen(request, i18n.language, true);
  const day = request.scheduledFor || romeDateOf(request.scheduledStart);
  const over = phase === 'rejected' || phase === 'cancelled';
  const quote = phase === 'quotePending' ? (request.quote ?? null) : null;
  const supplierPrice = quote ? quote.totalCents : (request.price?.amountCents ?? null);
  const originalNet = request.payment?.netCents ?? supplierPrice;
  const service = supplierServicePrice(request);
  const net = closedWithRefund(request) ? 0 : originalNet == null ? null : Math.max(0, originalNet - (request.payment?.serviceRefundedCents ?? 0));
  const price = service ?? request.payment?.hostDocuments?.grossCents ?? request.payment?.amountCents ?? (originalNet == null || request.source === 'showcase' || allowsManualPayment(request) ? originalNet : grossCents(originalNet));
  const place = supplierPlaceLabel(request, t);
  const showcase = request.source === 'showcase';

  return (
    <dl className={cn('grid grid-cols-1 gap-x-4 gap-y-4 p-4 sm:grid-cols-2', SIDE_BOX, !compact && 'lg:grid-cols-4')} data-testid="supplier-request-facts">
      <Fact
        testId="supplier-request-when"
        label={t('supplier.requests.facts.when')}
        value={day && isStayDate(day) && when.day && !over ? (
          <Link className="inline-flex min-h-11 items-center gap-2 text-primary-text underline underline-offset-4" to={agendaHref('day', day, todayInRome())}>
            {when.day} · {t('nav.supplierAvailability')}
          </Link>
        ) : (when.day ?? t('supplier.requests.facts.whenTbd'))}
        note={
          [
            when.time,
            when.minutes ? formatWorkDuration(when.minutes, t) : null,
            request.urgency !== 'Normal' ? t('supplier.requests.facts.urgency', { level: t(URGENCY_KEYS[request.urgency] ?? URGENCY_KEYS.Normal) }) : null,
          ]
            .filter(Boolean)
            .join(' · ') || undefined
        }
      />
      <Fact
        testId="supplier-request-where"
        label={t('supplier.requests.facts.where')}
        value={place}
        note={withDetails || !request.city?.trim() ? undefined : (request.address ?? (request.contactDisclosed || over ? undefined : t('supplier.requests.facts.addressAfterTake')))}
      />
      <Fact
        testId="supplier-request-client"
        label={t('supplier.requests.facts.client')}
        value={request.clientName?.trim() ? <NameWithFace name={request.clientName} /> : t('supplier.requests.facts.clientUnknown')}
        note={showcase ? t('supplier.requests.facts.fromShowcase') : undefined}
      />
      <Fact
        testId="supplier-request-price"
        label={t(service != null ? 'serviceGuarantee.servicePrice' : 'supplier.requests.facts.price')}
        value={price !== null ? formatMoney(price, i18n.language, request.price?.currency) : t('supplier.requests.facts.priceTbd')}
        note={net !== null ? t('supplier.requests.facts.net', { amount: formatMoney(net, i18n.language, request.price?.currency) }) : quote ? t('supplier.requests.facts.quoteWaiting') : undefined}
      />
    </dl>
  );
}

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
        {request.notes ? (
          <Row label={t('supplier.requests.job.notes')} testId="supplier-request-notes">
            <span className="whitespace-pre-line">{request.notes}</span>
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
        {contact?.phone ? (
          <Row label={t('supplier.requests.contact.phone')} tall>
            <a href={`tel:${contact.phone.replace(/\s+/g, '')}`} className="inline-flex min-h-11 items-center gap-1 underline" data-testid="supplier-request-host-phone">
              <Phone aria-hidden="true" className="size-4" />
              {contact.phone}
            </a>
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
    content = (
      <p className="flex items-start gap-2 text-foreground/70" data-testid="supplier-request-contact-hidden">
        <Lock aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        <span>{t(closed ? 'supplier.requests.contact.closed' : 'supplier.requests.contact.afterTake')}</span>
      </p>
    );
  }
  return (
    <MoreGroup
      testId="supplier-request-contact"
      title={t('supplier.requests.contact.title')}
      sub={t(request.contactDisclosed ? 'supplier.requests.contact.subShown' : closed ? 'supplier.requests.contact.subClosed' : 'supplier.requests.contact.subHidden')}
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
