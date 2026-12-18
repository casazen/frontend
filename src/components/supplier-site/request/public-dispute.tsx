import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Circle, CircleCheck } from 'lucide-react';
import { publicBookingApi, type PublicBookingAccess, type PublicBookingDispute, type PublicBookingWorkProof } from '@/api/public-supplier-booking.api';
import { PhotoGallery, PhotoThumbButton, type PhotoThumbProps } from '@/components/shared/photo-gallery';
import { useSiteDialogTheme } from '@/components/supplier-site/site-context';
import { DisputeAiDecision, DisputeReviewRequest } from '@/features/service-requests/guarantee/dispute-ai-decision';
import { photosOf, usePhotoUpload } from '@/features/service-requests/guarantee/dispute-photo-upload';
import { PhotoFailures, PhotoPickButton } from '@/features/service-requests/guarantee/dispute-photos';
import { RedoOffer } from '@/features/service-requests/guarantee/dispute-redo';
import { attachedProof, attachedProofText, checklistLabel } from '@/features/service-requests/lib/work-proof';
import { formatSlotLabel } from '@/lib/supplier-site/format';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { DISPUTE_PHOTO_MAX, isOpenServiceDispute } from '@/types/service-dispute';

export type BookingRead = <T>(call: (access: PublicBookingAccess) => Promise<T>) => Promise<T>;

// The photos of a booking are read with the code and the e-mail the customer typed, which live only in the page's memory.
const BookingReadContext = createContext<BookingRead | null>(null);
export const BookingReadProvider = BookingReadContext.Provider;

// The image is read once per photo and shown from memory; its address is let go when the photo leaves the page.
function useBookingPhoto(kind: 'work' | 'dispute', photoId: string) {
  const read = useContext(BookingReadContext);
  const latest = useRef(read);
  useEffect(() => {
    latest.current = read;
  });
  const [state, setState] = useState<{ src?: string; failed: boolean }>({ failed: false });

  useEffect(() => {
    const load = latest.current;
    if (!load) return;
    let live = true;
    let url: string | undefined;
    load((access) => (kind === 'work' ? publicBookingApi.workPhoto(access, photoId) : publicBookingApi.problemPhoto(access, photoId)))
      .then((blob) => {
        url = URL.createObjectURL(blob);
        if (live) setState({ src: url, failed: false });
        else URL.revokeObjectURL(url);
      })
      .catch(() => {
        if (live) setState({ failed: true });
      });
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [kind, photoId]);

  return read ? state : { failed: true };
}

function WorkPhotoThumb({ photo, index, count, onOpen }: PhotoThumbProps<{ id: string }>) {
  const { t } = useTranslation();
  const { src, failed } = useBookingPhoto('work', photo.id);
  return <PhotoThumbButton src={src} failed={failed} label={t('interventions.photos.open', { index: index + 1, count })} onOpen={onOpen} />;
}

function DisputePhotoThumb({ photo, index, count, onOpen }: PhotoThumbProps<{ id: string }>) {
  const { t } = useTranslation();
  const { src, failed } = useBookingPhoto('dispute', photo.id);
  return <PhotoThumbButton src={src} failed={failed} label={t('interventions.photos.open', { index: index + 1, count })} onOpen={onOpen} />;
}

interface BookingPhotosProps {
  kind: 'work' | 'dispute';
  photos: readonly { id: string }[];
  title: string;
  serviceName: string;
  testId: string;
}

function BookingPhotos({ kind, photos, title, serviceName, testId }: BookingPhotosProps) {
  const { t } = useTranslation();
  const theme = useSiteDialogTheme();
  if (photos.length === 0) return null;
  return (
    <div className="vf-photos">
      <h4>{title}</h4>
      <PhotoGallery
        photos={photos}
        Thumb={kind === 'work' ? WorkPhotoThumb : DisputePhotoThumb}
        label={title}
        title={title}
        description={serviceName}
        alt={t('interventions.photos.alt', { title: serviceName })}
        testId={testId}
        dialogProps={{ ...theme, className: 'vz-dialog' }}
      />
    </div>
  );
}

export function PublicWorkProof({ proof, serviceName }: { proof: PublicBookingWorkProof; serviceName: string }) {
  const { t, i18n } = useTranslation();
  const time = (instant: string) => formatRomeDateTime(instant, i18n.language, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const before = proof.photos.filter((photo) => photo.phase === 'Before');
  const after = proof.photos.filter((photo) => photo.phase !== 'Before');
  const counts = attachedProof({ checklist: proof.checklist, workPhotos: proof.photos });
  const kind = proof.proofKind ?? 'OnSite';

  return (
    <div className="vf-proof" data-testid="supplier-request-proof">
      <h3>{t('workProof.title')}</h3>
      {counts ? <p>{attachedProofText(counts, t, true)}</p> : null}
      {proof.startedAt || proof.completedAt ? (
        <p>
          {[proof.startedAt ? t('supplierSite.request.proof.started', { when: time(proof.startedAt) }) : null, proof.completedAt ? t('supplierSite.request.proof.completed', { when: time(proof.completedAt) }) : null]
            .filter(Boolean)
            .join(' · ')}
        </p>
      ) : null}
      {proof.checklist.length > 0 ? (
        <ul role="list" className="vf-proof__list" data-testid="supplier-request-proof-list">
          {proof.checklist.map((item) => (
            <li key={item.id} data-done={item.done}>
              {item.done ? <CircleCheck aria-hidden="true" /> : <Circle aria-hidden="true" />}
              <span>
                {checklistLabel(item, t)}
                {item.done && !item.doneAt ? null : <small>{item.done && item.doneAt ? t('workProof.itemDone', { time: time(item.doneAt) }) : t('workProof.itemOpen')}</small>}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      <BookingPhotos kind="work" photos={before} title={t('workProof.before')} serviceName={serviceName} testId="supplier-request-proof-before" />
      <BookingPhotos kind="work" photos={after} title={t(`workProof.afterTitle.${kind}`)} serviceName={serviceName} testId="supplier-request-proof-after" />
    </div>
  );
}

interface PublicDisputeProps {
  dispute: PublicBookingDispute;
  supplierName: string;
  serviceName: string;
  money: (cents: number) => string;
  withAi: boolean;
  busy: boolean;
  onAddPhoto: (file: File) => Promise<unknown>;
  onRequestReview: () => void;
  onAnswerRedo: (accept: boolean) => void;
}

const KNOWN_REASONS = new Set(['not_done', 'incomplete', 'poor_quality', 'not_as_described', 'other']);

export function PublicDispute({ dispute, supplierName, serviceName, money, withAi, busy, onAddPhoto, onRequestReview, onAnswerRedo }: PublicDisputeProps) {
  const { t, i18n } = useTranslation();
  const when = (instant: string) => formatSlotLabel(instant, t, i18n.language);
  const open = isOpenServiceDispute(dispute.status);
  const refund = dispute.refundCents ? money(dispute.refundCents) : null;
  const reason = KNOWN_REASONS.has(dispute.reason) ? dispute.reason : 'other';
  const yours = photosOf(dispute.photos, 'payer');
  const theirs = photosOf(dispute.photos, 'supplier');
  const upload = usePhotoUpload(onAddPhoto, DISPUTE_PHOTO_MAX - yours.length);
  const reply = dispute.supplierReply?.trim();
  const redo = dispute.supplierOffer === 'redo';
  const mayAddPhotos = open && dispute.canAddPhotos === true && yours.length < DISPUTE_PHOTO_MAX;
  const canReview = dispute.canRequestHumanReview === true;

  return (
    <div className="vf-dispute" data-testid="supplier-request-dispute" data-status={dispute.status}>
      <h3>{t('supplierSite.request.dispute.title')}</h3>
      <p className="vf-dispute__reason">{dispute.openedByCasaZen ? t('supplierSite.request.dispute.openedByCasaZen') : t(`supplierSite.request.dispute.reasons.${reason}`)}</p>
      {dispute.text ? <blockquote>{dispute.text}</blockquote> : null}
      {dispute.ask ? <p data-testid="supplier-request-dispute-ask">{t('serviceGuarantee.problem.ask', { ask: t(`serviceDispute.askText.${dispute.ask}`) })}</p> : null}
      <p>
        {dispute.status === 'AwaitingSupplier'
          ? t('supplierSite.request.dispute.status.AwaitingSupplier', { name: supplierName, when: when(dispute.supplierReplyDueAt) })
          : t(`supplierSite.request.dispute.status.${dispute.status}`, { name: supplierName })}
      </p>

      {reply || redo ? (
        <div className="vf-dispute__reply" data-testid="supplier-request-dispute-reply">
          <h4>{t('supplierSite.request.dispute.replyTitle', { name: supplierName })}</h4>
          {reply ? <p>{reply}</p> : null}
          {redo ? <RedoOffer answer={dispute.redoAnswer} canAnswer={open && dispute.canAnswerRedo === true} open={open} busy={busy} onAnswer={onAnswerRedo} skin="site" /> : null}
        </div>
      ) : dispute.supplierReplied && open ? (
        <p>{t('supplierSite.request.dispute.supplierReplied', { name: supplierName })}</p>
      ) : null}

      <BookingPhotos kind="dispute" photos={yours} title={t('serviceGuarantee.problem.yourPhotos')} serviceName={serviceName} testId="supplier-request-dispute-your-photos" />
      <BookingPhotos kind="dispute" photos={theirs} title={t('supplierSite.request.dispute.supplierPhotos', { name: supplierName })} serviceName={serviceName} testId="supplier-request-dispute-supplier-photos" />
      {mayAddPhotos ? (
        <div className="vf-photos">
          <div className="vf-photos__pick">
            <PhotoPickButton label={t('serviceGuarantee.report.addPhoto')} disabled={busy || upload.uploading} loading={upload.uploading} onFiles={(files) => void upload.pick(files)} testId="supplier-request-dispute-photo" skin="site" />
          </div>
          {dispute.ai?.appliesAt ? (
            <p className="vf-dispute__hint" data-testid="dispute-photos-after-ai">
              {t('serviceDispute.photos.afterAi')}
            </p>
          ) : null}
          <PhotoFailures failures={upload.failures} testId="supplier-request-dispute-photo-failures" />
        </div>
      ) : null}

      {withAi && dispute.ai ? (
        <DisputeAiDecision ai={dispute.ai} perspective="payer" money={money} canRequestReview={canReview} busy={busy} onRequestReview={onRequestReview} skin="site" />
      ) : canReview ? (
        <DisputeReviewRequest busy={busy} onRequestReview={onRequestReview} skin="site" />
      ) : null}

      {dispute.status === 'ResolvedForCustomer' && refund ? (
        <p className="vf-dispute__refund">{dispute.settled ? t('supplierSite.request.dispute.refundDone', { amount: refund }) : t('supplierSite.request.dispute.refundPending', { amount: refund })}</p>
      ) : null}
    </div>
  );
}

