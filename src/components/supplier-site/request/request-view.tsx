import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Ban, CalendarClock, CalendarPlus, Check, CircleAlert, CircleCheck, CircleX, Clock, CreditCard, FileText, Hourglass, MessagesSquare, PartyPopper, RotateCcw, Wrench } from 'lucide-react';
import { payableOf, publicBookingApi, type PublicBookingAccess, type PublicBookingView } from '@/api/public-supplier-booking.api';
import { useSiteMoney } from '@/components/supplier-site/site-context';
import { buildBookingPath, buildInquiryPath } from '@/lib/supplier-site/booking-params';
import { buildIcs } from '@/lib/supplier-site/calendar-ics';
import { formatDeadline, formatSlotLabel, formatSlotRange } from '@/lib/supplier-site/format';
import type { RequestFailure } from '@/lib/supplier-site/request-errors';
import { isFeatureEnabled } from '@/config/feature-flags';
import { uploadFailureText, type PhotoFailure } from '@/features/service-requests/guarantee/dispute-photo-upload';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { icsEventOf, negotiationOf, phaseOf, REQUEST_STAGES, stageIndexOf, toneOf, type RequestPhase } from '@/lib/supplier-site/request-view';
import { CodeLine } from '../booking/code-line';
import { Alternatives } from '../inquiry/alternatives';
import { CONVERSATION_ID, InquiryConversation } from '../inquiry/inquiry-conversation';
import { InquiryOffer } from '../inquiry/inquiry-offer';
import { OfferPayment } from '../inquiry/offer-payment';
import type { InquirySiteInfo, QuietCall } from '../inquiry/types';
import { ConfirmOkPanel, PaymentBlock, ReportProblemPanel, type PublicProblemReport } from './payment-block';
import { BookingReadProvider, type BookingRead } from './public-dispute';
import { CancelPanel, ReschedulePanel } from './request-panels';
import { useMinuteClock } from './use-minute-clock';

interface RequestViewProps {
  view: PublicBookingView;
  failure: RequestFailure | null;
  pending: boolean;
  act: (call: (access: PublicBookingAccess) => Promise<PublicBookingView>) => Promise<boolean>;
  quiet: QuietCall;
  send?: (call: (access: PublicBookingAccess) => Promise<PublicBookingView>) => Promise<void>;
  read?: BookingRead;
  site?: InquirySiteInfo;
}

const PHASE_ICON: Record<RequestPhase, ReactNode> = {
  waiting: <Hourglass />,
  proposal: <CalendarClock />,
  quote: <FileText />,
  taken: <CircleCheck />,
  inProgress: <Wrench />,
  done: <CircleCheck />,
  paid: <PartyPopper />,
  refused: <CircleX />,
  cancelled: <Ban />,
  conversation: <MessagesSquare />,
  offer: <FileText />,
  cardPending: <CreditCard />,
  offerLapsed: <Hourglass />,
};

function useHeroText(view: PublicBookingView, phase: RequestPhase) {
  const { t, i18n } = useTranslation();
  const siteMoney = useSiteMoney();
  const name = view.supplier.name;
  const when = (instant: string | null | undefined) => (instant ? formatSlotLabel(instant, t, i18n.language) : '');
  const money = (cents: number) => siteMoney(cents);

  switch (phase) {
    case 'waiting': {
      if (view.proposal || view.quote) return { title: t('supplierSite.request.phases.lapsed.title'), lead: t('supplierSite.request.phases.lapsed.lead') };
      return {
        title: t('supplierSite.request.phases.waiting.title'),
        lead: view.respondBy ? t('supplierSite.request.phases.waiting.lead', { name, when: when(view.respondBy) }) : t('supplierSite.request.phases.waiting.leadNoDeadline', { name }),
      };
    }
    case 'proposal': {
      const proposal = view.proposal;
      const proposed = when(proposal?.startUtc);
      return {
        title: t('supplierSite.request.phases.proposal.title', { name }),
        lead: proposal?.answerBy
          ? t('supplierSite.request.phases.proposal.lead', { when: proposed, answerBy: when(proposal.answerBy) })
          : t('supplierSite.request.phases.proposal.leadNoDeadline', { when: proposed }),
      };
    }
    case 'quote': {
      const quote = view.quote;
      const total = money(quote?.totalCents ?? 0);
      return {
        title: t('supplierSite.request.phases.quote.title'),
        lead: quote?.answerBy
          ? t('supplierSite.request.phases.quote.lead', { name, total, answerBy: when(quote.answerBy) })
          : t('supplierSite.request.phases.quote.leadNoDeadline', { name, total }),
      };
    }
    case 'taken':
      return { title: t('supplierSite.request.phases.taken.title'), lead: t('supplierSite.request.phases.taken.lead', { name, when: when(view.startUtc) }) };
    case 'inProgress':
      return { title: t('supplierSite.request.phases.inProgress.title'), lead: t('supplierSite.request.phases.inProgress.lead', { name }) };
    case 'done':
      return {
        title: t('supplierSite.request.phases.done.title'),
        lead: view.actions.canConfirmOk || view.actions.canReportProblem ? t('supplierSite.request.phases.done.leadHeld', { name }) : t('supplierSite.request.phases.done.lead', { name }),
      };
    case 'paid':
      return { title: t('supplierSite.request.phases.paid.title'), lead: t('supplierSite.request.phases.paid.lead') };
    case 'refused':
      if (view.kind === 'Custom') {
        return {
          title: t('supplierSite.inquiry.phases.refused.title', { name }),
          lead: view.rejectionReason ? t('supplierSite.request.phases.refused.leadReason', { reason: view.rejectionReason }) : t('supplierSite.inquiry.phases.refused.lead'),
        };
      }
      return {
        title: t('supplierSite.request.phases.refused.title', { name }),
        lead: view.rejectionReason ? t('supplierSite.request.phases.refused.leadReason', { reason: view.rejectionReason }) : t('supplierSite.request.phases.refused.lead'),
      };
    case 'cancelled': {
      const by = view.cancellation?.by ?? 'system';
      if (view.kind === 'Custom') {
        if (by === 'customer') return { title: t('supplierSite.inquiry.phases.closedByCustomer.title'), lead: t('supplierSite.inquiry.phases.closedByCustomer.lead') };
        if (by === 'supplier') {
          const reason = view.cancellation?.reason;
          return {
            title: t('supplierSite.inquiry.phases.closedBySupplier.title', { name }),
            lead: reason ? t('supplierSite.request.phases.cancelledBySupplier.leadReason', { reason }) : t('supplierSite.inquiry.phases.closedBySupplier.lead'),
          };
        }
        if (negotiationOf(view) === 'Expired') return { title: t('supplierSite.inquiry.phases.expired.title'), lead: t('supplierSite.inquiry.phases.expired.lead') };
        if (view.alternatives !== undefined) return { title: t('supplierSite.inquiry.phases.silent.title', { name }), lead: t('supplierSite.inquiry.phases.silent.lead') };
        return { title: t('supplierSite.inquiry.phases.closedBySystem.title'), lead: t('supplierSite.inquiry.phases.closedBySystem.lead') };
      }
      if (by === 'customer') return { title: t('supplierSite.request.phases.cancelledByCustomer.title'), lead: t('supplierSite.request.phases.cancelledByCustomer.lead') };
      if (by === 'supplier') {
        const reason = view.cancellation?.reason;
        return {
          title: t('supplierSite.request.phases.cancelledBySupplier.title', { name }),
          lead: reason ? t('supplierSite.request.phases.cancelledBySupplier.leadReason', { reason }) : t('supplierSite.request.phases.cancelledBySupplier.lead'),
        };
      }
      return { title: t('supplierSite.request.phases.cancelledBySystem.title'), lead: t('supplierSite.request.phases.cancelledBySystem.lead') };
    }
    case 'conversation': {
      const negotiation = negotiationOf(view);
      if (negotiation === 'AwaitingSupplier') {
        return {
          title: t('supplierSite.inquiry.phases.waiting.title', { name }),
          lead: view.respondBy ? t('supplierSite.inquiry.phases.waiting.lead', { name, when: when(view.respondBy) }) : t('supplierSite.inquiry.phases.waiting.leadNoDeadline', { name }),
        };
      }
      if (negotiation === 'OfferDeclined') return { title: t('supplierSite.inquiry.phases.declined.title'), lead: t('supplierSite.inquiry.phases.declined.lead', { name }) };
      return { title: t('supplierSite.inquiry.phases.talking.title', { name }), lead: t('supplierSite.inquiry.phases.talking.lead') };
    }
    case 'offer': {
      const offer = view.offer;
      const slot = offer ? formatSlotRange(offer.startUtc, offer.endUtc, t, i18n.language) : '';
      const total = money(offer ? payableOf(offer) : 0);
      return {
        title: t('supplierSite.inquiry.phases.offer.title', { name }),
        lead: offer?.paymentRequired ? t('supplierSite.inquiry.phases.offer.leadPay', { total, when: slot }) : t('supplierSite.inquiry.phases.offer.lead', { total, when: slot }),
      };
    }
    case 'cardPending':
      return { title: t('supplierSite.inquiry.phases.card.title'), lead: t('supplierSite.inquiry.phases.card.lead', { name, total: money(view.offer ? payableOf(view.offer) : 0) }) };
    case 'offerLapsed':
      return { title: t('supplierSite.inquiry.phases.lapsed.title'), lead: t('supplierSite.inquiry.phases.lapsed.lead') };
  }
}

/**
 * The time left to answer, counting down by itself (every figure is the server's deadline: `respondBy` of the supplier, `answerBy` of
 * the customer). It says whose time it is, and when it is over it says so instead of going negative.
 */
function Countdown({ until, who, supplierName }: { until: string | null | undefined; who: 'supplier' | 'customer'; supplierName: string }) {
  const { t } = useTranslation();
  const minute = useMinuteClock();
  if (!until) return null;
  const end = new Date(until).getTime();
  if (Number.isNaN(end)) return null;
  const minutes = Math.ceil((end - minute * 60_000) / 60_000);
  return (
    <p className="vf-countdown" data-testid="supplier-request-countdown">
      <Clock aria-hidden="true" />
      <span>
        {minutes <= 0
          ? t('supplierSite.request.countdown.over')
          : who === 'supplier'
            ? t('supplierSite.request.countdown.supplier', { name: supplierName, time: formatDeadline(minutes, t) })
            : t('supplierSite.request.countdown.customer', { time: formatDeadline(minutes, t) })}
      </span>
    </p>
  );
}

function Ticket({ view }: { view: PublicBookingView }) {
  const { t, i18n } = useTranslation();
  const siteMoney = useSiteMoney();
  const { price, place } = view;
  const noTime = view.kind === 'Custom' && view.status === 'Richiesto';
  const offer = noTime ? (view.offer ?? null) : null;
  const where = [place.address, place.floor, place.city].filter(Boolean).join(', ');
  let priceText: string;
  if (offer) priceText = `${t('supplierSite.inquiry.offer.label')} ${siteMoney(offer.totalCents)}`;
  else if (price.amountCents === null || price.amountCents === undefined || noTime) priceText = t('supplierSite.request.ticket.priceNone');
  else priceText = `${t(`supplierSite.request.ticket.price.${price.basis ?? 'estimate'}`)} ${siteMoney(price.amountCents)}`;
  return (
    <aside className="vf-ticket" aria-label={t('supplierSite.booking.confirm.ticket')}>
      <CodeLine code={view.publicCode} />
      <p className="vf-ticket__t">{view.service.name}</p>
      <ul className="vf-ticket__l">
        {noTime && !offer ? null : (
          <li>
            <span>{t('supplierSite.request.ticket.when')}</span>
            <strong>{offer ? formatSlotRange(offer.startUtc, offer.endUtc, t, i18n.language) : formatSlotLabel(view.startUtc, t, i18n.language)}</strong>
          </li>
        )}
        <li>
          <span>{t('supplierSite.request.ticket.where')}</span>
          <strong>{where}</strong>
        </li>
        <li>
          <span>{t('supplierSite.request.ticket.price.label')}</span>
          <strong>{priceText}</strong>
        </li>
      </ul>
    </aside>
  );
}

function Pipeline({ view, onRefresh, pending }: { view: PublicBookingView; onRefresh: () => void; pending: boolean }) {
  const { t } = useTranslation();
  const index = stageIndexOf(view.status);
  return (
    <section className="vz-section vz-section--tight vf-track" aria-labelledby="vf-track-title">
      <div className="vz-container">
        <div className="vf-track__head">
          <h2 id="vf-track-title" className="vf-h2">
            {t('supplierSite.request.pipeline.title')}
          </h2>
          <button type="button" className="vz-linkbtn" onClick={onRefresh} disabled={pending}>
            <RotateCcw aria-hidden="true" />
            {t('supplierSite.request.pipeline.refresh')}
          </button>
        </div>
        {index < 0 ? (
          <p className="vf-p">{t('supplierSite.request.pipeline.outside')}</p>
        ) : (
          <ol className="vf-steps">
            {REQUEST_STAGES.map((stage, position) => (
              <li key={stage} className={position < index ? 'is-done' : position === index ? 'is-cur' : undefined} aria-current={position === index ? 'step' : undefined}>
                <span className="vf-steps__n" aria-hidden="true">
                  {position < index ? <Check /> : position + 1}
                </span>
                <span className="vf-steps__t">
                  <strong>{t(`supplierSite.request.pipeline.steps.${stage}.label`)}</strong>
                  <small>{t(`supplierSite.request.pipeline.steps.${stage}.text`)}</small>
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}

function Offer({ view, phase }: { view: PublicBookingView; phase: RequestPhase }) {
  const { t, i18n } = useTranslation();
  const siteMoney = useSiteMoney();
  if (phase === 'proposal' && view.proposal?.message) {
    return (
      <blockquote className="vf-offer">
        <p>{view.proposal.message}</p>
      </blockquote>
    );
  }
  if (phase === 'quote' && view.quote) {
    const { quote } = view;
    return (
      <div className="vf-offer" data-testid="supplier-request-quote">
        <ul>
          {quote.lines.map((line, index) => (
            <li key={`${index}-${line.label}`}>
              <span>{line.label}</span>
              <span>{siteMoney(line.amountCents)}</span>
            </li>
          ))}
        </ul>
        <p className="vf-offer__total">
          <span>{t('supplierSite.request.quote.total')}</span>
          <strong>{siteMoney(quote.totalCents)}</strong>
        </p>
        {quote.startUtc ? <p className="vf-offer__note">{t('supplierSite.request.quote.otherTime', { when: formatSlotLabel(quote.startUtc, t, i18n.language) })}</p> : null}
        {quote.note ? <p className="vf-offer__note">{quote.note}</p> : null}
      </div>
    );
  }
  return null;
}

export function RequestView({ view, failure, pending, act, quiet, send, read, site }: RequestViewProps) {
  const { t, i18n } = useTranslation();
  const siteMoney = useSiteMoney();
  const { flags } = useFeatureFlags();
  const withEvidence = isFeatureEnabled(flags, 'serviceDisputeEvidence') && send !== undefined;
  const withAi = isFeatureEnabled(flags, 'serviceDisputeAiTriage');
  const [reporting, setReporting] = useState(false);
  const [reportFailures, setReportFailures] = useState<PhotoFailure[] | null>(null);
  const [panel, setPanel] = useState<'cancel' | 'reschedule' | 'confirmOk' | 'report' | null>(null);
  const [answering, setAnswering] = useState(false);
  const [tried, setTried] = useState<{ offerSentAt: string; failure: RequestFailure } | null>(null);
  const phase = phaseOf(view);
  const tone = toneOf(phase);
  const hero = useHeroText(view, phase);
  const { actions } = view;
  const supplierSlug = view.supplier.slug;
  const serviceSlug = view.service.slug ?? null;
  const custom = view.kind === 'Custom';
  const rebook = custom
    ? buildInquiryPath(supplierSlug, serviceSlug ? { service: serviceSlug } : {})
    : serviceSlug
      ? buildBookingPath(supplierSlug, { service: serviceSlug })
      : buildBookingPath(supplierSlug);
  const offer = view.offer ?? null;
  const slotGone = tried?.failure.kind === 'slotTaken' && offer !== null && tried.offerSentAt === offer.sentAt;
  const busy = pending || answering || reporting;

  const doAct = async (call: (access: PublicBookingAccess) => Promise<PublicBookingView>) => {
    setTried(null);
    const done = await act(call);
    if (done) {
      setPanel(null);
      document.getElementById('vf-title')?.focus();
    }
  };

  const answerOffer = async (answer: 'accept' | 'decline') => {
    if (!offer) return;
    setAnswering(true);
    setTried(null);
    const outcome = await quiet((access) => (answer === 'accept' ? publicBookingApi.acceptOffer(access, offer.sentAt) : publicBookingApi.declineOffer(access, offer.sentAt)));
    setAnswering(false);
    if (outcome.ok) document.getElementById('vf-title')?.focus();
    else setTried({ offerSentAt: offer.sentAt, failure: outcome.failure });
  };

  // The photos can only follow the report: they belong to the dispute it opens. Each goes on its own, so one that fails does not stop the others.
  const sendReport = async ({ photos, reason, text, ask }: PublicProblemReport) => {
    setTried(null);
    setReporting(true);
    const done = await act((access) => publicBookingApi.reportProblem(access, reason, text, ask));
    if (!done) {
      setReporting(false);
      return;
    }
    const failed: PhotoFailure[] = [];
    for (const [index, file] of photos.entries()) {
      try {
        await send?.((access) => publicBookingApi.addProblemPhoto(access, file));
      } catch (error) {
        failed.push({ key: `report-photo-${index}`, message: uploadFailureText(file, error, t) });
      }
    }
    setReporting(false);
    if (failed.length > 0) {
      setReportFailures(failed);
      return;
    }
    setPanel(null);
    document.getElementById('vf-title')?.focus();
  };

  const closePanel = () => {
    setReportFailures(null);
    setPanel(null);
  };

  const addDisputePhoto = async (file: File) => {
    if (!send) throw new Error('No booking is open.');
    await send((access) => publicBookingApi.addProblemPhoto(access, file));
  };

  const writeToSupplier = () => {
    const box = document.querySelector<HTMLElement>(`#${CONVERSATION_ID} textarea`);
    box?.scrollIntoView({ block: 'center' });
    box?.focus();
  };

  const downloadCalendar = () => {
    const event = icsEventOf(view, {
      summary: t('supplierSite.request.calendar.summary', { service: view.service.name, name: view.supplier.name }),
      description: t('supplierSite.request.calendar.description', { code: view.publicCode }),
    });
    const text = buildIcs(event, new Date());
    if (!text) return;
    const url = URL.createObjectURL(new Blob([text], { type: 'text/calendar;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `richiesta-${view.publicCode}.ics`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  let primary: ReactNode = null;
  if (phase === 'proposal' && actions.canRespondToProposal) {
    primary = (
      <>
        <button type="button" className="vz-btn vz-btn--primary vz-btn--lg" disabled={pending} onClick={() => void doAct((access) => publicBookingApi.acceptProposal(access))}>
          {t('supplierSite.request.proposal.accept')}
        </button>
        <button type="button" className="vz-linkbtn" disabled={pending} onClick={() => void doAct((access) => publicBookingApi.rejectProposal(access))}>
          {t('supplierSite.request.proposal.reject')}
        </button>
      </>
    );
  } else if (phase === 'quote' && view.quote && actions.canRespondToQuote) {
    const sentAt = view.quote.sentAt;
    primary = (
      <>
        <button type="button" className="vz-btn vz-btn--primary vz-btn--lg" disabled={pending} onClick={() => void doAct((access) => publicBookingApi.acceptQuote(access, sentAt))}>
          {t('supplierSite.request.quote.accept')}
        </button>
        <button type="button" className="vz-linkbtn" disabled={pending} onClick={() => void doAct((access) => publicBookingApi.rejectQuote(access, sentAt))}>
          {t('supplierSite.request.quote.reject')}
        </button>
      </>
    );
  } else if (phase === 'offer' && offer && actions.canRespondToOffer) {
    primary = (
      <>
        {slotGone ? (
          <button type="button" className="vz-btn vz-btn--primary vz-btn--lg" onClick={writeToSupplier}>
            {t('supplierSite.inquiry.offer.write', { name: view.supplier.name })}
          </button>
        ) : (
          <button type="button" className="vz-btn vz-btn--primary vz-btn--lg" disabled={busy} onClick={() => void answerOffer('accept')} data-testid="supplier-inquiry-offer-accept">
            {busy
              ? t('supplierSite.request.working')
              : offer.paymentRequired
                ? t('supplierSite.inquiry.offer.acceptPay', { total: siteMoney(payableOf(offer)) })
                : t('supplierSite.inquiry.offer.accept')}
          </button>
        )}
        <button type="button" className="vz-linkbtn" disabled={busy} onClick={() => void answerOffer('decline')} data-testid="supplier-inquiry-offer-decline">
          {t('supplierSite.inquiry.offer.decline')}
        </button>
      </>
    );
  } else if (phase === 'cardPending' && offer) {
    primary = (
      <button type="button" className="vz-linkbtn" disabled={busy} onClick={() => void answerOffer('decline')} data-testid="supplier-inquiry-offer-decline">
        {t('supplierSite.inquiry.offer.decline')}
      </button>
    );
  } else if (phase === 'taken') {
    primary = (
      <button type="button" className="vz-btn vz-btn--primary vz-btn--lg" onClick={downloadCalendar}>
        <CalendarPlus aria-hidden="true" />
        <span>{t('supplierSite.request.calendar.add')}</span>
      </button>
    );
  } else if (phase === 'refused' || phase === 'cancelled') {
    primary = (
      <Link className="vz-btn vz-btn--primary vz-btn--lg" to={rebook}>
        {custom ? t('supplierSite.inquiry.again') : t('supplierSite.request.again')}
      </Link>
    );
  }
  const payButtons =
    actions.canConfirmOk || actions.canReportProblem ? (
      <>
        {actions.canConfirmOk ? (
          <button type="button" className={primary ? 'vz-btn vz-btn--secondary' : 'vz-btn vz-btn--primary vz-btn--lg'} disabled={pending} onClick={() => setPanel('confirmOk')}>
            {t('supplierSite.request.confirmOk.open')}
          </button>
        ) : null}
        {actions.canReportProblem ? (
          <button type="button" className={actions.canConfirmOk || primary ? 'vz-linkbtn' : 'vz-btn vz-btn--secondary vz-btn--lg'} disabled={pending} onClick={() => setPanel('report')}>
            {t('supplierSite.request.report.open')}
          </button>
        ) : null}
      </>
    ) : null;
  const canManage = actions.canCancel || (actions.canReschedule && serviceSlug !== null);

  const shownFailure = tried?.failure ?? failure;
  let failureText: string | null = null;
  if (shownFailure) {
    if (shownFailure.kind === 'rateLimited') {
      failureText = shownFailure.retryAfterSeconds
        ? t('supplierSite.request.errors.rateLimitedWait', { minutes: Math.max(1, Math.ceil(shownFailure.retryAfterSeconds / 60)) })
        : t('supplierSite.request.errors.rateLimited');
    } else if (shownFailure.kind === 'refused') failureText = t(`supplierSite.request.errors.${shownFailure.reason}`);
    else if (shownFailure.kind === 'slotTaken') failureText = t(custom ? 'supplierSite.request.errors.slotGone' : 'supplierSite.request.errors.slotTaken');
    else if (shownFailure.kind === 'changed') failureText = t('supplierSite.request.errors.changed');
    else failureText = t('supplierSite.request.errors.other');
  }

  const failureNote = failureText ? (
    <p className="vb-note vb-note--warn" role="alert">
      <CircleAlert aria-hidden="true" />
      <span>{failureText}</span>
    </p>
  ) : null;

  return (
    <BookingReadProvider value={read ?? null}>
    <div data-testid="supplier-request-view" data-phase={phase}>
      <section className={`vf-hero vf-hero--${tone}`} aria-labelledby="vf-title">
        <div className="vz-container vf-hero__in">
          <div className="vf-hero__main">
            <span className="vf-tick" aria-hidden="true">
              {PHASE_ICON[phase]}
            </span>
            <h1 id="vf-title" tabIndex={-1}>
              {hero.title}
            </h1>
            <p className="vf-hero__lead">{hero.lead}</p>
            {phase === 'waiting' && !view.proposal && !view.quote ? <Countdown until={view.respondBy} who="supplier" supplierName={view.supplier.name} /> : null}
            {phase === 'proposal' ? <Countdown until={view.proposal?.answerBy} who="customer" supplierName={view.supplier.name} /> : null}
            {phase === 'quote' ? <Countdown until={view.quote?.answerBy} who="customer" supplierName={view.supplier.name} /> : null}
            {phase === 'conversation' && negotiationOf(view) === 'AwaitingSupplier' && view.respondBy ? (
              <>
                <Countdown until={view.respondBy} who="supplier" supplierName={view.supplier.name} />
                <p className="vi-note">{t('supplierSite.inquiry.phases.waiting.ifSilent')}</p>
              </>
            ) : null}
            {phase === 'offer' || phase === 'cardPending' ? <Countdown until={offer?.validUntil} who="customer" supplierName={view.supplier.name} /> : null}
            <Offer view={view} phase={phase} />
            {offer && (phase === 'offer' || phase === 'cardPending' || phase === 'offerLapsed') ? <InquiryOffer offer={offer} stale={phase === 'offerLapsed'} /> : null}
            {panel === null ? failureNote : null}
            {primary || payButtons || view.thread?.canWrite ? (
              <div className="vf-hero__a">
                {primary}
                {payButtons}
                {view.thread?.canWrite && !(phase === 'offer' && slotGone && actions.canRespondToOffer) && (
                  <button type="button" className="vz-linkbtn" onClick={writeToSupplier}>
                    {t('supplierSite.inquiry.offer.write', { name: view.supplier.name })}
                  </button>
                )}
              </div>
            ) : null}
          </div>
          <Ticket view={view} />
        </div>
      </section>

      {phase === 'cardPending' && offer && site ? (
        <OfferPayment
          view={view}
          offer={offer}
          buttonColor={site.buttonColor}
          quiet={quiet}
          busy={busy}
          onContinue={() => void answerOffer('accept')}
          onFailure={(found) => setTried({ offerSentAt: offer.sentAt, failure: found })}
        />
      ) : null}
      {phase === 'cancelled' && view.alternatives !== undefined ? <Alternatives alternatives={view.alternatives} /> : null}
      {view.thread ? <InquiryConversation view={view} quiet={quiet} typicalResponseMinutes={site?.typicalResponseMinutes ?? null} /> : null}

      <PaymentBlock
        view={view}
        pending={busy}
        withAi={withAi}
        onWithdraw={() => void doAct((access) => publicBookingApi.withdrawProblem(access))}
        onAddPhoto={addDisputePhoto}
        onRequestReview={() => void act((access) => publicBookingApi.requestHumanReview(access))}
        onAnswerRedo={(accept) => void act((access) => publicBookingApi.answerRedo(access, accept))}
      />
      {panel === 'confirmOk' || panel === 'report' ? (
        <section className="vz-section vz-section--tight vf-pay-panel">
          <div className="vz-container">
            {failureNote}
            {panel === 'confirmOk' ? (
              <ConfirmOkPanel supplierName={view.supplier.name} pending={pending} onBack={() => setPanel(null)} onConfirm={() => void doAct((access) => publicBookingApi.confirmOk(access))} />
            ) : (
              <ReportProblemPanel
                supplierName={view.supplier.name}
                deadline={view.payment?.releaseAtUtc ? formatSlotLabel(view.payment.releaseAtUtc, t, i18n.language) : ''}
                pending={busy}
                withEvidence={withEvidence}
                sentWithFailures={reportFailures}
                onBack={closePanel}
                onConfirm={(report) => void sendReport(report)}
              />
            )}
          </div>
        </section>
      ) : null}

      <Pipeline view={view} pending={pending} onRefresh={() => void doAct((access) => publicBookingApi.lookup(access))} />

      {canManage ? (
        <section className="vz-section vz-section--tight vf-manage" id="vf-modifica" aria-labelledby="vf-manage-title">
          <div className="vz-container">
            <h2 id="vf-manage-title" className="vf-h2">
              {t(custom ? 'supplierSite.inquiry.manage.title' : 'supplierSite.request.manage.title')}
            </h2>
            <p className="vf-p">{t(custom ? 'supplierSite.inquiry.manage.lead' : 'supplierSite.request.manage.lead')}</p>
            {panel === 'cancel' || panel === 'reschedule' ? failureNote : null}
            {panel === null ? (
              <div className="vf-manage__a">
                {actions.canReschedule && serviceSlug ? (
                  <button type="button" className="vz-btn vz-btn--secondary" onClick={() => setPanel('reschedule')}>
                    {t('supplierSite.request.manage.reschedule')}
                  </button>
                ) : null}
                {actions.canCancel ? (
                  <button type="button" className="vz-btn vz-btn--secondary" onClick={() => setPanel('cancel')}>
                    {t(custom ? 'supplierSite.inquiry.manage.cancel' : 'supplierSite.request.manage.cancel')}
                  </button>
                ) : null}
              </div>
            ) : null}
            {panel === 'cancel' ? (
              <CancelPanel
                supplierName={view.supplier.name}
                pending={pending}
                variant={custom ? 'inquiry' : 'booking'}
                onBack={() => setPanel(null)}
                onConfirm={(reason) => void doAct((access) => publicBookingApi.cancel(access, reason || undefined))}
              />
            ) : null}
            {panel === 'reschedule' && serviceSlug ? (
              <ReschedulePanel
                slug={supplierSlug}
                serviceSlug={serviceSlug}
                currentStartUtc={view.startUtc}
                pending={pending}
                onBack={() => setPanel(null)}
                onConfirm={(startUtc) => void doAct((access) => publicBookingApi.reschedule(access, startUtc))}
              />
            ) : null}
          </div>
        </section>
      ) : null}
    </div>
    </BookingReadProvider>
  );
}
