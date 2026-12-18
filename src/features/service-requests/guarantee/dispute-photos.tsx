import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Camera, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DISPUTE_PHOTO_TYPES, type ServiceDisputePhoto } from '@/types/service-dispute';
import type { ServiceRequest } from '@/types/service-request';
import { InterventionPhotos } from '../interventions/intervention-parts';
import type { PhotoFailure } from './dispute-photo-upload';

// The vitrine draws its own buttons: `site` gives them its classes.
type Skin = 'app' | 'site';

interface PhotoPickButtonProps {
  label: string;
  disabled?: boolean;
  loading?: boolean;
  onFiles: (files: File[]) => void;
  testId: string;
  skin?: Skin;
}

export function PhotoPickButton({ label, disabled, loading, onFiles, testId, skin = 'app' }: PhotoPickButtonProps) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      {skin === 'site' ? (
        <button type="button" className="vz-btn vz-btn--secondary" disabled={disabled || loading} onClick={() => input.current?.click()} data-testid={`${testId}-button`}>
          <Camera aria-hidden="true" />
          {label}
        </button>
      ) : (
        <Button type="button" variant="outline" className="min-h-11" disabled={disabled} loading={loading} onClick={() => input.current?.click()} data-testid={`${testId}-button`}>
          <Camera aria-hidden="true" />
          {label}
        </Button>
      )}
      <input
        ref={input}
        type="file"
        multiple
        accept={DISPUTE_PHOTO_TYPES.join(',')}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        disabled={disabled}
        data-testid={testId}
        onChange={(event) => {
          onFiles(Array.from(event.target.files ?? []));
          event.target.value = '';
        }}
      />
    </>
  );
}

export function PhotoFailures({ failures, testId }: { failures: PhotoFailure[]; testId: string }) {
  if (failures.length === 0) return null;
  return (
    <ul role="list" className="space-y-1 text-sm text-destructive" data-testid={testId}>
      {failures.map((failure) => (
        <li key={failure.key} role="alert" className="break-words">
          {failure.message}
        </li>
      ))}
    </ul>
  );
}

export function PickedPhotos({ files, onRemove, testId, skin = 'app' }: { files: File[]; onRemove: (index: number) => void; testId: string; skin?: Skin }) {
  const { t } = useTranslation();
  if (files.length === 0) return null;
  return (
    <ul role="list" className="space-y-1" data-testid={testId}>
      {files.map((file, index) => (
        <li key={`${index}-${file.name}`} className="flex min-w-0 items-center justify-between gap-2 rounded-md bg-muted/50 px-3 py-1 text-sm">
          <span className="min-w-0 break-all">{file.name}</span>
          {skin === 'site' ? (
            <button type="button" className="vz-linkbtn min-h-11 shrink-0" onClick={() => onRemove(index)} aria-label={t('serviceDispute.photos.remove', { name: file.name })}>
              <X aria-hidden="true" />
            </button>
          ) : (
            <Button type="button" variant="ghost" size="sm" className="min-h-11 shrink-0" onClick={() => onRemove(index)} aria-label={t('serviceDispute.photos.remove', { name: file.name })}>
              <X aria-hidden="true" />
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}

interface DisputePhotoGalleryProps {
  photos: ServiceDisputePhoto[] | undefined;
  title: string;
  request: Pick<ServiceRequest, 'serviceName' | 'category'>;
  testId: string;
}

export function DisputePhotoGallery({ photos, title, request, testId }: DisputePhotoGalleryProps) {
  if (!photos || photos.length === 0) return null;
  return (
    <div className="min-w-0 space-y-1" data-testid={testId}>
      <p className="text-sm font-semibold">{title}</p>
      <InterventionPhotos
        request={{ ...request, workPhotos: photos.map((photo) => ({ id: photo.id, url: photo.url, uploadedAt: photo.addedAt })) }}
        label={title}
        title={title}
        testId={`${testId}-list`}
      />
    </div>
  );
}
