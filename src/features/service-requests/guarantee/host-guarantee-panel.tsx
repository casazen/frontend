import { closedWithRefund } from '@/features/service-requests/refund-closure';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ShieldCheck } from 'lucide-react';
import type { HostServicePayment, ServiceRentalContext } from '@/api/service-guarantee.api';
import { PlainSection } from '@/components/shared/calm';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { isFeatureEnabled } from '@/config/feature-flags';
import { Fact, Facts } from '@/features/bookings/components/booking-facts';
import { formatMoney } from '@/features/supplier/services/lib/service-money';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useNow } from '@/hooks/use-now';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { useServicePaymentTerms, type ServicePaymentTermTexts } from '@/queries/use-service-payment-terms';
import {
  useAddHostServiceProblemPhoto,
  useAnswerHostServiceRedo,
  useConfirmHostServiceOk,
  useHostServicePayment,
  useHostServiceProblem,
  useReportHostServiceProblem,
  useRequestHostServiceProblemReview,
  useWithdrawHostServiceProblem,
} from '@/queries/use-service-guarantee';
import type { ServiceRequest } from '@/types/service-request';
import { uploadFailureText, type PhotoFailure } from './dispute-photo-upload';
import { MoneySplit } from '@/components/shared/money-split';
import { heldMoneyParts } from '@/lib/service-money-split';
import { StripeHistory } from './stripe-history';
import { HostProblemCard } from './host-problem-card';
import { ReportProblemDialog, type ProblemReport } from './report-problem-dialog';

interface HostGuaranteePanelProps {
  context: ServiceRentalContext;
  request: ServiceRequest;
  canAct: boolean;
}

const UNDER_WAY = new Set(['PresoInCarico', 'InCorso']);

// A job taken but never closed may have a no-show dispute that CasaZen opened once its end passed: the host has to see it to act on it.
function guaranteeMayExist(request: ServiceRequest, now: number): boolean {
  if (request.serviceInvoiceNumber || ['Authorized', 'Held', 'Disputed', 'TransferFailed', 'Released', 'Refunded', 'PartiallyRefunded'].includes(request.paymentStatus ?? '')) return true;
  if (request.status === 'Completato' || request.status === 'Pagato' || request.dispute || closedWithRefund(request)) return true;
  const end = request.scheduledEnd ? Date.parse(request.scheduledEnd) : Number.NaN;
  return UNDER_WAY.has(request.status) && !Number.isNaN(end) && end <= now;
}

export function HostGuaranteePanel({ context, request, canAct }: HostGuaranteePanelProps) {
  const { t, i18n } = useTranslation();
  const { flags } = useFeatureFlags();
  const now = useNow();
  const terms = useServicePaymentTerms();
  const withEvidence = isFeatureEnabled(flags, 'serviceDisputeEvidence');
  const withAi = isFeatureEnabled(flags, 'serviceDisputeAiTriage');
  const settled = guaranteeMayExist(request, now);
  const payment = useHostServicePayment(context, request.id, settled).data ?? null;
  const problem = useHostServiceProblem(context, request.id, settled && payment !== null).data ?? null;
  const confirm = useConfirmHostServiceOk(context, request.id);
  const report = useReportHostServiceProblem(context, request.id);
  const withdraw = useWithdrawHostServiceProblem(context, request.id);
  const review = useRequestHostServiceProblemReview(context, request.id);
  const redo = useAnswerHostServiceRedo(context, request.id);
  const addPhoto = useAddHostServiceProblemPhoto(context, request.id);
  const [dialog, setDialog] = useState<'confirm' | 'report' | null>(null);
  const [sending, setSending] = useState(false);
  const [photoFailures, setPhotoFailures] = useState<PhotoFailure[] | null>(null);

  const invoice = request.serviceInvoiceNumber && !payment?.stripeHistory?.invoice
    ? <p className="text-sm">{t('supplier.requests.payment.saleInvoice')} · {request.serviceInvoiceNumber}</p> : null;
  if (!payment || (!payment.guaranteed && !problem && !payment.canReportProblem && !payment.stripeHistory)) return invoice;

  const money = (cents: number) => formatMoney(cents, i18n.language, payment.currency ?? problem?.currency ?? request.price?.currency);
  const correction = payment.stripeHistory?.guaranteeCorrection;
  const recovered = correction?.status === 'paid' ? correction.amountCents : 0;
  const netRefund = payment.refundedCents - recovered;
  const servicePrice = payment.guaranteed ? payment.amountCents - payment.guaranteeCents : null;
  const parts = payment.heldByCasaZen ? heldMoneyParts({ ...payment, refundedCents: netRefund }, 'host', t) : null;
  const until = payment.releaseAt ? formatRomeDateTime(payment.releaseAt, i18n.language) : null;
  const mayAct = canAct && (payment.canConfirmOk || payment.canReportProblem);
  const busy = confirm.isPending || report.isPending || withdraw.isPending || review.isPending || redo.isPending || sending;

  // The photos can only follow the report: they belong to the dispute it opens. Each one goes on its own, so one that fails does not
  // stop the others, and the dialog stays open to say which did not go.
  const sendReport = async ({ photos, ...body }: ProblemReport) => {
    setSending(true);
    try {
      await report.mutateAsync(body);
    } catch {
      setSending(false);
      return;
    }
    const failed: PhotoFailure[] = [];
    for (const [index, file] of photos.entries()) {
      try {
        await addPhoto.mutateAsync(file);
      } catch (error) {
        failed.push({ key: `report-photo-${index}`, message: uploadFailureText(file, error, t) });
      }
    }
    setSending(false);
    if (failed.length > 0) setPhotoFailures(failed);
    else setDialog(null);
  };

  const closeReport = () => {
    setPhotoFailures(null);
    setDialog(null);
  };

  return (
    <PlainSection
      title={t(payment.guaranteed ? 'serviceGuarantee.title' : 'serviceGuarantee.history.payment')}
      className="rounded-2xl border border-border bg-card p-4 sm:p-5"
      data-testid="host-guarantee-panel"
      data-payment={payment.status}
    >
      <div className="space-y-4">
        <Facts>
          {servicePrice != null && <Fact label={t('serviceGuarantee.servicePrice')}>{money(servicePrice)}</Fact>}
          <Fact label={t('serviceGuarantee.total')}>{money(payment.amountCents)}</Fact>
          {payment.guaranteed ? <Fact label={t('serviceGuarantee.guarantee')}>{money(payment.guaranteeCents)}</Fact> : null}
          {payment.refundedCents > 0 ? <Fact label={t('serviceGuarantee.netRefund')}>{money(netRefund)}</Fact> : null}
        </Facts>
        {parts ? <MoneySplit title={t('moneySplit.title', { amount: money(payment.amountCents) })} totalLabel={t('moneySplit.total')} parts={parts} money={money} /> : null}
        {invoice}
        {payment.stripeHistory && (
          <StripeHistory history={payment.stripeHistory} payment={payment} requestId={request.id} context={context} money={money} />
        )}
        <PaymentText payment={payment} until={until} terms={terms} />
        {problem ? (
          <HostProblemCard
            problem={problem}
            netRefundCents={recovered > 0 && problem.refundCents === payment.refundedCents ? netRefund : undefined}
            request={request}
            money={money}
            canAct={canAct}
            withEvidence={withEvidence}
            withAi={withAi}
            busy={busy}
            reviewBusy={review.isPending}
            redoBusy={redo.isPending}
            onWithdraw={() => withdraw.mutate(undefined)}
            onRequestReview={() => review.mutate(undefined)}
            onAddPhoto={(file) => addPhoto.mutateAsync(file)}
            onAnswerRedo={(accept) => redo.mutate(accept)}
          />
        ) : null}
        {mayAct ? (
          <div className="flex flex-wrap gap-2">
            {payment.canConfirmOk ? (
              <Button onClick={() => setDialog('confirm')} disabled={busy} data-testid="host-guarantee-confirm-ok">
                <ShieldCheck aria-hidden="true" />
                {t('serviceGuarantee.confirmOk.open')}
              </Button>
            ) : null}
            {payment.canReportProblem ? (
              <Button variant="outline" onClick={() => setDialog('report')} disabled={busy} data-testid="host-guarantee-report">
                {t('serviceGuarantee.report.open')}
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>

      {dialog === 'confirm' ? (
        <ConfirmOkDialog
          busy={confirm.isPending}
          onCancel={() => setDialog(null)}
          onConfirm={() => confirm.mutate(undefined, { onSuccess: () => setDialog(null) })}
        />
      ) : null}
      {dialog === 'report' ? (
        <ReportProblemDialog
          request={request}
          deadline={until}
          terms={terms}
          withEvidence={withEvidence}
          busy={sending}
          sentWithFailures={photoFailures}
          onCancel={closeReport}
          onConfirm={(value) => void sendReport(value)}
        />
      ) : null}
    </PlainSection>
  );
}

function PaymentText({ payment, until, terms }: { payment: HostServicePayment; until: string | null; terms: ServicePaymentTermTexts }) {
  const { t } = useTranslation();
  const lines: string[] = [];
  if (payment.status === 'Requested' || payment.status === 'Processing') {
    if (payment.guaranteed) lines.push(t('serviceGuarantee.beforePayment', { window: terms.guarantee }));
  } else if (until && (payment.canConfirmOk || payment.canReportProblem)) {
    lines.push(t('serviceGuarantee.heldUntil', { when: until }));
    if (payment.guaranteed) lines.push(t('serviceGuarantee.refundRule'));
  } else if (payment.status === 'Released' || payment.status === 'Paid') {
    lines.push(t('serviceGuarantee.released'));
  }
  if (lines.length === 0) return null;
  return (
    <div className="space-y-1 text-sm text-muted-foreground" data-testid="host-guarantee-text">
      {lines.map((line) => (
        <p key={line}>{line}</p>
      ))}
    </div>
  );
}

function ConfirmOkDialog({ busy, onCancel, onConfirm }: { busy: boolean; onCancel: () => void; onConfirm: () => void }) {
  const { t } = useTranslation();
  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onCancel()}>
      <DialogContent data-testid="host-guarantee-confirm-dialog">
        <DialogHeader>
          <DialogTitle>{t('serviceGuarantee.confirmOk.title')}</DialogTitle>
          <DialogDescription>{t('serviceGuarantee.confirmOk.text')}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={onCancel} disabled={busy}>
            {t('serviceGuarantee.confirmOk.back')}
          </Button>
          <Button onClick={onConfirm} disabled={busy} data-testid="host-guarantee-confirm-send">
            {t('serviceGuarantee.confirmOk.confirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
