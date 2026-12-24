import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Trans, useTranslation } from 'react-i18next';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Clock, ExternalLink, Lock, MessageSquare, Phone, UserCog } from 'lucide-react';
import { answerServiceRequestQuote } from '@/api/service-requests.api';
import { DeskLines, DeskNotice, DeskQuote, DeskSection, type DeskLine } from '@/components/shared/desk/desk';
import { MoneySplit } from '@/components/shared/money-split';
import { Button } from '@/components/ui/button';
import { heldMoneyParts } from '@/lib/service-money-split';
import { getProblemMessage } from '@/lib/api-errors';
import { deskDay, deskDeadline, deskMoment, deskTime, isDeskToday } from '@/lib/desk-when';
import { commissionCents, grossCents } from '@/lib/supplier-pricing';
import { useDelegatedPortalPath } from '@/features/supplier/delegation/use-delegated-portal';
import { requestTitle } from '@/features/supplier/requests/request-model';
import { refreshSupplierRequests } from '@/queries/refresh-supplier-requests';
import { useServicePaymentTerms } from '@/queries/use-service-payment-terms';
import { isOpenServiceDispute } from '@/types/service-dispute';
import type { ServiceRequest } from '@/types/service-request';
import { HostComplaint } from '../guarantee/host-complaint';
import { StripeHistory } from '../guarantee/stripe-history';
import { useHostGuarantee } from '../guarantee/use-host-guarantee';
import { isFeatureEnabled } from '@/config/feature-flags';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { AddRequestPhotos } from '../lib/add-request-photos';
import { DeskPhotos, RequestPhotosSection } from '../lib/request-photos';
import { noPropertyLabel } from '../lib/place';
import { checklistLabel, workProofStatus } from '../lib/work-proof';
import { cancellationReasonText, historyEvents, isTrustedPrice, supplierRef } from '../long-rent/long-rent-request-model';
import { awaitingStripe, needsAuthorization } from '../prepayment';
import { closedWithRefund } from '../refund-closure';
import { InterventionGroup } from './intervention-group';
import { againPathOf, canDo, hostActionKind, phoneHref, remindWaitText, supplierWhatsAppHref, type HostPermissions } from './intervention-model';
import { exactPriceText, requestMoney } from './intervention-money';
import { InterventionPayerSection } from './intervention-payer';
import { interventionStateOf } from './intervention-state';
import { interventionPath } from './paths';
import { ChangeSupplierButton } from './reassign-supplier';
import type { InterventionActions } from './use-intervention-actions';

const MONEY_STEPS = ['now', 'accept', 'done', 'paid'] as const;
const key = 'requestDesk.host';

interface Notice {
  tone: 'neutral' | 'info' | 'success' | 'warning' | 'danger';
  title: string;
  body?: ReactNode;
  then?: string;
}

export interface InterventionDesk {
  body: ReactNode;
  footer: ReactNode;
  dialogs: ReactNode;
}

function whenLine(request: Pick<ServiceRequest, 'scheduledStart' | 'scheduledEnd'>, language: string): string | null {
  if (!request.scheduledStart) return null;
  const start = deskTime(request.scheduledStart, language);
  const time = start === '00:00' && !request.scheduledEnd ? null : [start, request.scheduledEnd ? deskTime(request.scheduledEnd, language) : null].filter(Boolean).join('–');
  return [deskDay(request.scheduledStart, language), time].filter(Boolean).join(', ');
}

/** What the panel and the page of an intervention say, in the order of the mockup: what happens now, the money, the job, the people, the history. */
export function useInterventionDesk(request: ServiceRequest, actions: InterventionActions, permissions: HostPermissions, { onPage = false }: { onPage?: boolean } = {}): InterventionDesk {
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  const client = useQueryClient();
  const terms = useServicePaymentTerms();
  const over = closedWithRefund(request);
  const { flags } = useFeatureFlags();
  const supplierPortal = useDelegatedPortalPath(request.supplierOrgId);
  const guarantee = useHostGuarantee('short-rent', request, permissions.canRequest && !over);
  const { payment, problem } = guarantee;
  const reminded = request.lastRemindedAt;
  const answer = useMutation({
    mutationFn: (choice: 'accept' | 'reject') => answerServiceRequestQuote(request.id, request.quote?.sentAt ?? '', choice, false),
    onSuccess: (updated) => client.setQueryData(['service-requests', 'host', 'detail', request.id], updated),
    onSettled: () => refreshSupplierRequests(client),
  });

  const state = interventionStateOf(request);
  const title = requestTitle(request, t);
  const { supplier, supplierStart } = supplierRef(request, t);
  const money = (cents: number) => requestMoney(cents, request, language);
  const price = exactPriceText(request, language);
  const at = (iso: string) => deskDeadline(iso, language, t);
  const kind = hostActionKind(request);
  const paymentSent = actions.paymentSent && awaitingStripe(request);
  const stripeWorking = paymentSent || request.paymentStatus === 'Processing';
  const busy = actions.busy || answer.isPending || stripeWorking || guarantee.busy;
  const toAuthorize = Boolean(needsAuthorization(request));
  const settled = guarantee.netRefundCents;
  const guaranteeCents = payment?.guaranteeCents ?? request.paymentGuaranteeCents ?? 0;
  const paidCents = payment?.amountCents ?? request.paymentAmountCents ?? 0;
  const problemOpen = isOpenServiceDispute(problem?.status ?? request.dispute?.status);
  const decideBy = problem?.decideBy;

  const notice = ((): Notice => {
    switch (state) {
      case 'problemReported': {
        const due = problem?.supplierReplyDueAt ?? request.dispute?.replyDueAt;
        return { tone: 'warning', title: t(`${key}.problemReported.title`), body: due ? t(`${key}.problemReported.body`, { when: deskMoment(due, language) }) : t(`${key}.problemReported.bodyNoDate`), then: decideBy ? t(`${key}.problemReported.then`, { when: deskMoment(decideBy, language) }) : undefined };
      }
      case 'underReview':
        return { tone: 'warning', title: t(`${key}.underReview.title`), body: decideBy ? t(`${key}.underReview.body`, { when: deskMoment(decideBy, language), amount: money(paidCents - guaranteeCents) }) : t(`${key}.underReview.bodyNoDate`) };
      case 'refunding':
        return { tone: 'info', title: t(`${key}.refunding.title`), body: t(`${key}.refunding.body`, { amount: money(problem?.refundCents ?? 0) }), then: (problem?.refundCents ?? 0) < paidCents - guaranteeCents ? t(`${key}.refunding.then`) : undefined };
      case 'partlyRefunded':
        return { tone: 'info', title: t(`${key}.refunded.title`, { amount: money(settled || (request.paymentRefundedCents ?? 0)) }), body: t(`${key}.refunded.partly`, { amount: money(paidCents - (settled || (request.paymentRefundedCents ?? 0))) }) };
      case 'refunded': {
        const back = settled || (request.paymentRefundedCents ?? 0);
        if (!back) return { tone: 'info', title: t('serviceDispute.closedWithRefund'), body: t('serviceDispute.refundExplanation') };
        return { tone: 'info', title: t(`${key}.refunded.title`, { amount: money(back) }), body: t(guaranteeCents > 0 ? `${key}.refunded.full` : `${key}.refunded.fullNoGuarantee`, { amount: money(guaranteeCents) }) };
      }
      case 'paidDisputeClosed':
        return { tone: 'neutral', title: t(problem?.status === 'Withdrawn' || request.dispute?.status === 'Withdrawn' ? `${key}.supplierRight.withdrawn` : `${key}.supplierRight.title`), body: t(`${key}.supplierRight.body`) };
      case 'paid':
        return payment
          ? { tone: 'success', title: t('longRentRequests.next.paid.title'), body: t(`${key}.paid.body`, { amount: money(paidCents - guaranteeCents) }) }
          : { tone: 'success', title: t('longRentRequests.next.paid.title'), body: t('longRentRequests.next.paid.body') };
      case 'quote': {
        const quote = request.quote;
        const authorized = request.requiresPrepayment && request.paymentStatus === 'Authorized';
        return {
          tone: 'warning',
          title: t(`${key}.quote.title`, { amount: price ?? '' }),
          body: [quote ? t(`${key}.quote.answered`, { supplier: supplierStart, when: at(quote.sentAt) }) : null, quote?.answerBy ? t(`${key}.quote.answerBy`, { when: at(quote.answerBy) }) : null].filter(Boolean).join(' '),
          then: t(toAuthorize ? 'serviceAuthorization.quote' : authorized ? 'serviceAuthorization.ready' : request.paymentMode === 'Manual' ? `${key}.quote.thenManual` : `${key}.quote.then`),
        };
      }
      case 'proposal': {
        const proposal = request.proposal;
        const proposed = proposal ? whenLine({ scheduledStart: proposal.startUtc, scheduledEnd: proposal.endUtc }, language) : null;
        const asked = whenLine(request, language);
        return {
          tone: 'warning',
          title: t('longRentRequests.next.proposal.title', { supplier, supplierStart }),
          body: (
            <>
              <p>{t('longRentRequests.next.proposal.body', { when: proposed })}{asked ? ` ${t('longRentRequests.next.proposal.asked', { when: asked })}` : ''}</p>
              {proposal?.message?.trim() ? <p>{t('longRentRequests.next.proposal.message', { message: proposal.message.trim() })}</p> : null}
            </>
          ),
          then: t(toAuthorize ? 'serviceAuthorization.proposal' : 'longRentRequests.next.proposal.then'),
        };
      }
      case 'authorize':
        return { tone: 'warning', title: t('serviceAuthorization.title'), body: t('serviceAuthorization.hold'), then: t('serviceAuthorization.validity', { validity: terms.authorization }) };
      case 'waiting': {
        if (request.requiresPrepayment && request.paymentStatus === 'Authorized') return { tone: 'info', title: t(`${key}.authorized.title`), body: t(`${key}.authorized.body`), then: t(`${key}.authorized.then`) };
        const wait = remindWaitText(request, t);
        return {
          tone: 'info',
          title: t('longRentRequests.next.waiting.title', { supplier, supplierStart }),
          body: [request.respondBy ? t(`${key}.waiting.respondBy`, { when: at(request.respondBy) }) : t('longRentRequests.next.waiting.body'), reminded ? t('longRentRequests.next.waiting.reminded', { when: at(reminded) }) : null, wait ? `${wait}.` : null].filter(Boolean).join(' '),
          then: request.group?.phase === 'PrimaryWindow' ? t('interventions.group.waitingNote') : t('longRentRequests.next.waiting.then'),
        };
      }
      case 'taken': {
        const held = request.paymentStatus === 'Held';
        const start = request.scheduledStart;
        const name = held ? t(`${key}.taken.titleSupplier`, { day: start ? deskDay(start, language) : '', time: start ? deskTime(start, language) : '' }) : null;
        return {
          tone: 'neutral',
          title: start ? (name ?? t(`${key}.taken.title`, { supplier: supplierStart, day: deskDay(start, language), time: deskTime(start, language) })) : t('longRentRequests.next.scheduled.titleNoDay'),
          body: held ? t(`${key}.taken.held`) : t('longRentRequests.next.scheduled.bodyNoDay', { supplier, supplierStart }),
          then: t(held ? `${key}.taken.then` : 'longRentRequests.next.scheduled.then'),
        };
      }
      case 'working':
        return { tone: 'neutral', title: t('longRentRequests.next.inProgress.title'), body: request.startedAt ? t('longRentRequests.next.inProgress.bodySince', { supplier, supplierStart, when: at(request.startedAt) }) : t('longRentRequests.next.inProgress.body', { supplier, supplierStart }), then: t('longRentRequests.next.inProgress.then') };
      case 'amount': {
        const quoted = request.price?.quotedAmountCents;
        return { tone: 'warning', title: t('longRentRequests.next.confirmAmount.title'), body: t(quoted == null ? 'longRentRequests.next.confirmAmount.bodyNoQuote' : 'longRentRequests.next.confirmAmount.body', { supplier, supplierStart, final: price ?? '', quoted: quoted == null ? '' : money(quoted) }), then: t('longRentRequests.next.confirmAmount.then') };
      }
      case 'toCheck':
        return payment?.releaseAt
          ? { tone: 'warning', title: t(`${key}.toCheck.title`, { when: deskMoment(payment.releaseAt, language) }), body: t(`${key}.toCheck.body`), then: t(`${key}.toCheck.then`) }
          : { tone: 'info', title: t('longRentRequests.next.pay.received'), body: t('longRentRequests.next.pay.follow') };
      case 'toPay':
        return kind === 'markPaid'
          ? { tone: 'warning', title: t('longRentRequests.next.pay.title'), body: price ? t('longRentRequests.next.pay.bodyManual', { amount: price }) : t('longRentRequests.next.pay.bodyManualNoAmount') }
          : { tone: 'warning', title: t(`${key}.toPay.title`), body: price ? t('longRentRequests.next.pay.bodyOnline', { amount: price }) : t('longRentRequests.next.pay.bodyOnlineNoAmount'), then: t(`${key}.toPay.then`) };
      case 'completed':
        return { tone: 'info', title: t('longRentRequests.next.pay.received'), body: t('longRentRequests.next.pay.follow') };
      case 'rejected': {
        const reason = request.rejectionReason?.trim();
        return { tone: 'warning', title: t('longRentRequests.next.rejected.title', { supplier, supplierStart }), body: `${reason ? t('longRentRequests.next.rejected.reason', { reason }) : t('longRentRequests.next.rejected.noReason')} ${t('longRentRequests.next.rejected.body')}` };
      }
      default: {
        const reason = cancellationReasonText(request.cancellationReason, t);
        const by = request.cancelledBy === 'Host' || request.cancelledBy === 'Supplier' || request.cancelledBy === 'System' ? t(`longRentRequests.next.cancelled.by.${request.cancelledBy}`) : null;
        return { tone: 'neutral', title: t('longRentRequests.next.cancelled.title'), body: [by, reason ? t('longRentRequests.next.cancelled.reason', { reason }) : null].filter(Boolean).join(' ') || undefined };
      }
    }
  })();

  const { canManage, canRequest } = permissions;
  const button = (label: string, onClick: () => void, options: { primary?: boolean; danger?: boolean; icon?: ReactNode; loading?: boolean; testId: string }) => (
    <Button type="button" variant={options.primary ? 'default' : options.danger ? 'danger-outline' : 'outline'} disabled={busy} loading={options.loading} onClick={onClick} data-testid={options.testId} className={options.primary ? undefined : 'bg-card'}>
      {options.icon}
      {label}
    </Button>
  );
  const again = canRequest ? (
    <Button asChild variant={state === 'rejected' ? 'default' : 'outline'} className={state === 'rejected' ? undefined : 'bg-card'} data-testid="desk-again">
      <Link to={againPathOf(request)}>{t(state === 'rejected' ? 'longRentRequests.next.rejected.action' : 'interventions.action.requestAgain')}</Link>
    </Button>
  ) : null;
  const cancel = canManage && canDo(request, 'cancel') ? button(t('interventions.action.cancel'), () => actions.steps.cancel(request), { danger: true, testId: 'intervention-drawer-cancel' }) : null;

  const footer = ((): ReactNode => {
    switch (state) {
      case 'quote':
        return canManage ? (
          <>
            {button(t('hostQuote.reject'), () => answer.mutate('reject'), { testId: 'desk-quote-reject' })}
            {toAuthorize
              ? button(t('serviceAuthorization.authorize', { amount: price ?? '' }), () => actions.steps.pay(request), { primary: true, icon: <Lock aria-hidden="true" />, testId: 'desk-authorize' })
              : button(t('hostQuote.accept'), () => answer.mutate('accept'), { primary: true, loading: answer.isPending, testId: 'desk-quote-accept' })}
          </>
        ) : null;
      case 'proposal':
        return canManage ? (
          <>
            {button(t('longRentRequests.next.proposal.reject'), () => actions.steps.rejectProposal(request), { testId: 'desk-proposal-reject' })}
            {toAuthorize && price
              ? button(t('serviceAuthorization.authorize', { amount: price }), () => actions.steps.pay(request), { primary: true, icon: <Lock aria-hidden="true" />, testId: 'desk-authorize' })
              : button(t('longRentRequests.next.proposal.accept'), () => actions.steps.acceptProposal(request), { primary: true, testId: 'desk-proposal-accept' })}
          </>
        ) : null;
      case 'authorize':
        return (
          <>
            {cancel}
            {canManage && price ? button(t('serviceAuthorization.authorize', { amount: price }), () => actions.steps.pay(request), { primary: true, icon: <Lock aria-hidden="true" />, testId: 'desk-authorize' }) : null}
          </>
        );
      case 'waiting':
        return (
          <>
            {cancel}
            {canManage && kind === 'remind' ? button(t('longRentRequests.next.waiting.remind'), () => actions.steps.remind(request), { primary: true, testId: 'desk-remind' }) : null}
          </>
        );
      case 'amount':
        return canManage ? button(price ? t('longRentRequests.next.confirmAmount.actionAmount', { amount: price }) : t('longRentRequests.next.confirmAmount.action'), () => actions.steps.confirmAmount(request), { primary: true, testId: 'desk-confirm-amount' }) : null;
      case 'toPay':
        if (kind === 'markPaid') return canRequest ? button(t('longRentRequests.next.pay.actionManual'), () => actions.steps.markPaid(request), { primary: true, testId: 'desk-mark-paid' }) : null;
        return canManage && kind === 'pay' ? button(price ? t('longRentRequests.next.pay.actionOnline', { amount: price }) : t('longRentRequests.next.pay.actionOnlineNoAmount'), () => actions.steps.pay(request), { primary: true, testId: 'desk-pay' }) : null;
      case 'toCheck':
        return (
          <>
            {guarantee.canConfirmOk ? button(t('serviceGuarantee.confirmOk.open'), guarantee.openConfirm, { testId: 'host-guarantee-confirm-ok' }) : null}
            {guarantee.canReport ? button(t('serviceGuarantee.report.open'), guarantee.openReport, { testId: 'host-guarantee-report' }) : null}
          </>
        );
      case 'problemReported':
      case 'underReview':
        return canRequest && problem && problemOpen ? button(t('serviceGuarantee.problem.withdraw'), guarantee.withdraw, { testId: 'host-guarantee-withdraw' }) : null;
      case 'refunding':
        return null;
      case 'taken':
      case 'working':
        return cancel || guarantee.canReport ? (
          <>
            {cancel}
            {guarantee.canReport ? button(t('serviceGuarantee.report.open'), guarantee.openReport, { testId: 'host-guarantee-report' }) : null}
          </>
        ) : null;
      default:
        return again;
    }
  })();

  const parts = payment?.heldByCasaZen ? heldMoneyParts({ ...payment, refundedCents: guarantee.netRefundCents }, 'host', t) : null;
  const history = payment?.stripeHistory;
  const proof = workProofStatus(request);
  const workPhotos = request.workPhotos ?? [];
  const showProof = Boolean(proof?.done || workPhotos.length);
  const hasMoneyStory = parts !== null;
  const net = request.quote?.totalCents ?? request.price?.amountCents;
  // A payment made before today's rate has another total: its parts cannot be worked out from the price.
  const knownSplit = !isTrustedPrice(request) && net != null && (request.paymentAmountCents == null || request.paymentAmountCents === grossCents(net));
  const quoteLines: DeskLine[] = request.quote
    ? [
        ...request.quote.lines.map((line) => ({ label: line.label, value: money(line.amountCents) })),
        ...(knownSplit ? [{ label: t(`${key}.guarantee`), value: money(commissionCents(net)) }] : []),
        { label: t(`${key}.quoteTotal`), value: price, total: true },
      ]
    : toAuthorize && knownSplit
      ? [
          { label: t(`${key}.supplierPrice`), value: money(net) },
          { label: t(`${key}.guarantee`), value: money(commissionCents(net)) },
          { label: t(`${key}.total`), value: price, total: true },
        ]
      : [];

  const events = [
    ...(request.quote ? [{ id: 'quote', at: request.quote.sentAt, title: t(`${key}.history.quote`, { amount: price ?? '' }), note: null as string | null }] : []),
    ...historyEvents(request, t).map((event) => ({
      id: event.id,
      at: event.at,
      title: event.id === 'Richiesto' ? t(`${key}.history.sent`, { supplier }) : event.title,
      note: event.description ?? null,
    })),
  ].sort((a, b) => String(b.at).localeCompare(String(a.at)));

  const cancelInBody = cancel !== null && ['quote', 'proposal', 'amount', 'toPay'].includes(state);
  const stay = request.stay;
  const contact = request.supplierContact;
  const phone = contact?.phone?.trim();
  const whatsApp = supplierWhatsAppHref(request, language, t);
  const where = request.propertyId ? [request.propertyName, request.propertyAddress, request.propertyCity].filter(Boolean).join(', ') : noPropertyLabel(request, t);
  const urgency = request.urgency === 'High' ? t('serviceRequest.urgencyHigh') : request.urgency === 'Emergency' ? t('serviceRequest.urgencyEmergency') : null;
  const place = [whenLine(request, language) ?? t('interventions.list.noTime'), where, urgency].filter(Boolean).join(' · ');

  const complaint = problem ? <HostComplaint request={request} guarantee={guarantee} money={money} canAct={canRequest && !over} /> : null;
  const proofSection = showProof ? (
        <DeskSection title={t(`${key}.proof`)} testId="intervention-work-proof">
          {proof ? <p className="text-sm">{t(proof.openItems.length === 0 ? 'requestDesk.listDone' : 'requestDesk.listPartly', { done: proof.done, total: proof.items.length })}</p> : null}
          {proof && !hasMoneyStory ? (
            <ul className="list-disc space-y-0.5 ps-5 text-sm">
              {proof.items.map((item) => (
                <li key={item.id}>
                  {checklistLabel(item, t)}
                  {item.done && item.doneAt ? <span className="text-muted-foreground"> · {t(`${key}.doneAt`, { time: deskTime(item.doneAt, language) })}</span> : null}
                </li>
              ))}
            </ul>
          ) : null}
          <DeskPhotos
            photos={workPhotos.map((photo) => ({ id: photo.id, url: photo.url, caption: t(photo.phase === 'Before' ? 'requestDesk.before' : 'requestDesk.after') }))}
            title={t('interventions.photos.title')}
            description={title}
            testId="intervention-photos"
          />
          {request.completionNotes?.trim() ? <DeskQuote>{request.completionNotes.trim()}</DeskQuote> : null}
        </DeskSection>
      ) : null;

  const body = (
    <>
      <DeskNotice tone={notice.tone} title={notice.title} then={notice.then} testId="intervention-next-step">
        {notice.body}
      </DeskNotice>
      {stripeWorking ? <p role="status" className="text-sm text-info-foreground">{t('interventions.pay.processing')}</p> : null}
      {answer.isError ? <p role="alert" className="text-sm text-danger-foreground">{getProblemMessage(answer.error, t) ?? t('serviceRequest.actionFailed')}</p> : null}

      {stay && !hasMoneyStory ? (
        <p className="text-sm" data-testid="intervention-stay-line">
          <Clock aria-hidden="true" className="me-1 inline size-4 align-text-bottom" />
          <b className="font-semibold">{t(stay.arrivalTime ? `${key}.arrivalAt` : `${key}.arrival`, { day: isDeskToday(`${stay.checkIn}T12:00:00Z`) ? t('desk.today') : deskDay(`${stay.checkIn}T12:00:00Z`, language), time: stay.arrivalTime })}</b> {stay.guestName}.{' '}
          <Link to={`/app/short-rent/bookings/${stay.bookingId}`} className="text-primary-text underline" data-testid="intervention-stay-link">
            {t('interventions.action.openStay')}
          </Link>
        </p>
      ) : null}

      {parts && payment ? (
        <MoneySplit title={t('moneySplit.title', { amount: money(payment.amountCents) })} totalLabel={t(payment.status === 'Authorized' ? 'moneySplit.totalOnly' : 'moneySplit.total')} parts={parts} money={money} />
      ) : null}

      {quoteLines.length > 0 && !hasMoneyStory ? (
        <DeskSection title={t(request.quote ? `${key}.quoteTitle` : 'longRentRequests.detail.price')} testId="desk-quote">
          <DeskLines lines={quoteLines} />
          {request.quote?.note ? <p className="text-[13px] text-muted-foreground">{t(`${key}.supplierNote`, { note: request.quote.note })}</p> : null}
        </DeskSection>
      ) : null}
      {toAuthorize ? (
        <DeskSection title={t('serviceAuthorization.money.title')} testId="desk-authorization-steps">
          <ol className="list-decimal space-y-1 ps-5 text-sm">
            {MONEY_STEPS.map((step) => (
              <li key={step}>
                <Trans i18nKey={`serviceAuthorization.money.steps.${step}`} values={{ window: terms.guarantee }} components={{ strong: <b className="font-semibold" /> }} />
              </li>
            ))}
          </ol>
          <p className="text-[13px] text-muted-foreground">{t('serviceAuthorization.ownSupplier')}</p>
        </DeskSection>
      ) : null}

      <RequestPhotosSection photos={request.photos} side="host" description={title} action={canRequest && request.canAddPhotos && isFeatureEnabled(flags, 'serviceRequestPhotos') ? <AddRequestPhotos requestId={request.id} sent={request.photos?.filter((photo) => photo.uploadedBy === 'Host').length ?? 0} /> : null} />

      {problemOpen ? complaint : null}

      {state === 'toCheck' ? proofSection : null}

      {history && payment && !problemOpen ? <StripeHistory history={history} payment={payment} requestId={request.id} context="short-rent" money={money} /> : null}

      {problemOpen ? null : complaint}
      {state === 'toCheck' || problemOpen ? null : proofSection}

      <DeskSection title={t('interventions.card.whenWhere')}>
        <p className="text-sm wrap-break-word" data-testid="intervention-place">{place}</p>
      </DeskSection>
      {request.notes?.trim() ? (
        <DeskSection title={t('interventions.card.work')}>
          <p className="whitespace-pre-wrap text-sm wrap-break-word">{request.notes.trim()}</p>
        </DeskSection>
      ) : null}

      {request.group ? (
        <DeskSection title={t('interventions.group.title')} testId="intervention-drawer-group">
          <InterventionGroup group={request.group} flat />
        </DeskSection>
      ) : null}

      <DeskSection title={t('interventions.detail.supplierTitle')} action={<ChangeSupplierButton request={request} canEdit={canRequest && !over} />} testId="intervention-supplier">
        <p className="text-sm wrap-break-word">
          <b className="font-semibold">{request.supplierName?.trim() || t('longRentRequests.detail.supplierFallback')}</b>
          {contact?.hostOrigin ? ` · ${t(`${key}.trusted`)}` : ''}
          {contact?.email ? <> · <a href={`mailto:${contact.email}`} className="hover:underline">{contact.email}</a></> : null}
        </p>
        {phone || whatsApp || supplierPortal ? (
          <div className="flex flex-wrap gap-2 pt-1">
            {phone ? (
              <Button asChild variant="outline" size="sm" className="bg-card text-[13px]">
                <a href={phoneHref(phone)} data-testid="intervention-supplier-phone"><Phone aria-hidden="true" className="size-4" />{t('interventions.action.call')}</a>
              </Button>
            ) : null}
            {whatsApp ? (
              <Button asChild variant="outline" size="sm" className="bg-card text-[13px]">
                <a href={whatsApp} target="_blank" rel="noopener noreferrer" data-testid="intervention-supplier-whatsapp"><MessageSquare aria-hidden="true" className="size-4" />{t('whatsAppLink.open')}</a>
              </Button>
            ) : null}
            {supplierPortal ? (
              <Button asChild variant="outline" size="sm" className="bg-card text-[13px]">
                <Link to={supplierPortal} data-testid="intervention-supplier-portal"><UserCog aria-hidden="true" className="size-4" />{t('supplier.trusted.openPortal')}</Link>
              </Button>
            ) : null}
          </div>
        ) : null}
        {request.serviceInvoiceNumber && !history?.invoice ? <p className="text-[13px] text-muted-foreground">{t('supplier.requests.payment.saleInvoice')} · {request.serviceInvoiceNumber}</p> : null}
      </DeskSection>

      <InterventionPayerSection request={request} canEdit={canRequest && !over} />

      {events.length > 0 ? (
        <DeskSection title={t('longRentRequests.detail.historyTitle')} testId="intervention-history">
          <ol className="space-y-1.5 text-sm">
            {events.map((event) => (
              <li key={event.id} className="flex items-baseline justify-between gap-4">
                <span className="min-w-0 wrap-break-word">
                  {event.title}
                  {event.note ? <span className="text-muted-foreground"> · {event.note}</span> : null}
                </span>
                <span className="shrink-0 text-muted-foreground">{at(String(event.at)).replace(` ${t('desk.at')} `, ' ')}</span>
              </li>
            ))}
          </ol>
        </DeskSection>
      ) : null}

      {onPage && !cancelInBody ? null : (
        <div className="flex flex-wrap gap-2">
          {onPage ? null : (
            <Button asChild variant="ghost" size="sm" className="text-[13px]">
              <Link to={interventionPath(request.id)} data-testid="intervention-drawer-page"><ExternalLink aria-hidden="true" className="size-4" />{t('interventions.action.openPage')}</Link>
            </Button>
          )}
          {cancelInBody ? (
            <Button type="button" variant="danger-outline" size="sm" className="bg-card text-[13px]" onClick={() => actions.steps.cancel(request)} data-testid="intervention-drawer-cancel">
              {t('interventions.action.cancel')}
            </Button>
          ) : null}
        </div>
      )}
    </>
  );

  return { body, footer, dialogs: <>{actions.dialogs}{guarantee.dialogs}</> };
}
