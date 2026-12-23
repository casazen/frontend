import { useState, type ReactNode } from 'react';
import { ExternalLink, MapPin, Phone } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { DeskLines, DeskMovements, DeskNotice, DeskQuote, DeskSection, type DeskLine, type DeskMovement } from '@/components/shared/desk/desk';
import { MoneySplit, type MoneySplitPart } from '@/components/shared/money-split';
import { Button } from '@/components/ui/button';
import { isFeatureEnabled } from '@/config/feature-flags';
import { refundState } from '@/features/service-requests/guarantee/refund-state';
import { closedWithRefund } from '@/features/service-requests/refund-closure';
import { RequestPhotosSection } from '@/features/service-requests/lib/request-photos';
import { supplierPlaceLabel } from '@/features/service-requests/lib/place';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { deskDay, deskDeadline, deskMoment, deskTime, isDeskToday, noonOf } from '@/lib/desk-when';
import { exactMoney } from '@/lib/exact-money';
import { heldMoneyParts } from '@/lib/service-money-split';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { useServicePaymentTerms } from '@/queries/use-service-payment-terms';
import type { SupplierServiceRequest } from '@/types/service-request';
import { SUPPLIER_PAYMENTS_PATH } from '../payments/payments-model';
import { isOpenInquiry } from '../inquiry/inquiry-model';
import { InquiryNow } from '../inquiry/inquiry-now';
import { SupplierComplaint } from '../inquiry/supplier-complaint';
import { useSupplierComplaint } from '../inquiry/use-supplier-complaint';
import { RequestChecklistPreview } from './request-checklist-preview';
import {
  actionsOf,
  allowsManualPayment,
  awaitingAuthorization,
  groupDueText,
  hasNoPrice,
  mapHref,
  phaseOf,
  reasonText,
  requestPath,
  requestTitle,
  respondByText,
  telHref,
  type RequestAction,
} from './request-model';
import { supplierShare, supplierStateOf } from './supplier-state';
import type { RequestActions } from './use-request-actions';

const key = 'requestDesk.supplier';
const ORDER: readonly MoneySplitPart['tone'][] = ['blocked', 'held', 'supplier', 'refunded', 'guarantee'];

interface Notice {
  tone: 'neutral' | 'info' | 'success' | 'warning' | 'danger';
  title: string;
  body?: ReactNode;
  then?: string;
}

export interface SupplierDesk {
  body: ReactNode;
  footer: ReactNode;
}

function whenLine(request: SupplierServiceRequest, language: string): string | null {
  const start = request.scheduledStart;
  if (!start) return request.scheduledFor ? deskDay(noonOf(request.scheduledFor), language) : null;
  return `${deskDay(start, language)}, ${[deskTime(start, language), request.scheduledEnd ? deskTime(request.scheduledEnd, language) : null].filter(Boolean).join('–')}`;
}

/** What the panel and the page of a request say to the supplier: what to do now, what it is paid and where the money is, the job, the customer. */
export function useSupplierDesk(request: SupplierServiceRequest, actions: RequestActions, { onPage = false }: { onPage?: boolean } = {}): SupplierDesk {
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  const { flags } = useFeatureFlags();
  const terms = useServicePaymentTerms();
  const onlinePayments = isFeatureEnabled(flags, 'supplierOnlinePayments');
  const complaint = useSupplierComplaint(request, actions.suspended);
  const [now] = useState(() => Date.now());

  const payment = request.payment;
  const currency = request.price?.currency;
  const money = (cents: number) => exactMoney(cents, language, currency);
  const state = supplierStateOf(request);
  const phase = phaseOf(request);
  const share = supplierShare(request);
  const net = share?.of ?? request.quote?.totalCents ?? request.price?.amountCents ?? null;
  const client = request.clientName?.trim() || t('supplier.requests.facts.clientUnknown');
  const refunded = payment?.serviceRefundedCents ?? 0;
  const dispute = complaint.dispute;
  const plan = actionsOf(request, { onlinePayments });
  const waitingAuthorization = awaitingAuthorization(request) && ((phase === 'toAnswer' && !hasNoPrice(request)) || phase === 'backupActive');
  const held = payment?.status === 'Held';

  const notice = ((): Notice => {
    switch (state) {
      case 'replyDispute': {
        const due = dispute?.replyDueAt ?? request.dispute?.replyDueAt;
        const late = due ? Date.parse(due) <= now : false;
        return {
          tone: 'warning',
          title: dispute?.openedBy === 'system' ? t('supplier.dispute.title.system') : t(`${key}.reported.title`, { client }),
          body: late || !due ? t('supplier.dispute.deadlineLate') : isDeskToday(due) ? t(`${key}.reported.bodyToday`, { time: deskTime(due, language) }) : t(`${key}.reported.body`, { when: deskMoment(due, language) }),
        };
      }
      case 'underReview':
        return { tone: 'info', title: t('requestDesk.host.underReview.title'), body: t(`${key}.underReview`) };
      case 'refunding':
        return { tone: 'info', title: t(`${key}.refunding.title`), body: t(`${key}.refunding.body`, { amount: money(dispute?.refundCents ?? 0) }) };
      case 'partlyPaid':
        return { tone: 'info', title: t(`${key}.partlyPaid.title`, { amount: money(share?.cents ?? 0), of: money(share?.of ?? 0) }), body: t(`${key}.partlyPaid.body`, { amount: money((share?.of ?? 0) - (share?.cents ?? 0)) }) };
      case 'notPaid':
        return { tone: 'danger', title: t(`${key}.notPaid.title`), body: t(`${key}.notPaid.body`, { amount: money(share?.of ?? 0) }), then: t(`${key}.notPaid.then`) };
      case 'transferWaiting':
        return { tone: 'warning', title: t(`${key}.transferWaiting.title`, { amount: money(share?.cents ?? 0) }), body: t(`${key}.transferWaiting.body`) };
      case 'paymentComing':
        return {
          tone: 'info',
          title: payment?.releaseAt ? t(`${key}.paymentComing.title`, { amount: money(share?.cents ?? 0), when: deskMoment(payment.releaseAt, language) }) : t(`${key}.paymentComing.titleNoDate`, { amount: money(share?.cents ?? 0) }),
          body: t(`${key}.paymentComing.body`, { window: terms.guarantee }),
        };
      case 'paid':
        if (payment?.status === 'Released') {
          return request.dispute
            ? { tone: 'success', title: t(request.dispute.status === 'Withdrawn' ? `${key}.paid.withdrawn` : `${key}.paid.right`), body: t(`${key}.paid.received`, { amount: money(share?.cents ?? 0) }) }
            : { tone: 'success', title: t(`${key}.paid.title`, { amount: money(share?.cents ?? 0) }), body: t(`${key}.paid.body`) };
        }
        return { tone: 'success', title: t('supplier.requests.now.paid.title'), body: t('supplier.requests.now.paid.you') };
      default:
        break;
    }

    if (phase === 'toAnswer' && !waitingAuthorization) {
      const by = respondByText(request, language, t);
      const quoteFirst = plan.primary === 'quote';
      const authorized = payment?.status === 'Authorized';
      const hintKey = `supplier.requests.backup.primaryHint.${request.backup?.state}`;
      const hint = request.backup?.role === 'primary' && i18n.exists(hintKey) ? t(hintKey, { time: groupDueText(request, language) }) : null;
      return {
        tone: 'warning',
        title: request.respondBy && by ? t(`${key}.toAnswer.title`, { when: deskDeadline(request.respondBy, language, t) }) : t('supplier.requests.now.toAnswer.title'),
        body: [authorized ? t(`${key}.toAnswer.authorized`) : t(quoteFirst ? 'supplier.requests.now.toAnswer.youQuote' : 'supplier.requests.now.toAnswer.you'), hint].filter(Boolean).join(' '),
        then: authorized ? undefined : t('supplier.requests.now.toAnswer.then'),
      };
    }
    if (waitingAuthorization) return { tone: 'info', title: t('serviceAuthorization.waiting'), body: t('serviceAuthorization.waitNote') };
    if (phase === 'scheduled') {
      const start = request.scheduledStart;
      const pending = !allowsManualPayment(request) && !held;
      return {
        tone: 'neutral',
        title: start ? t(`${key}.scheduled.title`, { day: deskDay(start, language), time: deskTime(start, language) }) : t('supplier.requests.now.scheduled.title'),
        body: pending ? t('supplier.requests.now.prepayment.you') : held ? t(`${key}.scheduled.held`) : t(request.autoAccepted ? 'supplier.requests.now.scheduledAuto.you' : 'supplier.requests.now.scheduled.you'),
        then: pending ? undefined : t(`${key}.scheduled.then`),
      };
    }
    const base = `supplier.requests.now.${phase}`;
    const reason = reasonText(phase === 'rejected' ? request.rejectionReason : request.cancellationReason, t);
    const until = groupDueText(request, language) ?? '';
    const online = phase === 'completed' && !allowsManualPayment(request);
    return {
      tone: phase === 'backupActive' ? 'warning' : phase === 'completed' ? (payment?.late ? 'warning' : 'info') : phase === 'quotePending' || phase === 'proposalPending' || phase.startsWith('backup') ? 'info' : 'neutral',
      title: t(`${base}.title`),
      body: [
        t(online ? `${base}.youOnline` : `${base}.you`, { time: until }),
        reason ? t('supplier.requests.now.reason', { reason }) : null,
        payment?.late ? t('supplier.requests.payment.late') : null,
        phase === 'completed' && (payment?.needsAmountConfirmation || request.price?.needsCustomerConfirmation) ? t('supplier.requests.now.amountToConfirm') : null,
      ].filter(Boolean).join(' '),
      then: plan.more.includes('remindPayment') ? t('supplier.requests.payment.remindHint') : i18n.exists(`${base}.then`) ? t(`${base}.then`) : undefined,
    };
  })();

  const act = (kind: RequestAction, variant: 'default' | 'outline') => {
    const blocked = actions.suspended || actions.busy;
    const spec: Record<RequestAction, { label: string; run: () => void; loading?: boolean; danger?: boolean; testId: string }> = {
      take: { label: t(plan.primary === 'quote' ? 'supplier.requests.action.takeWithoutQuote' : 'supplier.requests.action.take'), run: () => actions.take(request.id), loading: actions.takingId === request.id, testId: 'supplier-request-take' },
      acceptBackup: { label: t('supplier.requests.action.acceptBackup'), run: () => actions.acceptBackup(request.id), loading: actions.acceptingBackupId === request.id, testId: 'supplier-request-accept-backup' },
      reject: { label: t(`${key}.cannot`), run: () => actions.askReject(request.id, request), testId: 'supplier-request-reject' },
      complete: { label: t('supplier.requests.action.completeShort'), run: () => actions.complete(request), loading: actions.completingId === request.id, testId: 'supplier-request-complete' },
      cancel: { label: t('supplier.requests.action.cancel'), run: () => actions.askCancel(request.id, request), danger: true, testId: 'supplier-request-cancel' },
      quote: { label: t('supplier.requests.action.quote'), run: () => actions.askQuote(request), testId: 'supplier-request-quote' },
      editQuote: { label: t('supplier.requests.action.editQuote'), run: () => actions.askQuote(request), testId: 'supplier-request-edit-quote' },
      withdrawQuote: { label: t('supplier.requests.action.withdrawQuote'), run: () => actions.askWithdrawQuote(request.id), testId: 'supplier-request-withdraw-quote' },
      remindPayment: { label: t('supplier.requests.action.remindPayment'), run: () => actions.remindPayment(request.id), loading: actions.remindingId === request.id, testId: 'supplier-request-remind-payment' },
      recordPayment: { label: t('supplier.requests.action.recordPayment'), run: () => actions.askRecordPayment(request), testId: 'supplier-request-record-payment' },
    };
    const { label, run, loading, danger, testId } = spec[kind];
    return (
      <Button key={kind} type="button" variant={danger ? 'danger-outline' : variant} className={variant === 'outline' ? 'bg-card' : undefined} loading={loading} disabled={blocked && !loading} onClick={run} data-testid={testId}>
        {label}
      </Button>
    );
  };

  const inquiry = isOpenInquiry(request);
  const stripeAccount = (
    <Button asChild variant={state === 'transferWaiting' ? 'default' : 'outline'} className={state === 'transferWaiting' ? undefined : 'bg-card'}>
      <Link to={SUPPLIER_PAYMENTS_PATH} data-testid="supplier-request-stripe">{t(state === 'transferWaiting' ? `${key}.resumeStripe` : `${key}.openStripe`)}</Link>
    </Button>
  );
  const footer = ((): ReactNode => {
    if (inquiry) return null;
    if (state === 'replyDispute') return complaint.footer;
    if (state === 'underReview' || state === 'refunding' || state === 'paymentComing' || state === 'notPaid') return null;
    if (state === 'transferWaiting' || ((state === 'paid' || state === 'partlyPaid') && payment?.transferId)) return stripeAccount;
    const buttons = [...plan.more.map((kind) => act(kind, 'outline')), plan.secondary ? act(plan.secondary, 'outline') : null, plan.primary ? act(plan.primary, 'default') : null].filter(Boolean);
    return buttons.length > 0 ? <>{buttons}</> : null;
  })();

  // The parts are those of the customer's payment: the supplier reads its own first, then what went back, then the guarantee.
  const guaranteeCents = payment?.serviceRefundedCents != null ? (payment.amountCents ?? 0) - (payment.netCents ?? 0) : 0;
  const parts = payment?.serviceRefundedCents != null && payment.status && payment.amountCents
    ? heldMoneyParts({ status: payment.status, amountCents: payment.amountCents, guaranteeCents, refundedCents: refunded }, 'supplier', t)
    : null;
  const ordered = parts ? [...parts].sort((a, b) => ORDER.indexOf(a.tone) - ORDER.indexOf(b.tone)) : null;
  const showSplit = ordered && payment?.status !== 'Authorized';

  const movements: DeskMovement[] = [];
  if (payment && !allowsManualPayment(request)) {
    const done = { state: t('desk.movement.done'), tone: 'success' as const };
    if (payment.status === 'Authorized' && payment.authorizedAt) movements.push({ key: 'authorized', title: t('moneySplit.supplier.blocked'), at: deskMoment(payment.authorizedAt, language), amount: money(payment.amountCents ?? 0), state: t('desk.movement.authorized'), tone: 'info' });
    const paidAt = payment.capturedAt ?? payment.paidAt;
    if (paidAt) movements.push({ key: 'paid', title: t(`${key}.movement.paid`), at: deskMoment(paidAt, language), amount: money(payment.amountCents ?? 0), ...done });
    for (const [index, refund] of (payment.refunds ?? []).entries()) {
      const { state: word, tone } = refundState(refund.status);
      movements.push({ key: `refund-${index}`, title: t('serviceGuarantee.history.refund'), at: deskMoment(refund.at, language), amount: money(refund.amountCents), state: t(`desk.movement.${word}`), tone });
    }
    const transfer = { key: 'transfer', title: t(`${key}.movement.transfer`), amount: money(share?.cents ?? 0) };
    if (payment.transferId && payment.releasedAt) movements.push({ ...transfer, at: deskMoment(payment.releasedAt, language), ...done, ids: [payment.transferId] });
    else if (state === 'transferWaiting') movements.push({ ...transfer, at: t(`${key}.movement.retry`), state: t('desk.movement.waiting'), tone: 'warning' });
    else if (state === 'paymentComing' && payment.releaseAt) movements.push({ ...transfer, at: t(`${key}.movement.from`, { when: formatRomeDateTime(payment.releaseAt, language, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) }), state: t('desk.movement.planned'), tone: 'neutral' });
  }

  const pay: DeskLine[] = [];
  if (!showSplit && net != null) {
    if (request.quote && phase === 'quotePending') pay.push(...request.quote.lines.map((line) => ({ label: line.label, value: money(line.amountCents) })));
    const total = payment?.amountCents;
    if (total != null && payment?.netCents != null && total > payment.netCents) {
      pay.push({ label: t(`${key}.pay.customerTotal`), value: money(total) }, { label: t('moneySplit.supplier.guarantee'), value: money(total - payment.netCents) });
    }
    pay.push({ label: <b className="text-foreground">{t('moneySplit.supplier.supplier')}</b>, value: <b>{money(closedWithRefund(request) ? 0 : (share?.cents ?? net))}</b> });
  }

  const disclosed = request.contactDisclosed;
  const phone = disclosed ? request.hostContact?.phone?.trim() : null;
  const map = disclosed ? mapHref(request) : null;
  const place = disclosed && request.address ? [request.propertyName, request.address, request.city].filter(Boolean).join(', ') : [request.propertyName, supplierPlaceLabel(request, t)].filter(Boolean).join(' · ');
  const urgency = request.urgency === 'Normal' ? null : t(request.urgency === 'High' ? 'serviceRequest.urgencyHigh' : 'serviceRequest.urgencyEmergency');

  const whenWhere = (
    <DeskSection title={t('interventions.card.whenWhere')} testId="supplier-request-when">
      <p className="text-sm wrap-break-word">{[whenLine(request, language) ?? t('supplier.requests.facts.whenTbd'), place, urgency].filter(Boolean).join(' · ')}</p>
      {!disclosed && phase === 'toAnswer' ? <p className="text-[13px] text-muted-foreground" data-testid="supplier-request-contact-hidden">{t('supplier.requests.contact.afterTake')}</p> : null}
      {phone || map ? (
        <div className="flex flex-wrap gap-2 pt-1">
          {phone ? <Button asChild variant="outline" size="sm" className="bg-card text-[13px]"><a href={telHref(phone)} data-testid="supplier-request-host-phone"><Phone aria-hidden="true" className="size-4" />{t(`${key}.callClient`)}</a></Button> : null}
          {map ? <Button asChild variant="outline" size="sm" className="bg-card text-[13px]"><a href={map} target="_blank" rel="noopener noreferrer"><MapPin aria-hidden="true" className="size-4" />{t('supplier.requests.action.map')}</a></Button> : null}
        </div>
      ) : null}
    </DeskSection>
  );

  const complaintBlock = dispute ? <SupplierComplaint request={request} complaint={complaint} client={client} money={money} /> : null;
  const early = state === 'toAnswer' || state === 'replyDispute' || state === 'underReview';
  const split = showSplit && ordered ? (
    <MoneySplit title={t('moneySplit.title', { amount: money(payment?.amountCents ?? 0) })} totalLabel={t('moneySplit.total')} parts={ordered} money={money} testId="supplier-money-split" />
  ) : null;

  const body = (
    <>
      {inquiry ? (
        <InquiryNow request={request} actions={actions} inDrawer={!onPage} />
      ) : (
        <DeskNotice tone={notice.tone} title={notice.title} then={notice.then} testId="supplier-request-now">
          {notice.body}
        </DeskNotice>
      )}
      {actions.suspended && (footer || inquiry) ? <p className="text-sm text-muted-foreground" data-testid="supplier-request-actions-suspended">{t('supplier.requests.suspendedHint')}</p> : null}
      {early ? complaintBlock : split}
      {state === 'toAnswer' ? whenWhere : null}
      <RequestChecklistPreview request={request} />
      <RequestPhotosSection photos={request.photos} side="supplier" description={requestTitle(request, t)} />
      {pay.length > 0 && !early ? null : pay.length > 0 && state === 'toAnswer' ? <DeskSection title={t(`${key}.pay.title`)} testId="supplier-request-pay"><DeskLines lines={pay} /></DeskSection> : null}
      {early && state !== 'toAnswer' ? split : null}
      {state === 'replyDispute' || state === 'underReview' ? null : <DeskMovements title={t('desk.movements')} movements={movements} testId="supplier-request-movements" />}
      {early ? null : complaintBlock}
      {state === 'toAnswer' ? null : whenWhere}
      {pay.length > 0 && state !== 'toAnswer' ? <DeskSection title={t(`${key}.pay.title`)} testId="supplier-request-pay"><DeskLines lines={pay} />{request.quote?.note && phase === 'quotePending' ? <p className="text-[13px] text-muted-foreground">{request.quote.note}</p> : null}</DeskSection> : null}
      {request.notes?.trim() ? <DeskSection title={t('supplier.requests.job.notes')} testId="supplier-request-notes"><DeskQuote>{request.notes.trim()}</DeskQuote></DeskSection> : null}
      {onPage ? null : (
        <Button asChild variant="ghost" size="sm" className="text-[13px]">
          <Link to={requestPath(request.id)} data-testid="supplier-request-page"><ExternalLink aria-hidden="true" className="size-4" />{t('supplier.requests.action.openPage')}</Link>
        </Button>
      )}
    </>
  );

  return { body, footer };
}
