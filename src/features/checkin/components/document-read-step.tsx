import { useCallback, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Camera } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { getDocumentTypeLabel, getGenderLabel } from '@/lib/i18n-labels';
import type { CheckInDocumentReadResult, DocumentSide } from '@/types/public-checkin.types';
import { LiveDocumentCamera } from './live-document-camera';

const DOCUMENT_TYPES = ['IdentityCard', 'Passport', 'DriversLicense'] as const;
export type ScannedDocumentType = typeof DOCUMENT_TYPES[number];
export type DocumentPhotos = { front: File; back?: File };

interface DocumentReadStepProps {
  reading: boolean;
  review: { guest: NonNullable<CheckInDocumentReadResult['guest']>; matchingNote: string | null } | null;
  onConfirm: () => void;
  onEdit: (guest: NonNullable<CheckInDocumentReadResult['guest']>) => void;
  onDiscard: () => void;
  message: string | null;
  readCount: number;
  onPhotos: (photos: DocumentPhotos, type: ScannedDocumentType) => void;
  onManual: () => void;
  onContinue: () => void;
}

const actionClassName = 'h-auto min-h-12 rounded-xl whitespace-normal px-3 py-2 text-center';

export function DocumentReadStep({ review, onConfirm, onEdit, onDiscard, reading, message, readCount, onPhotos, onManual, onContinue }: DocumentReadStepProps) {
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

  const canContinue = !review && readCount > 0 && !cameraOpen && side === 'front';
  const scanningBack = side === 'back';
  const guest = review?.guest;
  const reviewRows: Array<[Exclude<keyof NonNullable<CheckInDocumentReadResult['guest']>, 'bornInItaly'>, string]> = [
    ['gender', 'checkin.genderLabel'], ['dateOfBirth', 'checkin.birthDate'],
    ['birthPlace', guest?.bornInItaly === true ? 'checkin.birthComune' : guest?.bornInItaly === false ? 'checkin.birthCountry' : 'checkin.scanBirthPlace'],
    ['birthProvince', 'checkin.birthProvince'], ['citizenship', 'checkin.citizenship'],
    ['documentKind', 'checkin.documentTypeLabel'], ['documentNumber', 'checkin.documentNumber'],
    ['issuePlace', 'checkin.documentIssuePlace'], ['documentIssuedOn', 'checkin.documentIssuedOn.label'],
    ['documentExpiresOn', 'checkin.documentExpiresOn.label'],
  ];

  return (
    <div className="space-y-4" data-testid="checkin-document-step">
      {!review && <p className="text-sm text-muted-foreground">{t('checkin.scanLiveIntro')}</p>}
      {!review && !reading && !cameraOpen && !scanningBack && (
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
      {review && (
        <section className="space-y-4 rounded-xl bg-muted/60 p-3" aria-labelledby="checkin-scan-review-heading" data-testid="checkin-scan-review">
          <h3 className="font-medium" id="checkin-scan-review-heading">{t('checkin.scanReviewTitle')}</h3>
          {review.matchingNote && <p className="text-sm">{review.matchingNote}</p>}
          <p className="text-sm">{t('checkin.scanEditNames')}</p>
          <p className="text-sm font-medium">{guest?.firstName} {guest?.lastName}</p>
          <div className="space-y-3">
            <label className="grid gap-1 text-sm">
              {t('checkin.scanBirthCountry')}
              <select className="min-h-12 rounded-lg border border-input bg-background px-3 text-base" value={guest?.bornInItaly == null ? '' : String(guest.bornInItaly)} onChange={event => guest && onEdit({ ...guest, bornInItaly: event.target.value === '' ? null : event.target.value === 'true' })}>
                <option value="">{t('checkin.selectBornIn')}</option>
                <option value="true">{t('checkin.bornIn.yes')}</option>
                <option value="false">{t('checkin.bornIn.no')}</option>
              </select>
            </label>
            {reviewRows.map(([field, label]) => (
              <label key={field} className="grid gap-1 text-sm">
                {t(label).replace(/\s*\*$/, '')}
                {field === 'gender' || field === 'documentKind' ? (
                  <select className="min-h-12 rounded-lg border border-input bg-background px-3 text-base" value={guest?.[field] ?? ''} onChange={event => guest && onEdit({ ...guest, [field]: event.target.value })}>
                    <option value="">—</option>
                    {(field === 'gender' ? ['Male', 'Female'] : DOCUMENT_TYPES).map(value => <option key={value} value={value}>{field === 'gender' ? getGenderLabel(value, t) : getDocumentTypeLabel(value, t)}</option>)}
                  </select>
                ) : (
                  <input className="min-h-12 w-full rounded-lg border border-input bg-background px-3 text-base" type={field === 'dateOfBirth' || field === 'documentIssuedOn' || field === 'documentExpiresOn' ? 'date' : 'text'} value={guest?.[field] ?? ''} onChange={event => guest && onEdit({ ...guest, [field]: event.target.value })} />
                )}
              </label>
            ))}
          </div>
        </section>
      )}
      {message && !cameraOpen && !scanningBack && (
        <p className="break-words rounded-lg border bg-muted/30 p-3 text-sm" role="status" data-testid="checkin-document-message">
          {message}
        </p>
      )}
      <footer className="grid grid-cols-1 gap-2 border-t pt-3">
        {review && (
          <Button type="button" className={actionClassName} loading={reading} onClick={onConfirm} data-testid="checkin-scan-confirm">
            {t('checkin.scanReviewConfirm')}
          </Button>
        )}
        {canContinue && (
          <Button type="button" className={actionClassName} disabled={reading} onClick={onContinue} data-testid="checkin-scan-continue">
            {t('checkin.next')}
          </Button>
        )}
        {!cameraOpen && (
          <Button
            type="button"
            className={actionClassName}
            variant={canContinue || review ? 'outline' : 'default'}
            disabled={reading}
            onClick={() => {
              onDiscard();
              setCameraFailed(false);
              setCameraOpen(true);
            }}
            data-testid="checkin-document-camera-pick"
          >
            <Camera className="size-4 shrink-0" aria-hidden />
            {t(scanningBack ? 'checkin.scanBackAction' : review ? 'checkin.scanTakeAnother' : 'checkin.scanFrontAction')}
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
