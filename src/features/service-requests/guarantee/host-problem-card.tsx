import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { formatRomeDateTime } from '@/lib/stay-dates';
import type { HostServiceProblem } from '@/api/service-guarantee.api';
import { DISPUTE_PHOTO_MAX, isOpenServiceDispute } from '@/types/service-dispute';
import type { ServiceRequest } from '@/types/service-request';
import { DisputeAiDecision, DisputeReviewRequest } from './dispute-ai-decision';
import { photosOf, usePhotoUpload } from './dispute-photo-upload';
import { DisputePhotoGallery, PhotoFailures, PhotoPickButton } from './dispute-photos';
import { RedoOffer } from './dispute-redo';

const KNOWN_REASONS = new Set(['not_done', 'incomplete', 'poor_quality', 'not_as_described', 'other']);

interface HostProblemCardProps {
  problem: HostServiceProblem;
  netRefundCents?: number;
  request: ServiceRequest;
  money: (cents: number) => string;
  canAct: boolean;
  withEvidence: boolean;
  withAi: boolean;
  busy: boolean;
  reviewBusy: boolean;
  redoBusy: boolean;
  onWithdraw: () => void;
  onRequestReview: () => void;
  onAddPhoto: (file: File) => Promise<unknown>;
  onAnswerRedo: (accept: boolean) => void;
}

export function HostProblemCard({
  problem,
  netRefundCents,
  request,
  money,
  canAct,
  withEvidence,
  withAi,
  busy,
  reviewBusy,
  redoBusy,
  onWithdraw,
  onRequestReview,
  onAddPhoto,
  onAnswerRedo,
}: HostProblemCardProps) {
  const { t, i18n } = useTranslation();
  const open = isOpenServiceDispute(problem.status);
  const when = (instant: string) => formatRomeDateTime(instant, i18n.language, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  const refund = problem.status === 'ResolvedForCustomer' && problem.refundCents ? money(netRefundCents ?? problem.refundCents) : null;
  const reason = KNOWN_REASONS.has(problem.reason) ? problem.reason : 'other';
  const yours = photosOf(problem.photos, 'payer');
  const theirs = photosOf(problem.photos, 'supplier');
  const upload = usePhotoUpload(onAddPhoto, DISPUTE_PHOTO_MAX - yours.length);
  const reply = withEvidence ? problem.supplierReply?.trim() : null;
  const redo = problem.supplierOffer === 'redo';
  const showAi = withAi && !!problem.ai;
  const canReview = canAct && problem.canRequestHumanReview === true;
  const mayAddPhotos = withEvidence && canAct && open && problem.canAddPhotos === true && yours.length < DISPUTE_PHOTO_MAX;

  return (
    <div className="space-y-3 rounded-xl border border-border bg-muted/40 p-3 text-sm" data-testid="host-guarantee-problem" data-status={problem.status}>
      <p className="font-medium">{t('serviceGuarantee.problem.title')}</p>
      <div className="space-y-1">
        <p>{problem.openedBy === 'system' ? t('serviceGuarantee.problem.openedByCasaZen') : t(`serviceDispute.reasons.${reason}`)}</p>
        {problem.text ? <p className="whitespace-pre-line break-words text-foreground/80">{problem.text}</p> : null}
        {withEvidence && problem.ask ? <p data-testid="host-guarantee-problem-ask">{t('serviceGuarantee.problem.ask', { ask: t(`serviceDispute.askText.${problem.ask}`) })}</p> : null}
      </div>

      <p className="text-muted-foreground" data-testid="host-guarantee-problem-status">
        {t(`serviceGuarantee.problem.status.${problem.status}`, { when: when(problem.supplierReplyDueAt) })}
      </p>

      {reply || redo ? (
        <div className="space-y-1 border-l-2 border-border pl-3" data-testid="host-guarantee-problem-reply">
          <p className="font-semibold">{t('serviceGuarantee.problem.replyTitle')}</p>
          {reply ? <p className="whitespace-pre-line break-words">{reply}</p> : null}
          {redo ? (
            <RedoOffer answer={problem.redoAnswer} canAnswer={canAct && open && problem.canAnswerRedo === true} open={open} busy={busy || redoBusy} onAnswer={onAnswerRedo} />
          ) : null}
        </div>
      ) : null}

      {withEvidence ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <DisputePhotoGallery photos={yours} title={t('serviceGuarantee.problem.yourPhotos')} request={request} testId="host-guarantee-problem-your-photos" />
          <DisputePhotoGallery photos={theirs} title={t('serviceGuarantee.problem.supplierPhotos')} request={request} testId="host-guarantee-problem-supplier-photos" />
        </div>
      ) : null}
      {mayAddPhotos ? (
        <div className="space-y-1">
          <PhotoPickButton label={t('serviceGuarantee.report.addPhoto')} disabled={busy || upload.uploading} loading={upload.uploading} onFiles={(files) => void upload.pick(files)} testId="host-guarantee-problem-photo" />
          {problem.ai?.appliesAt ? <p className="text-sm text-muted-foreground" data-testid="dispute-photos-after-ai">{t('serviceDispute.photos.afterAi')}</p> : null}
          <PhotoFailures failures={upload.failures} testId="host-guarantee-problem-photo-failures" />
        </div>
      ) : null}

      {showAi && problem.ai ? (
        <DisputeAiDecision ai={problem.ai} perspective="payer" money={money} canRequestReview={canReview} busy={reviewBusy} onRequestReview={onRequestReview} />
      ) : canReview ? (
        <DisputeReviewRequest busy={reviewBusy} onRequestReview={onRequestReview} />
      ) : null}

      {refund ? <p className="font-medium" data-testid="host-guarantee-problem-refund">{t(netRefundCents != null ? 'serviceGuarantee.netRefundDone' : problem.settled ? 'serviceGuarantee.problem.refundDone' : 'serviceGuarantee.problem.refundPending', { amount: refund })}</p> : null}

      {canAct && open ? (
        <Button variant="outline" size="sm" className="min-h-11" onClick={onWithdraw} disabled={busy} data-testid="host-guarantee-withdraw">
          {t('serviceGuarantee.problem.withdraw')}
        </Button>
      ) : null}
    </div>
  );
}
