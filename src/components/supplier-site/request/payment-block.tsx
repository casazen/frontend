import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Banknote, CircleAlert, Lock, ShieldCheck, Undo2 } from 'lucide-react';
import { COMPLAINT_REASONS, type PublicBookingPayment, type PublicBookingView } from '@/api/public-supplier-booking.api';
import { useSiteMoney } from '@/components/supplier-site/site-context';
import { sortPickedPhotos, type PhotoFailure } from '@/features/service-requests/guarantee/dispute-photo-upload';
import { PhotoFailures, PhotoPickButton, PickedPhotos } from '@/features/service-requests/guarantee/dispute-photos';
import { useServicePaymentTerms } from '@/queries/use-service-payment-terms';
import { DISPUTE_PHOTO_MAX, isOpenServiceDispute, SERVICE_DISPUTE_ASKS, type ServiceDisputeAsk } from '@/types/service-dispute';
import { formatSlotLabel } from '@/lib/supplier-site/format';
import { BookingField } from '../booking/booking-field';
import { PublicDispute, PublicWorkProof } from './public-dispute';
import { usePanelFocus } from './use-panel-focus';

const STATUS_ICON: Record<PublicBookingPayment['status'], typeof Lock> = {
  awaiting_card: Lock,
  authorized: Lock,
  held: ShieldCheck,
  released: Banknote,
  refunded: Undo2,
  canceled: Undo2,
  review: CircleAlert,
};

interface PaymentBlockProps {
  view: PublicBookingView;
  onWithdraw: () => void;
  pending: boolean;
  withAi: boolean;
  onAddPhoto: (file: File) => Promise<unknown>;
  onRequestReview: () => void;
  onAnswerRedo: (accept: boolean) => void;
}

export function PaymentBlock({ view, onWithdraw, pending, withAi, onAddPhoto, onRequestReview, onAnswerRedo }: PaymentBlockProps) {
  const { t, i18n } = useTranslation();
  const siteMoney = useSiteMoney(view.payment?.currency);
  const terms = useServicePaymentTerms();
  const payment = view.payment;
  if (!payment) return null;
  const Icon = STATUS_ICON[payment.status];
  const name = view.supplier.name;
  const own = payment.status === 'awaiting_card' || (view.kind === 'Custom' && payment.status === 'authorized') ? 'supplierSite.inquiry.payment.status' : 'supplierSite.request.payment.status';
  const amount = siteMoney(payment.amountCents);
  const refunded = siteMoney(payment.refundedCents > 0 ? payment.refundedCents : payment.amountCents);
  const reportUntil = view.actions.canReportProblem && payment.releaseAtUtc ? formatSlotLabel(payment.releaseAtUtc, t, i18n.language) : '';
  return (
    <section className="vz-section vz-section--tight vf-pay" aria-labelledby="vf-pay-title" data-testid="supplier-request-payment" data-payment={payment.status}>
      <div className="vz-container">
        <h2 id="vf-pay-title" className="vf-h2">
          {t('supplierSite.request.payment.title')}
        </h2>
        <div className="vf-pay__box">
          <span className="vf-pay__icon" aria-hidden="true">
            <Icon />
          </span>
          <div>
            <strong>{t(`${own}.${payment.status}.title`)}</strong>
            <p>{t(`${own}.${payment.status}.text`, { amount, name, refunded })}</p>
            {payment.serviceInvoiceNumber ? <p>{t("supplier.requests.payment.saleInvoice")} · {payment.serviceInvoiceNumber}</p> : null}
            {payment.guaranteeCents ? (
              <p data-testid="supplier-request-guarantee">{t('serviceGuarantee.site.paid', { amount: siteMoney(payment.guaranteeCents) })}</p>
            ) : null}
            {reportUntil ? <p className="vf-pay__window">{t('supplierSite.request.payment.window', { when: reportUntil })}</p> : null}
            {reportUntil && payment.guaranteeCents ? <p data-testid="supplier-request-refund-rule">{t('serviceGuarantee.refundRule')}</p> : null}
          </div>
        </div>
        {payment.workProof ? <PublicWorkProof proof={payment.workProof} serviceName={view.service.name} /> : null}
        {payment.dispute ? (
          <PublicDispute
            dispute={payment.dispute}
            supplierName={name}
            serviceName={view.service.name}
            money={siteMoney}
            withAi={withAi}
            busy={pending}
            onAddPhoto={onAddPhoto}
            onRequestReview={onRequestReview}
            onAnswerRedo={onAnswerRedo}
          />
        ) : null}
        {payment.dispute && isOpenServiceDispute(payment.dispute.status) ? (
          <p className="vf-p" data-testid="supplier-request-dispute-close">{t('supplierSite.request.dispute.closeRule', { close: terms.close })}</p>
        ) : null}
        {view.actions.canWithdrawProblem ? (
          <button type="button" className="vz-btn vz-btn--secondary" onClick={onWithdraw} disabled={pending}>
            {t('supplierSite.request.dispute.withdraw')}
          </button>
        ) : null}
      </div>
    </section>
  );
}

interface ConfirmOkPanelProps {
  supplierName: string;
  pending: boolean;
  onConfirm: () => void;
  onBack: () => void;
}

/** "Tutto a posto": the supplier is paid at once and the time to report a problem ends. One explicit press, because it cannot be undone. */
export function ConfirmOkPanel({ supplierName, pending, onConfirm, onBack }: ConfirmOkPanelProps) {
  const { t } = useTranslation();
  const titleId = useId();
  const title = usePanelFocus();
  return (
    <section className="vf-panel" aria-labelledby={titleId} data-testid="supplier-request-confirm-ok-panel">
      <h3 id={titleId} tabIndex={-1} ref={title}>
        {t('supplierSite.request.confirmOk.title')}
      </h3>
      <p>{t('supplierSite.request.confirmOk.text', { name: supplierName })}</p>
      <div className="vf-panel__a">
        <button type="button" className="vz-btn vz-btn--primary" disabled={pending} onClick={onConfirm}>
          {pending ? t('supplierSite.request.working') : t('supplierSite.request.confirmOk.confirm')}
        </button>
        <button type="button" className="vz-btn vz-btn--secondary" disabled={pending} onClick={onBack}>
          {t('supplierSite.request.confirmOk.back')}
        </button>
      </div>
    </section>
  );
}

const TEXT_MAX = 1000;

export interface PublicProblemReport {
  reason: string;
  text: string;
  ask: ServiceDisputeAsk | null;
  photos: File[];
}

interface ReportProblemPanelProps {
  supplierName: string;
  deadline: string;
  pending: boolean;
  withEvidence: boolean;
  // Set once the report went but some photos did not: the panel then says only that.
  sentWithFailures: PhotoFailure[] | null;
  onConfirm: (report: PublicProblemReport) => void;
  onBack: () => void;
}

export function ReportProblemPanel({ supplierName, deadline, pending, withEvidence, sentWithFailures, onConfirm, onBack }: ReportProblemPanelProps) {
  const { t } = useTranslation();
  const titleId = useId();
  const title = usePanelFocus();
  const terms = useServicePaymentTerms();
  const [reason, setReason] = useState<string | null>(null);
  const [ask, setAsk] = useState<ServiceDisputeAsk | null>(null);
  const [photos, setPhotos] = useState<File[]>([]);
  const [rejected, setRejected] = useState<PhotoFailure[]>([]);
  const [text, setText] = useState('');
  const [tried, setTried] = useState(false);
  const trimmed = text.trim();
  const reasonProblem = tried && reason === null;
  const textProblem = tried && ((reason === 'other' && trimmed.length === 0) || trimmed.length > TEXT_MAX);

  const submit = () => {
    setTried(true);
    if (reason === null || (reason === 'other' && trimmed.length === 0) || trimmed.length > TEXT_MAX) return;
    onConfirm({ reason, text: trimmed, ask: withEvidence ? ask : null, photos: withEvidence ? photos : [] });
  };

  const addPhotos = (files: File[]) => {
    const sorted = sortPickedPhotos(files, DISPUTE_PHOTO_MAX - photos.length, t);
    setPhotos([...photos, ...sorted.accepted]);
    setRejected(sorted.failures);
  };

  if (sentWithFailures) {
    return (
      <section className="vf-panel" aria-labelledby={titleId} data-testid="supplier-request-report-panel" data-phase="sent">
        <h3 id={titleId} tabIndex={-1} ref={title}>
          {t('serviceGuarantee.report.sentTitle')}
        </h3>
        <p>{t('supplierSite.request.report.sentPhotosFailed')}</p>
        <PhotoFailures failures={sentWithFailures} testId="supplier-request-report-photo-failures" />
        <div className="vf-panel__a">
          <button type="button" className="vz-btn vz-btn--primary" onClick={onBack}>
            {t('serviceGuarantee.report.close')}
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="vf-panel" aria-labelledby={titleId} data-testid="supplier-request-report-panel">
      <h3 id={titleId} tabIndex={-1} ref={title}>
        {t('supplierSite.request.report.title')}
      </h3>
      <p>{t('supplierSite.request.report.text', { name: supplierName, reply: terms.supplierReply, close: terms.close })}</p>
      {deadline ? <p>{t('supplierSite.request.payment.window', { when: deadline })}</p> : null}
      <fieldset className="vf-reasons">
        <legend>{t('supplierSite.request.report.reasonLegend')}</legend>
        {COMPLAINT_REASONS.map((code) => (
          <label key={code} className="vb-check">
            <input type="radio" name="problem-reason" value={code} checked={reason === code} onChange={() => setReason(code)} />
            <span>{t(`supplierSite.request.dispute.reasons.${code}`)}</span>
          </label>
        ))}
        {reasonProblem ? (
          <p className="vb-error" role="alert">
            <CircleAlert aria-hidden="true" />
            <span>{t('supplierSite.request.report.reasonRequired')}</span>
          </p>
        ) : null}
      </fieldset>
      <BookingField
        label={t('supplierSite.request.report.textLabel')}
        optional={reason !== 'other'}
        hint={t(withEvidence ? 'supplierSite.request.report.textHintPhotos' : 'supplierSite.request.report.textHint', { name: supplierName })}
        error={textProblem ? (trimmed.length > TEXT_MAX ? t('supplierSite.request.report.textTooLong') : t('supplierSite.request.report.textRequired')) : undefined}
      >
        {(control) => <textarea {...control} className="vb-input vb-input--area" rows={4} maxLength={TEXT_MAX + 200} value={text} onChange={(event) => setText(event.target.value)} />}
      </BookingField>
      {withEvidence ? (
        <fieldset className="vf-reasons" data-testid="supplier-request-report-ask">
          <legend>{t('serviceGuarantee.report.askLegend')}</legend>
          {SERVICE_DISPUTE_ASKS.map((code) => (
            <label key={code} className="vb-check">
              <input type="radio" name="problem-ask" value={code} checked={ask === code} onChange={() => setAsk(code)} />
              <span>{t(`serviceDispute.asks.${code}`)}</span>
            </label>
          ))}
        </fieldset>
      ) : null}
      {withEvidence ? (
        <div className="vf-photos">
          <div className="vf-photos__pick">
            <PhotoPickButton label={t('serviceGuarantee.report.addPhoto')} disabled={pending || photos.length >= DISPUTE_PHOTO_MAX} onFiles={addPhotos} testId="supplier-request-report-photo" skin="site" />
            <span className="vf-dispute__hint">{t('serviceGuarantee.report.photoHint', { max: DISPUTE_PHOTO_MAX })}</span>
          </div>
          <PickedPhotos files={photos} onRemove={(index) => setPhotos(photos.filter((_, at) => at !== index))} testId="supplier-request-report-photos" skin="site" />
          <PhotoFailures failures={rejected} testId="supplier-request-report-photo-rejected" />
        </div>
      ) : null}
      <div className="vf-panel__a">
        <button type="button" className="vz-btn vz-btn--primary" disabled={pending} onClick={submit}>
          {pending ? t('supplierSite.request.working') : t('supplierSite.request.report.send')}
        </button>
        <button type="button" className="vz-btn vz-btn--secondary" disabled={pending} onClick={onBack}>
          {t('supplierSite.request.report.back')}
        </button>
      </div>
    </section>
  );
}
