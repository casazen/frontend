import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { isFeatureEnabled } from '@/config/feature-flags';
import { photosOf, usePhotoUpload } from '@/features/service-requests/guarantee/dispute-photo-upload';
import { closedWithRefund } from '@/features/service-requests/refund-closure';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useAddSupplierDisputePhoto, useReplySupplierDispute, useRequestSupplierDisputeReview, useSupplierDispute } from '@/queries/supplier/use-inquiry';
import { DISPUTE_PHOTO_MAX, isOpenServiceDispute } from '@/types/service-dispute';
import type { ServiceRequestStatus, SupplierServiceRequest } from '@/types/service-request';
import type { SupplierServiceDispute } from '@/types/supplier-inquiry';

const DISPUTABLE: readonly ServiceRequestStatus[] = ['PresoInCarico', 'InCorso', 'Completato', 'Pagato'];

export interface SupplierComplaintState {
  dispute: SupplierServiceDispute | null;
  text: string;
  setText: (text: string) => void;
  missingText: boolean;
  suspended: boolean;
  withEvidence: boolean;
  withAi: boolean;
  mayAddPhotos: boolean;
  upload: ReturnType<typeof usePhotoUpload>;
  reviewBusy: boolean;
  requestReview: () => void;
  footer: ReactNode;
}

/** The complaint about a job, for the supplier: its answer is written in the body of the panel and sent from its foot. */
export function useSupplierComplaint(request: SupplierServiceRequest, suspended: boolean): SupplierComplaintState {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const possible = isFeatureEnabled(flags, 'supplierOnlinePayments') && request.paymentMode === 'Online' && (DISPUTABLE.includes(request.status) || closedWithRefund(request));
  const dispute = useSupplierDispute(request.id, possible).data ?? null;
  const reply = useReplySupplierDispute(request.id);
  const addPhoto = useAddSupplierDisputePhoto(request.id);
  const review = useRequestSupplierDisputeReview(request.id);
  const [text, setText] = useState('');
  const [tried, setTried] = useState(false);
  const withEvidence = isFeatureEnabled(flags, 'serviceDisputeEvidence');
  const yours = photosOf(dispute?.photos, 'supplier');
  const upload = usePhotoUpload((file) => addPhoto.mutateAsync(file), DISPUTE_PHOTO_MAX - yours.length);
  const trimmed = text.trim();
  const done = { onSuccess: () => setText('') };

  const send = () => {
    setTried(true);
    if (trimmed && !reply.isPending) reply.mutate({ text: trimmed }, done);
  };
  const redo = () => {
    if (!reply.isPending) reply.mutate(trimmed ? { text: trimmed, offer: 'redo' } : { offer: 'redo' }, done);
  };

  return {
    dispute: possible ? dispute : null,
    text,
    setText,
    missingText: tried && !trimmed,
    suspended,
    withEvidence,
    withAi: isFeatureEnabled(flags, 'serviceDisputeAiTriage'),
    mayAddPhotos: withEvidence && dispute?.canAddPhotos === true && isOpenServiceDispute(dispute.status) && yours.length < DISPUTE_PHOTO_MAX,
    upload,
    reviewBusy: review.isPending,
    requestReview: () => review.mutate(),
    footer: dispute?.canReply ? (
      <>
        {withEvidence ? (
          <Button type="button" variant="outline" className="bg-card" loading={reply.isPending && reply.variables?.offer === 'redo'} disabled={suspended || reply.isPending} onClick={redo} data-testid="supplier-dispute-redo-send">
            {t('supplier.dispute.quick.redo')}
          </Button>
        ) : null}
        <Button type="button" loading={reply.isPending && reply.variables?.offer !== 'redo'} disabled={suspended || reply.isPending} onClick={send} data-testid="supplier-dispute-send">
          {t('supplier.dispute.send')}
        </Button>
      </>
    ) : null,
  };
}
