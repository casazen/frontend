import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ExternalLink, Plus, Search } from 'lucide-react';
import { toast } from 'sonner';
import { marketingMediaApi, type MarketingMediaItem, type PlacePhoto } from '@/api/marketing-media.api';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { marketingErrorText } from '../marketing-error';

interface PlacePhotosProps {
  propertyId: string | null;
  onImported: (item: MarketingMediaItem) => void;
}

const ULTRA_HD_LONG_SIDE = 3840;

const QUALITY_KEYS = {
  featured: 'marketingMedia.place.qualityFeatured',
  quality: 'marketingMedia.place.qualityQuality',
  valued: 'marketingMedia.place.qualityValued',
} as const;

function PhotoBadges({ photo }: { photo: PlacePhoto }) {
  const { t } = useTranslation();
  const ultraHd = Math.max(photo.width, photo.height) >= ULTRA_HD_LONG_SIDE;
  return (
    <div className="pointer-events-none absolute left-1.5 top-1.5 flex flex-wrap gap-1">
      <Badge variant="secondary" title={t('marketingMedia.place.resolutionSize', { width: photo.width, height: photo.height })} data-testid="place-resolution">
        {ultraHd ? t('marketingMedia.place.resolution4k') : t('marketingMedia.place.resolutionFullHd')}
      </Badge>
      {photo.quality !== 'none' ? <Badge variant="secondary">{t(QUALITY_KEYS[photo.quality])}</Badge> : null}
    </div>
  );
}

export function PlacePhotos({ propertyId, onImported }: PlacePhotosProps) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState('');
  const [query, setQuery] = useState('');
  const results = useQuery({
    queryKey: ['marketing-place-photos', query],
    queryFn: () => marketingMediaApi.searchPlaces(query),
    enabled: query.length >= 2,
    staleTime: 10 * 60 * 1000,
    retry: false,
  });
  const importPhoto = useMutation({
    mutationFn: (title: string) => marketingMediaApi.importPlace(title, propertyId),
    onSuccess: (item) => {
      toast.success(t('marketingMedia.place.imported'));
      onImported(item);
    },
    onError: (failure) => toast.error(marketingErrorText(failure, t)),
  });

  return (
    <div className="space-y-3" data-testid="place-photos">
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          setQuery(draft.trim());
        }}
      >
        <div className="min-w-48 flex-1 space-y-1">
          <Label htmlFor="place-query">{t('marketingMedia.place.label')}</Label>
          <Input id="place-query" value={draft} maxLength={100} placeholder={t('marketingMedia.place.placeholder')} onChange={(event) => setDraft(event.target.value)} data-testid="place-query" />
        </div>
        <Button type="submit" variant="outline" disabled={draft.trim().length < 2} data-testid="place-search">
          <Search aria-hidden="true" className="size-4" />
          {t('marketingMedia.place.search')}
        </Button>
      </form>
      <p className="text-xs text-foreground/65">{t('marketingMedia.place.licenceNotice')}</p>
      {results.isFetching ? <Skeleton className="h-24 w-full rounded-xl" /> : null}
      {results.isError ? <Alert variant="danger">{marketingErrorText(results.error, t)}</Alert> : null}
      {results.data && results.data.length === 0 && !results.isFetching ? <p className="text-sm text-foreground/70">{t('marketingMedia.place.empty')}</p> : null}
      {results.data && results.data.length > 0 ? (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {results.data.map((photo) => (
            <li key={photo.title} className="space-y-1">
              <div className="relative">
                <img src={photo.thumbnailUrl} alt="" loading="lazy" referrerPolicy="no-referrer" className="aspect-[4/3] w-full rounded-lg object-cover" />
                <PhotoBadges photo={photo} />
              </div>
              <p className="line-clamp-2 text-[11px] leading-tight text-foreground/70">
                {photo.credit} · {photo.license}{' '}
                <a href={photo.sourceUrl} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-0.5 underline">
                  {t('marketingMedia.place.source')}
                  <ExternalLink aria-hidden="true" className="size-3" />
                </a>
              </p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="w-full"
                disabled={importPhoto.isPending}
                aria-label={t('marketingMedia.place.useNamed', { name: photo.title.replace(/^File:/, '') })}
                onClick={() => importPhoto.mutate(photo.title)}
              >
                <Plus aria-hidden="true" className="size-4" />
                {t('marketingMedia.place.use')}
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
