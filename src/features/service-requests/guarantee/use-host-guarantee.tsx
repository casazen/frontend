import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { HostServicePayment, HostServiceProblem, ServiceRentalContext } from '@/api/service-guarantee.api';
import { isFeatureEnabled } from '@/config/feature-flags';
import { closedWithRefund } from '@/features/service-requests/refund-closure';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useNow } from '@/hooks/use-now';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { useServicePaymentTerms } from '@/queries/use-service-payment-terms';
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
import { ConfirmOkDialog } from './confirm-ok-dialog';
import { ReportProblemDialog, type ProblemReport } from './report-problem-dialog';

const UNDER_WAY = new Set(['PresoInCarico', 'InCorso']);

// A job taken but never closed may have a no-show dispute that CasaZen opened once its end passed: the host has to see it to act on it.
function guaranteeMayExist(request: ServiceRequest, now: number): boolean {
  if (request.serviceInvoiceNumber || ['Authorized', 'Held', 'Disputed', 'TransferFailed', 'Released', 'Refunded', 'PartiallyRefunded'].includes(request.paymentStatus ?? '')) return true;
  if (request.status === 'Completato' || request.status === 'Pagato' || request.dispute || closedWithRefund(request)) return true;
  const end = request.scheduledEnd ? Date.parse(request.scheduledEnd) : Number.NaN;
  return UNDER_WAY.has(request.status) && !Number.isNaN(end) && end <= now;
}

export interface HostGuarantee {
  payment: HostServicePayment | null;
  problem: HostServiceProblem | null;
  loading: boolean;
  /** What the host has back, without what it paid again for the guarantee. */
  netRefundCents: number;
  recoveredCents: number;
  until: string | null;
  withEvidence: boolean;
  withAi: boolean;
  busy: boolean;
  reviewBusy: boolean;
  redoBusy: boolean;
  canConfirmOk: boolean;
  canReport: boolean;
  openConfirm: () => void;
  openReport: () => void;
  withdraw: () => void;
  requestReview: () => void;
  answerRedo: (accept: boolean) => void;
  addPhoto: (file: File) => Promise<unknown>;
  dialogs: ReactNode;
}

/** The payment CasaZen holds for a request and the complaint about it, with every step the host may take, for the page and for the drawer. */
export function useHostGuarantee(context: ServiceRentalContext, request: ServiceRequest, canAct: boolean): HostGuarantee {
  const { t, i18n } = useTranslation();
  const { flags } = useFeatureFlags();
  const now = useNow();
  const terms = useServicePaymentTerms();
  const withEvidence = isFeatureEnabled(flags, 'serviceDisputeEvidence');
  const withAi = isFeatureEnabled(flags, 'serviceDisputeAiTriage');
  const settled = guaranteeMayExist(request, now);
  const paymentQuery = useHostServicePayment(context, request.id, settled);
  const payment = paymentQuery.data ?? null;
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

  const correction = payment?.stripeHistory?.guaranteeCorrection;
  const recoveredCents = correction?.status === 'paid' ? correction.amountCents : 0;
  const until = payment?.releaseAt ? formatRomeDateTime(payment.releaseAt, i18n.language) : null;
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

  const dialogs = (
    <>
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
    </>
  );

  return {
    payment,
    problem,
    loading: settled && paymentQuery.isLoading,
    netRefundCents: (payment?.refundedCents ?? 0) - recoveredCents,
    recoveredCents,
    until,
    withEvidence,
    withAi,
    busy,
    reviewBusy: review.isPending,
    redoBusy: redo.isPending,
    canConfirmOk: canAct && payment?.canConfirmOk === true,
    canReport: canAct && payment?.canReportProblem === true,
    openConfirm: () => setDialog('confirm'),
    openReport: () => setDialog('report'),
    withdraw: () => withdraw.mutate(undefined),
    requestReview: () => review.mutate(undefined),
    answerRedo: (accept) => redo.mutate(accept),
    addPhoto: (file) => addPhoto.mutateAsync(file),
    dialogs,
  };
}
