import { useCallback, useState } from 'react';
import type { TFunction } from 'i18next';
import { isAxiosError } from 'axios';
import { useTranslation } from 'react-i18next';
import { getProblemCode, getProblemMessage } from '@/lib/api-errors';
import { DISPUTE_PHOTO_MAX, disputePhotoProblem, type ServiceDisputePhoto } from '@/types/service-dispute';

export interface PhotoFailure {
  key: string;
  message: string;
}

let failureCounter = 0;
const failureKey = () => {
  failureCounter += 1;
  return `dispute-photo-failure-${failureCounter}`;
};

export function rejectedPhotoText(file: File, problem: 'type' | 'size' | 'full', t: TFunction): string {
  return t(`serviceDispute.photos.problem.${problem}`, { name: file.name, max: DISPUTE_PHOTO_MAX });
}

export function uploadFailureText(file: File, error: unknown, t: TFunction): string {
  const code = isAxiosError(error) ? getProblemCode(error.response?.data) : undefined;
  if (code === 'service_dispute_photo_invalid') return rejectedPhotoText(file, 'type', t);
  if (code === 'service_dispute_photos_full') return rejectedPhotoText(file, 'full', t);
  return t('serviceDispute.photos.problem.upload', { name: file.name, reason: getProblemMessage(error, t) ?? t('serviceDispute.photos.problem.retry') });
}

// Splits what was picked into the photos that may be sent and the reasons the others may not: type and size as the server checks them,
// and no more than the photos still allowed for this side.
export function sortPickedPhotos(files: File[], remaining: number, t: TFunction): { accepted: File[]; failures: PhotoFailure[] } {
  const accepted: File[] = [];
  const failures: PhotoFailure[] = [];
  for (const file of files) {
    const problem = disputePhotoProblem(file) ?? (accepted.length >= remaining ? 'full' : null);
    if (problem) failures.push({ key: failureKey(), message: rejectedPhotoText(file, problem, t) });
    else accepted.push(file);
  }
  return { accepted, failures };
}

// Sends the picked photos one at a time, as the server takes them, and keeps the error of each photo that did not go.
export function usePhotoUpload(upload: (file: File) => Promise<unknown>, remaining: number) {
  const { t } = useTranslation();
  const [failures, setFailures] = useState<PhotoFailure[]>([]);
  const [uploading, setUploading] = useState(false);

  const pick = useCallback(
    async (files: File[]) => {
      const sorted = sortPickedPhotos(files, remaining, t);
      const failed = [...sorted.failures];
      setUploading(true);
      for (const file of sorted.accepted) {
        try {
          await upload(file);
        } catch (error) {
          failed.push({ key: failureKey(), message: uploadFailureText(file, error, t) });
        }
      }
      setUploading(false);
      setFailures(failed);
    },
    [remaining, t, upload],
  );

  return { failures, uploading, pick };
}

export const photosOf = (photos: ServiceDisputePhoto[] | undefined, side: 'payer' | 'supplier') => (photos ?? []).filter((photo) => photo.side === side);
