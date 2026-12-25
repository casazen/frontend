import { Loader2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ErrorState } from '@/components/shared/error-state';
import { Button } from '@/components/ui/button';
import { Dropzone } from '@/components/ui/dropzone';
import { FALLBACK_PHOTO_RULES, toMegabytes } from '@/features/properties/photo-selection';
import { usePhotoUploadQueue } from '@/features/properties/wizard/photos/use-photo-upload-queue';
import { useWorkspace } from '@/hooks/use-workspace';
import { usePropertyPhotos } from '@/queries/use-property-photos';
import { useProperty } from '@/queries/use-properties';
import { LINK_BUTTON } from '../components/agent-looks';
import { NothingHere, ResultCard, ResultLoading } from './result-parts';

/** The home that was made by answering questions: what cannot be said in words, its photos and its papers, is added here. */
export function HomeResult({ url, propertyId }: { url: string; propertyId: string }) {
  const { t } = useTranslation();
  const canChange = useWorkspace().hasPermission('short-rent', 'property.write');
  const property = useProperty(propertyId);
  const home = property.data;
  return (
    <ResultCard title={home?.name ?? t('agents.results.home.title')} testId="agent-result-home" open={{ to: url, label: t('agents.results.home.open') }}>
      {property.isError ? <ErrorState title={t('agents.results.home.loadError')} error={property.error} onRetry={() => void property.refetch()} testId="agent-result-home-error" />
        : !home ? <ResultLoading />
          : canChange ? (
            <>
              <Photos propertyId={propertyId} />
              <Link to={`${url}?tab=documents`} className={`${LINK_BUTTON} mt-2`}>{t('agents.results.home.documents')}</Link>
            </>
          ) : <NothingHere>{home.address ?? ''}</NothingHere>}
    </ResultCard>
  );
}

function Photos({ propertyId }: { propertyId: string }) {
  const { t } = useTranslation();
  const gallery = usePropertyPhotos(propertyId);
  const rules = gallery.data && Array.isArray(gallery.data.photoUrls) ? gallery.data : null;
  const count = rules?.photoUrls.length ?? 0;
  const limits = rules ?? FALLBACK_PHOTO_RULES;
  const queue = usePhotoUploadQueue(propertyId, count, limits);
  const full = count + queue.items.filter(({ status }) => status !== 'failed').length >= limits.maxPhotos;

  if (gallery.isError) return <ErrorState title={t('property.photos.loadError')} error={gallery.error} onRetry={() => void gallery.refetch()} testId="agent-result-photos-error" />;
  if (!rules) return <ResultLoading />;
  return (
    <div className="space-y-3">
      <p className="text-sm font-medium" aria-live="polite">{count === 0 ? t('agents.results.home.noPhotos') : t('agents.results.home.photos', { count })}</p>
      <Dropzone
        accept={limits.allowedContentTypes}
        disabled={full}
        className="py-5"
        title={full ? t('property.photos.limitReached', { max: limits.maxPhotos }) : t('propertyWizard.photos.dropzone.title')}
        buttonLabel={t('propertyWizard.photos.dropzone.button')}
        hint={t('property.photos.rules', { max: limits.maxPhotos, size: toMegabytes(limits.maxFileSizeBytes) })}
        onFiles={queue.add}
        data-testid="agent-result-dropzone"
      />
      {queue.items.length > 0 ? (
        <ul role="list" className="space-y-2" aria-label={t('propertyWizard.photos.queue.label')}>
          {queue.items.map((item) => (
            <li key={item.id} className="flex min-w-0 flex-wrap items-center gap-2 rounded-md bg-muted px-3 py-2 text-sm">
              <span className="min-w-0 flex-1 font-medium wrap-anywhere">{item.file.name}</span>
              {item.status === 'failed' ? (
                <>
                  <span role="alert" className="basis-full text-danger-foreground">{item.error}</span>
                  <Button type="button" variant="outline" className="min-h-11" onClick={() => queue.retry(item.id)}>{t('propertyWizard.photos.queue.retry')}</Button>
                  <Button type="button" variant="ghost" className="min-h-11" onClick={() => queue.dismiss(item.id)}>{t('propertyWizard.photos.queue.dismiss')}</Button>
                </>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-(--stone-700)">
                  {item.status === 'uploading' ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : null}
                  {t(`propertyWizard.photos.queue.${item.status}`)}
                </span>
              )}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
