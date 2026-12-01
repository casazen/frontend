import { useCallback, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Camera } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { getDocumentTypeLabel } from '@/lib/i18n-labels';
import type { DocumentSide } from '@/types/public-checkin.types';
import { LiveDocumentCamera } from './live-document-camera';

const DOCUMENT_TYPES = ['IdentityCard', 'Passport', 'DriversLicense'] as const;
export type ScannedDocumentType = typeof DOCUMENT_TYPES[number];
export type DocumentPhotos = { front: File; back?: File };

interface DocumentReadStepProps {
  reading: boolean;
  onDiscard: () => void;
  message: string | null;
  onPhotos: (photos: DocumentPhotos, type: ScannedDocumentType) => void;
  onManual: () => void;
}

const actionClassName = 'h-auto min-h-12 rounded-xl whitespace-normal px-3 py-2 text-center';

export function DocumentReadStep({ onDiscard, reading, message, onPhotos, onManual }: DocumentReadStepProps) {
  const { t } = useTranslation();
  const [type, setType] = useState<ScannedDocumentType>('IdentityCard');
  const [side, setSide] = useState<DocumentSide>('front');
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraFailed, setCameraFailed] = useState(false);
  const front = useRef<File | null>(null);
  const twoSided = type !== 'Passport';

  const reset = () => {
    front.current = null;
    setSide('front');
    setCameraOpen(false);
    setCameraFailed(false);
  };

  const onPhoto = useCallback((photo: File) => {
    setCameraOpen(false);
    if (side === 'front' && twoSided) {
      front.current = photo;
      setSide('back');
      return;
    }
    const first = side === 'back' ? front.current : photo;
    front.current = null;
    setSide('front');
    if (first) onPhotos({ front: first, back: side === 'back' ? photo : undefined }, type);
  }, [onPhotos, side, twoSided, type]);

  const onCameraError = useCallback(() => {
    setCameraOpen(false);
    setCameraFailed(true);
  }, []);

  const scanningBack = side === 'back';

  return (
    <div className="space-y-4" data-testid="checkin-document-step">
      <p className="text-sm text-muted-foreground">{t('checkin.scanLiveIntro')}</p>
      {!reading && !cameraOpen && !scanningBack && (
        <div className="space-y-2">
          <Label htmlFor="checkin-scan-type">{t('checkin.documentTypeLabel')}</Label>
          <select
            id="checkin-scan-type"
            className="min-h-12 w-full rounded-lg border border-input bg-background px-3 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            value={type}
            onChange={event => {
              reset();
              setType(event.target.value as ScannedDocumentType);
            }}
          >
            {DOCUMENT_TYPES.map(value => <option key={value} value={value}>{getDocumentTypeLabel(value, t)}</option>)}
          </select>
        </div>
      )}
      {cameraOpen && (
        <LiveDocumentCamera onPhoto={onPhoto} onError={onCameraError} />
      )}
      {scanningBack && <p role="status" className="rounded-lg border bg-muted/30 p-3 text-sm">{t('checkin.scanBackHint')}</p>}
      {cameraFailed && <p role="alert" className="rounded-lg border p-3 text-sm">{t('checkin.scanCameraFailed')}</p>}
      {reading && <p role="status" className="text-sm">{t('checkin.scanReading')}</p>}
      {message && !cameraOpen && !scanningBack && (
        <p className="break-words rounded-lg border bg-muted/30 p-3 text-sm" role="status" data-testid="checkin-document-message">
          {message}
        </p>
      )}
      <footer className="grid grid-cols-1 gap-2 border-t pt-3">
        {!cameraOpen && (
          <Button
            type="button"
            className={actionClassName}
            disabled={reading}
            onClick={() => {
              onDiscard();
              setCameraFailed(false);
              setCameraOpen(true);
            }}
            data-testid="checkin-document-camera-pick"
          >
            <Camera className="size-4 shrink-0" aria-hidden />
            {t(scanningBack ? 'checkin.scanBackAction' : 'checkin.scanFrontAction')}
          </Button>
        )}
        {(cameraOpen || scanningBack) && (
          <Button type="button" variant="outline" className={actionClassName} onClick={reset}>
            {t('checkin.scanCancelCamera')}
          </Button>
        )}
        <Button type="button" variant="ghost" className={actionClassName} disabled={reading} onClick={onManual} data-testid="checkin-enter-manually">
          {t('checkin.scanManual')}
        </Button>
      </footer>
    </div>
  );
}
