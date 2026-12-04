import { useRef, useState, type ChangeEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ArrowRight, ImageOff, ImagePlus, Images, Loader2, Star, Trash2, Upload } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { InfoCard } from '@/components/shared/calm';
import { ManualHint } from '@/components/shared/manual-hint';
import { getProblemMessage } from '@/lib/api-errors';
import { isDisplayableMediaUrl } from '@/lib/media-url';
import { cn } from '@/lib/utils';
import { FALLBACK_PHOTO_RULES, toMegabytes, validatePhotoSelection } from '../photo-selection';
import {
  useDeletePropertyPhoto,
  usePropertyPhotos,
  useReorderPropertyPhotos,
  useSetPropertyCoverPhoto,
  useUploadPropertyPhotos,
} from '@/queries/use-property-photos';

interface PropertyPhotoManagerProps {
  propertyId: string;
  propertyName: string;
  canEdit: boolean;
}

/**
 * Photo gallery of a property for the host (PC-04, A2-26): upload (several files at once), order, cover and deletion.
 * The first displayable photo is the cover: it is the one the public pages, the search results and the org site show
 * first. States: loading, error with retry (never shown as an empty gallery), empty, and the grid. Every action shows its
 * error as a toast and inline.
 */
export function PropertyPhotoManager({ propertyId, propertyName, canEdit }: PropertyPhotoManagerProps) {
  const { t } = useTranslation();
  const gallery = usePropertyPhotos(propertyId);
  const upload = useUploadPropertyPhotos(propertyId);
  const remove = useDeletePropertyPhoto(propertyId);
  const reorder = useReorderPropertyPhotos(propertyId);
  const setCover = useSetPropertyCoverPhoto(propertyId);
  const inputRef = useRef<HTMLInputElement>(null);
  const [selectionError, setSelectionError] = useState<string | null>(null);
  const [photoToDelete, setPhotoToDelete] = useState<string | null>(null);

  const photos = gallery.data?.photoUrls ?? [];
  const rules = gallery.data ?? FALLBACK_PHOTO_RULES;
  const busy = upload.isPending || remove.isPending || reorder.isPending || setCover.isPending;
  const full = photos.length >= rules.maxPhotos;
  const coverUrl = photos.find(isDisplayableMediaUrl);
  const actionError = [upload, reorder, setCover].find((mutation) => mutation.isError)?.error;

  const openFilePicker = () => {
    setSelectionError(null);
    upload.reset();
    inputRef.current?.click();
  };

  const handleFiles = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (files.length === 0) return;
    const problem = validatePhotoSelection(files, photos.length, rules, t);
    setSelectionError(problem);
    if (problem === null) upload.mutate(files);
  };

  const move = (index: number, offset: -1 | 1) => {
    const next = [...photos];
    const target = index + offset;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target]!, next[index]!];
    reorder.reset();
    reorder.mutate(next);
  };

  const confirmDelete = () => {
    if (photoToDelete === null) return;
    remove.mutate(photoToDelete, { onSuccess: () => setPhotoToDelete(null) });
  };

  const closeDelete = () => {
    setPhotoToDelete(null);
    remove.reset();
  };

  return (
    <InfoCard
      icon={Images}
      title={t('property.photos.title')}
      hint={
        <ManualHint page="immobili" anchor="leggere-la-scheda-di-un-immobile" title={t('property.photos.title')}>
          {t('property.photos.description')}{' '}
          {t('property.photos.rules', {
            max: rules.maxPhotos,
            size: toMegabytes(rules.maxFileSizeBytes),
          })}
        </ManualHint>
      }
      aside={
        canEdit && gallery.isSuccess && photos.length > 0 ? (
          <Button type="button" variant="outline" size="sm" onClick={openFilePicker} disabled={busy || full}>
            {upload.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
            {upload.isPending ? t('property.photos.uploading') : t('property.photos.upload')}
          </Button>
        ) : undefined
      }
      data-testid="property-photo-manager"
    >
      <input
        ref={inputRef}
        type="file"
        accept={rules.allowedContentTypes.join(',')}
        multiple
        className="hidden"
        onChange={handleFiles}
        data-testid="property-photo-input"
        aria-label={t('property.photos.upload')}
      />

      {selectionError && (
        <p className="text-sm text-destructive" role="alert" data-testid="property-photo-selection-error">
          {selectionError}
        </p>
      )}
      {actionError !== undefined && (
        <p className="text-sm text-destructive" role="alert" data-testid="property-photo-action-error">
          {getProblemMessage(actionError, t) ?? t('property.photos.actionFailed')}
        </p>
      )}

      {gallery.isLoading ? (
        <div
          className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4"
          role="status"
          aria-busy="true"
          aria-label={t('property.photos.loading')}
          data-testid="property-photos-loading"
        >
          {[0, 1, 2, 3].map((slot) => (
            <Skeleton key={slot} className="aspect-[4/3] w-full" />
          ))}
        </div>
      ) : gallery.isError ? (
        <div className="space-y-2 rounded-md border border-destructive/40 p-4" role="alert" data-testid="property-photos-error">
          <p className="text-sm text-destructive">
            {getProblemMessage(gallery.error, t) ?? t('property.photos.loadError')}
          </p>
          <Button type="button" variant="outline" size="sm" onClick={() => void gallery.refetch()}>
            {t('property.photos.retry')}
          </Button>
        </div>
      ) : photos.length === 0 ? (
        <div
          className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border bg-background px-4 py-10 text-center"
          data-testid="property-photos-empty"
        >
          <span aria-hidden="true" className="cz-icon-tile rounded-full bg-primary-soft text-primary-text [--cz-icon-size:1.75rem] [--cz-icon-tile-size:4rem]">
            <ImagePlus strokeWidth={1.5} />
          </span>
          <h3 className="text-base font-semibold">{t('property.photos.emptyTitle')}</h3>
          <p className="max-w-md text-sm text-foreground/70">
            {t('property.photos.description')}{' '}
            {t('property.photos.rules', { max: rules.maxPhotos, size: toMegabytes(rules.maxFileSizeBytes) })}
          </p>
          {canEdit ? (
            <Button type="button" onClick={openFilePicker} disabled={busy}>
              {upload.isPending ? t('property.photos.uploading') : t('property.photos.emptyAction')}
            </Button>
          ) : null}
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <div aria-hidden="true" className="h-2 w-full max-w-48 overflow-hidden rounded-full bg-muted">
              <div className={full ? 'h-full rounded-full bg-warning' : 'h-full rounded-full bg-primary'} style={{ width: `${Math.min(100, (photos.length / rules.maxPhotos) * 100)}%` }} />
            </div>
            <p className="text-sm text-foreground/70" data-testid="property-photo-counter">
              {t('property.photos.counter', { count: photos.length, max: rules.maxPhotos })}
              {full && canEdit ? ` · ${t('property.photos.limitReached', { max: rules.maxPhotos })}` : ''}
            </p>
          </div>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4" aria-busy={busy}>
            {photos.map((url, index) => (
              <PhotoTile
                key={url}
                url={url}
                index={index}
                total={photos.length}
                propertyName={propertyName}
                isCover={url === coverUrl}
                canEdit={canEdit}
                busy={busy}
                onMove={(offset) => move(index, offset)}
                onSetCover={() => {
                  setCover.reset();
                  setCover.mutate(url);
                }}
                onDelete={() => {
                  remove.reset();
                  setPhotoToDelete(url);
                }}
              />
            ))}
          </ul>
        </>
      )}

      <Dialog open={photoToDelete !== null} onOpenChange={(open) => !open && closeDelete()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('property.photos.deleteTitle')}</DialogTitle>
            <DialogDescription>{t('property.photos.deleteDescription')}</DialogDescription>
          </DialogHeader>
          {remove.isError && (
            <p className="text-sm text-destructive" role="alert">
              {getProblemMessage(remove.error, t) ?? t('property.photos.deleteFailed')}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={closeDelete} disabled={remove.isPending}>
              {t('property.photos.cancel')}
            </Button>
            <Button type="button" variant="destructive" onClick={confirmDelete} disabled={remove.isPending}>
              {remove.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {t('property.photos.deleteConfirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </InfoCard>
  );
}

interface PhotoTileProps {
  url: string;
  index: number;
  total: number;
  propertyName: string;
  isCover: boolean;
  canEdit: boolean;
  busy: boolean;
  onMove: (offset: -1 | 1) => void;
  onSetCover: () => void;
  onDelete: () => void;
}

function PhotoTile({
  url,
  index,
  total,
  propertyName,
  isCover,
  canEdit,
  busy,
  onMove,
  onSetCover,
  onDelete,
}: PhotoTileProps) {
  const { t } = useTranslation();
  const [failed, setFailed] = useState(false);
  const displayable = isDisplayableMediaUrl(url);
  const position = index + 1;

  return (
    <li className={cn('min-w-0', isCover && 'col-span-2 sm:row-span-2')} data-testid="property-photo">
      <div className={cn('group relative aspect-[4/3] overflow-hidden rounded-xl bg-muted shadow-xs ring-1 ring-border/60', isCover && 'sm:aspect-auto sm:h-full')}>
        {displayable && !failed ? (
          <img
            src={url}
            alt={t('property.photos.alt', { name: propertyName, index: position })}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none"
            onError={() => setFailed(true)}
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-1 p-2 text-center text-muted-foreground">
            <ImageOff className="h-8 w-8" />
            <p className="text-xs">{displayable ? t('property.photos.unavailable') : t('property.photos.legacy')}</p>
          </div>
        )}
        {isCover && (
          <Badge className="absolute left-2 top-2 shadow-sm" data-testid="property-photo-cover-badge">
            <Star className="mr-1 h-3 w-3 fill-current" />
            {t('property.photos.cover')}
          </Badge>
        )}
        <span aria-hidden="true" className="absolute right-2 top-2 rounded-full bg-black/55 px-2 py-0.5 text-xs font-semibold tabular-nums text-white">
          {position}
        </span>
        {canEdit && (
          <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-center gap-1 bg-gradient-to-t from-black/60 to-transparent p-2 pt-6">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="h-8 w-8 border-transparent bg-card/95 shadow-sm"
              onClick={() => onMove(-1)}
              disabled={busy || index === 0}
              aria-label={t('property.photos.moveEarlier', { index: position })}
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="h-8 w-8 border-transparent bg-card/95 shadow-sm"
              onClick={() => onMove(1)}
              disabled={busy || index === total - 1}
              aria-label={t('property.photos.moveLater', { index: position })}
            >
              <ArrowRight className="h-4 w-4" />
            </Button>
            {displayable && !isCover && (
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-8 w-8 border-transparent bg-card/95 shadow-sm"
                onClick={onSetCover}
                disabled={busy}
                aria-label={t('property.photos.setCover')}
                title={t('property.photos.setCover')}
              >
                <Star className="h-4 w-4" />
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="ml-auto h-8 w-8 border-transparent bg-card/95 shadow-sm"
              onClick={onDelete}
              disabled={busy}
              aria-label={t('property.photos.delete', { index: position })}
            >
              <Trash2 className="h-4 w-4 text-destructive" />
            </Button>
          </div>
        )}
      </div>
    </li>
  );
}
