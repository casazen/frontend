import { useTranslation } from 'react-i18next';
import { PhotoGallery, PhotoThumbButton, type PhotoThumbProps } from '@/components/shared/photo-gallery';
import { requestTitle } from '@/features/supplier/requests/request-model';
import { useWorkPhoto } from '@/queries/use-service-requests';
import type { ServiceRequest, ServiceRequestWorkPhoto } from '@/types/service-request';

function WorkPhotoButton({ photo, index, count, onOpen }: PhotoThumbProps<ServiceRequestWorkPhoto>) {
  const { t } = useTranslation();
  const { data: src, isError } = useWorkPhoto(photo.url);
  return <PhotoThumbButton src={src} failed={isError} label={t('interventions.photos.open', { index: index + 1, count })} onOpen={onOpen} />;
}

export function InterventionPhotos({
  request,
  label,
  title,
  testId = 'intervention-photos',
}: {
  request: Pick<ServiceRequest, 'workPhotos' | 'serviceName' | 'category'>;
  label?: string;
  title?: string;
  testId?: string;
}) {
  const { t } = useTranslation();
  const name = requestTitle(request, t);
  return (
    <PhotoGallery
      photos={request.workPhotos ?? []}
      Thumb={WorkPhotoButton}
      label={label ?? t('interventions.photos.title')}
      title={title ?? t('interventions.photos.title')}
      description={name}
      alt={t('interventions.photos.alt', { title: name })}
      testId={testId}
    />
  );
}
