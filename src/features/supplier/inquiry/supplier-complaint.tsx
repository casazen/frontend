import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { DeskQuote, DeskSection } from '@/components/shared/desk/desk';
import { Textarea } from '@/components/ui/textarea';
import { DisputeAiDecision, DisputeReviewRequest } from '@/features/service-requests/guarantee/dispute-ai-decision';
import { photosOf } from '@/features/service-requests/guarantee/dispute-photo-upload';
import { PhotoFailures, PhotoPickButton } from '@/features/service-requests/guarantee/dispute-photos';
import { DeskPhotos } from '@/features/service-requests/lib/request-photos';
import { deskMoment } from '@/lib/desk-when';
import type { SupplierServiceRequest } from '@/types/service-request';
import { DISPUTE_REPLY_MAX_LENGTH } from '@/types/supplier-inquiry';
import { isOpenServiceDispute, type ServiceDisputePhoto } from '@/types/service-dispute';
import { requestTitle } from '../requests/request-model';
import type { SupplierComplaintState } from './use-supplier-complaint';

const T = 'supplier.dispute';
const KNOWN_REASONS = new Set(['not_done', 'incomplete', 'poor_quality', 'not_as_described', 'other']);

export function SupplierComplaint({ request, complaint, client, money }: { request: SupplierServiceRequest; complaint: SupplierComplaintState; client: string; money: (cents: number) => string }) {
  const { t, i18n } = useTranslation();
  const fieldId = useId();
  const { dispute, withEvidence } = complaint;
  if (!dispute) return null;
  const open = isOpenServiceDispute(dispute.status);
  const title = requestTitle(request, t);
  const reason = dispute.noShow ? t(`${T}.noShow`) : `${t(`${T}.reason.${KNOWN_REASONS.has(dispute.reason) ? dispute.reason : 'other'}`).replace(/\.$/, '')}.`;
  const ask = withEvidence && dispute.ask ? t(`requestDesk.supplier.asks.${dispute.ask}`) : null;
  const redo = dispute.supplierOffer === 'redo';
  const answered = redo && (dispute.redoAnswer === 'accepted' || dispute.redoAnswer === 'declined') ? dispute.redoAnswer : null;
  const canReview = !complaint.suspended && dispute.canRequestHumanReview === true;
  const tiles = (photos: ServiceDisputePhoto[]) => photos.map((photo, index) => ({ id: photo.id, url: photo.url, caption: t('requestDesk.photo', { index: index + 1 }) }));
  const items = request.checklist ?? [];
  const work = request.workPhotos ?? [];

  const yourReply = dispute.reply || redo ? (
    <DeskSection title={t(`${T}.replyLabel`)} testId="supplier-dispute-reply">
      {dispute.reply ? <DeskQuote note={dispute.repliedAt ? t('requestDesk.sentAt', { when: deskMoment(dispute.repliedAt, i18n.language) }) : undefined}>{dispute.reply}</DeskQuote> : null}
      {redo ? <p className="text-sm font-medium" data-testid="supplier-dispute-redo">{t(`${T}.redoSent`)}</p> : null}
      {answered ? <p className="text-sm font-medium" data-testid="supplier-dispute-redo-answer" data-answer={answered}>{t(answered === 'accepted' ? 'serviceDispute.redo.supplierAccepted' : 'serviceDispute.redo.supplierDeclined')}</p> : null}
      {withEvidence ? <DeskPhotos photos={tiles(photosOf(dispute.photos, 'supplier'))} title={t(`${T}.yourPhotos`)} description={title} testId="supplier-dispute-your-photos" /> : null}
    </DeskSection>
  ) : null;

  return (
    <>
      {yourReply}
      <DeskSection title={t(`${T}.said`, { name: client })} testId="supplier-dispute">
        {dispute.customerText ? <DeskQuote>{dispute.customerText}</DeskQuote> : null}
        <p className="text-[13px] text-muted-foreground">{[reason, ask].filter(Boolean).join(' ')}</p>
        {withEvidence ? <DeskPhotos photos={tiles(photosOf(dispute.photos, 'payer'))} title={t(`${T}.clientPhotos`)} description={title} testId="supplier-dispute-client-photos" /> : null}
      </DeskSection>
      {dispute.canReply && (items.length > 0 || work.length > 0) ? (
        <DeskSection title={t(`${T}.proof.title`)} testId="supplier-dispute-proof">
          {items.length > 0 ? <p className="text-sm">{t('requestDesk.listTimes', { done: items.filter((item) => item.done).length, total: items.length })}</p> : null}
          <DeskPhotos photos={work.map((photo) => ({ id: photo.id, url: photo.url, caption: t(photo.phase === 'Before' ? 'requestDesk.before' : 'requestDesk.after') }))} title={t(`${T}.proof.title`)} description={title} testId="supplier-dispute-proof-photos" />
        </DeskSection>
      ) : null}
      {dispute.canReply ? (
        <section className="space-y-1.5" data-testid="supplier-dispute-form">
          <label htmlFor={fieldId} className="block text-sm font-semibold">{t(`${T}.replyLabel`)}</label>
          <p id={`${fieldId}-hint`} className="text-xs text-muted-foreground">{t(`${T}.replyHint`)}</p>
          <Textarea
            id={fieldId}
            aria-describedby={`${fieldId}-hint`}
            aria-invalid={complaint.missingText || undefined}
            value={complaint.text}
            maxLength={DISPUTE_REPLY_MAX_LENGTH}
            rows={4}
            disabled={complaint.suspended}
            className="bg-card"
            onChange={(event) => complaint.setText(event.target.value)}
            data-testid="supplier-dispute-reply-text"
          />
          {complaint.missingText ? <p role="alert" className="text-sm text-danger-foreground">{t(`${T}.replyRequired`)}</p> : null}
        </section>
      ) : null}
      {complaint.mayAddPhotos ? (
        <div className="space-y-1">
          <PhotoPickButton label={t(`${T}.addPhoto`)} disabled={complaint.suspended || complaint.upload.uploading} loading={complaint.upload.uploading} onFiles={(files) => void complaint.upload.pick(files)} testId="supplier-dispute-photo" />
          {dispute.ai?.appliesAt ? <p className="text-[13px] text-muted-foreground" data-testid="dispute-photos-after-ai">{t('serviceDispute.photos.afterAi')}</p> : null}
          <PhotoFailures failures={complaint.upload.failures} testId="supplier-dispute-photo-failures" />
        </div>
      ) : null}
      {complaint.withAi && dispute.ai && !dispute.canReply ? (
        <DisputeAiDecision ai={dispute.ai} perspective="supplier" money={money} canRequestReview={canReview} busy={complaint.reviewBusy} onRequestReview={complaint.requestReview} />
      ) : canReview && open ? (
        <DisputeReviewRequest busy={complaint.reviewBusy} onRequestReview={complaint.requestReview} />
      ) : null}
      {dispute.status === 'ResolvedForCustomer' && dispute.noShow ? <p className="text-[13px] text-muted-foreground">{t(`${T}.noShowWeight`)}</p> : null}
    </>
  );
}
