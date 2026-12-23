import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { DeskPhotoTile, DeskSection } from '@/components/shared/desk/desk';
import { PhotoGallery, type PhotoThumbProps } from '@/components/shared/photo-gallery';
import { useWorkPhoto } from '@/queries/use-service-requests';
import type { ServiceRequestPhoto } from '@/types/service-request';

type Side = 'host' | 'supplier';

export interface DeskPhoto {
  id: string;
  url: string;
  caption?: string | null;
  by?: string | null;
}

const tile = (large: boolean) =>
  function DeskThumb({ photo, index, count, onOpen }: PhotoThumbProps<DeskPhoto>) {
    const { t } = useTranslation();
    const { data: src, isError } = useWorkPhoto(photo.url);
    return (
      <DeskPhotoTile
        large={large}
        src={src}
        failed={isError}
        caption={photo.caption}
        by={photo.by}
        label={t('interventions.photos.open', { index: index + 1, count })}
        onOpen={src ? () => onOpen(src) : undefined}
      />
    );
  };

const LargeThumb = tile(true);
const SmallThumb = tile(false);

export function DeskPhotos({ photos, title, description, large = false, testId }: { photos: readonly DeskPhoto[]; title: string; description: string; large?: boolean; testId: string }) {
  return (
    <PhotoGallery
      photos={photos}
      Thumb={large ? LargeThumb : SmallThumb}
      label={title}
      title={title}
      description={description}
      alt={description}
      testId={testId}
      listClassName={large ? 'grid grid-cols-3 gap-2' : 'flex flex-wrap gap-2'}
    />
  );
}

/** The photos either side added to say what the job is about. Optional: without any the block is not there. */
export function RequestPhotosSection({ photos, side, description, action }: { photos: readonly ServiceRequestPhoto[] | null | undefined; side: Side; description: string; action?: ReactNode }) {
  const { t } = useTranslation();
  if (!photos?.length) return action ? <DeskSection title={t('requestPhotos.title')} action={action} testId="request-photos-section">{null}</DeskSection> : null;
  const by = (photo: ServiceRequestPhoto) => t(photo.uploadedBy === (side === 'host' ? 'Host' : 'Supplier') ? 'requestPhotos.yours' : side === 'host' ? 'requestPhotos.supplier' : 'requestPhotos.customer');
  return (
    <DeskSection title={t('requestPhotos.count', { count: photos.length })} action={action} testId="request-photos-section">
      <DeskPhotos large photos={photos.map((photo) => ({ id: photo.id, url: photo.url, caption: photo.caption, by: by(photo) }))} title={t('requestPhotos.title')} description={description} testId="request-photos" />
    </DeskSection>
  );
}
