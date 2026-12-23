import { useTranslation } from 'react-i18next';
import { DeskQuote, DeskSection } from '@/components/shared/desk/desk';
import { requestTitle } from '@/features/supplier/requests/request-model';
import { DISPUTE_PHOTO_MAX, isOpenServiceDispute } from '@/types/service-dispute';
import type { ServiceRequest } from '@/types/service-request';
import { DeskPhotos } from '../lib/request-photos';
import { DisputeAiDecision, DisputeReviewRequest } from './dispute-ai-decision';
import { photosOf, usePhotoUpload } from './dispute-photo-upload';
import { PhotoFailures, PhotoPickButton } from './dispute-photos';
import { RedoOffer } from './dispute-redo';
import type { HostGuarantee } from './use-host-guarantee';

const KNOWN_REASONS = new Set(['not_done', 'incomplete', 'poor_quality', 'not_as_described', 'other']);

export function HostComplaint({ request, guarantee, money, canAct }: { request: ServiceRequest; guarantee: HostGuarantee; money: (cents: number) => string; canAct: boolean }) {
  const { t } = useTranslation();
  const problem = guarantee.problem;
  const yours = photosOf(problem?.photos, 'payer');
  const upload = usePhotoUpload(guarantee.addPhoto, DISPUTE_PHOTO_MAX - yours.length);
  if (!problem) return null;
  const theirs = photosOf(problem.photos, 'supplier');
  const open = isOpenServiceDispute(problem.status);
  const reason = t(`serviceDispute.reasons.${KNOWN_REASONS.has(problem.reason) ? problem.reason : 'other'}`);
  const ask = guarantee.withEvidence && problem.ask ? t(`requestDesk.host.asks.${problem.ask}`) : null;
  const reply = guarantee.withEvidence ? problem.supplierReply?.trim() : null;
  const redo = problem.supplierOffer === 'redo';
  const canReview = canAct && problem.canRequestHumanReview === true;
  const title = requestTitle(request, t);
  const tiles = (photos: typeof yours) => photos.map((photo, index) => ({ id: photo.id, url: photo.url, caption: t('requestDesk.photo', { index: index + 1 }) }));

  return (
    <>
      {reply || redo || theirs.length > 0 ? (
        <DeskSection title={t('requestDesk.host.reply')} testId="host-guarantee-problem-reply">
          {reply ? <DeskQuote>{reply}</DeskQuote> : null}
          {redo ? <RedoOffer answer={problem.redoAnswer} canAnswer={canAct && open && problem.canAnswerRedo === true} open={open} busy={guarantee.busy} onAnswer={guarantee.answerRedo} /> : null}
          <DeskPhotos photos={tiles(theirs)} title={t('serviceGuarantee.problem.supplierPhotos')} description={title} testId="host-guarantee-problem-supplier-photos" />
        </DeskSection>
      ) : null}
      {open || !reply ? (
        <DeskSection title={problem.openedBy === 'system' ? t('serviceGuarantee.problem.title') : t('requestDesk.host.yourReport')} testId="host-guarantee-problem">
          {problem.text ? <DeskQuote>{problem.text}</DeskQuote> : null}
          <p className="text-[13px] text-muted-foreground">{problem.openedBy === 'system' ? t('serviceGuarantee.problem.openedByCasaZen') : [`${reason}.`, ask].filter(Boolean).join(' ')}</p>
          <DeskPhotos photos={tiles(yours)} title={t('serviceGuarantee.problem.yourPhotos')} description={title} testId="host-guarantee-problem-your-photos" />
          {guarantee.withEvidence && canAct && open && problem.canAddPhotos && yours.length < DISPUTE_PHOTO_MAX ? (
            <>
              <PhotoPickButton label={t('serviceGuarantee.report.addPhoto')} disabled={guarantee.busy || upload.uploading} loading={upload.uploading} onFiles={(files) => void upload.pick(files)} testId="host-guarantee-problem-photo" />
              {problem.ai?.appliesAt ? <p className="text-[13px] text-muted-foreground">{t('serviceDispute.photos.afterAi')}</p> : null}
              <PhotoFailures failures={upload.failures} testId="host-guarantee-problem-photo-failures" />
            </>
          ) : null}
        </DeskSection>
      ) : null}
      {guarantee.withAi && problem.ai ? (
        <DisputeAiDecision ai={problem.ai} perspective="payer" money={money} canRequestReview={canReview} busy={guarantee.reviewBusy} onRequestReview={guarantee.requestReview} />
      ) : canReview ? (
        <DisputeReviewRequest busy={guarantee.reviewBusy} onRequestReview={guarantee.requestReview} />
      ) : null}
    </>
  );
}
