import { cn } from '@/lib/utils';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Image as ImageIcon, Plus } from 'lucide-react';
import { PhotoDropZone } from '@/components/shared/desk/photo-drop-zone';
import { useTranslation } from 'react-i18next';
import { REQUEST_PHOTO_MAX, REQUEST_PHOTO_TYPES, sortRequestPhotos, type PendingPhoto } from './pending-photos';

function PhotoPreview({ file }: { file: File }) {
  const url = useMemo(() => (typeof URL.createObjectURL === 'function' ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => {
    if (url) URL.revokeObjectURL(url);
  }, [url]);
  const [failed, setFailed] = useState(false);
  return url && !failed ? <img src={url} alt="" className="absolute inset-0 size-full object-cover" onError={() => setFailed(true)} /> : <ImageIcon aria-hidden="true" className="size-4" strokeWidth={1.75} />;
}

/** The optional photos of a request or of a quote, chosen now and sent with it. */
export function RequestPhotosField({ photos, onChange, hint, room = REQUEST_PHOTO_MAX, disabled = false, drop = false }: { photos: readonly PendingPhoto[]; onChange: (photos: PendingPhoto[]) => void; hint: string; room?: number; disabled?: boolean; /** A place to drop the photos, under their tiles, instead of a tile. */ drop?: boolean }) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const nameOf = (photo: PendingPhoto, index: number) => photo.caption ?? t('requestDesk.photo', { index: index + 1 });

  const pick = (files: File[]) => {
    const picked = sortRequestPhotos(files, room - photos.length, t);
    setProblems(picked.problems);
    if (picked.accepted.length > 0) onChange([...photos, ...picked.accepted]);
  };

  return (
    <div role="group" aria-label={t('requestPhotos.optionalLabel')} className="space-y-2" data-testid="request-photos-field">
      <p className="text-sm font-semibold">
        {t('requestPhotos.title')} <span className="font-normal text-muted-foreground">{t('requestPhotos.optional')}</span>
      </p>
      <ul className={cn('max-w-2xl grid-cols-3 gap-2', drop && photos.length === 0 ? 'hidden' : 'grid')}>
        {photos.map((photo, index) => (
          <li key={photo.key} className="relative flex h-22 flex-col items-center justify-center gap-1 overflow-hidden rounded-lg border border-border-strong bg-muted p-1.5 text-center text-[11px] font-semibold text-foreground/85">
            <PhotoPreview file={photo.file} />
            <span className="relative max-w-full truncate rounded-sm bg-background/90 px-1">{nameOf(photo, index)}</span>
            <button
              type="button"
              disabled={disabled}
              aria-label={t('requestPhotos.remove', { name: nameOf(photo, index) })}
              className="absolute end-0 top-0 grid size-8 place-items-center rounded-es-lg bg-background/90 text-lg font-semibold leading-none text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:size-11"
              onClick={() => onChange(photos.filter((other) => other.key !== photo.key))}
            >
              ×
            </button>
          </li>
        ))}
        {photos.length < room && !drop ? (
          <li>
            <button
              type="button"
              disabled={disabled}
              className="flex h-22 w-full flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-(--stone-400) bg-card text-xs font-semibold hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              onClick={() => input.current?.click()}
              data-testid="request-photos-add"
            >
              <Plus aria-hidden="true" className="size-4" />
              {t('requestPhotos.add')}
            </button>
          </li>
        ) : null}
      </ul>
      {drop ? (
        photos.length < room ? <PhotoDropZone label={t('requestPhotos.add')} hint={t('requestPhotos.drop')} phoneHint={t('requestPhotos.dropPhone')} accept={REQUEST_PHOTO_TYPES.join(',')} disabled={disabled} onFiles={pick} testId="request-photos-input" /> : null
      ) : (
      <input
        ref={input}
        type="file"
        multiple
        accept={REQUEST_PHOTO_TYPES.join(',')}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        disabled={disabled}
        data-testid="request-photos-input"
        onChange={(event) => {
          pick(Array.from(event.target.files ?? []));
          event.target.value = '';
        }}
      />
      )}
      {problems.length > 0 ? (
        <ul role="alert" className="space-y-1 text-sm text-danger-foreground">
          {problems.map((problem) => <li key={problem}>{problem}</li>)}
        </ul>
      ) : null}
      <p className="text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}
