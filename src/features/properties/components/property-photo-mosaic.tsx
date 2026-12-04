import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight, ImageOff, ImagePlus, Images } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { displayableMediaUrls } from '@/lib/media-url';
import { cn } from '@/lib/utils';

const THUMBS = 4;
const THUMB_GRID: Record<number, string> = {
  1: '@xl:grid-cols-1',
  2: '@xl:grid-cols-1 @xl:grid-rows-2',
  3: '@xl:grid-cols-2 @xl:grid-rows-2',
  4: '@xl:grid-cols-2 @xl:grid-rows-2',
};
const ROUND_BUTTON = 'min-h-11 min-w-11 rounded-full bg-card/95 text-foreground shadow-sm backdrop-blur hover:bg-card';

interface PropertyPhotoMosaicProps {
  photoUrls: string[];
  name: string;
  /** Where the whole gallery is: the tab Foto of the property. */
  galleryHref: string;
  canEdit: boolean;
}

/** The photos of a property as a guest would meet them: one large picture and the next ones beside it, each of which opens in the large frame. */
export function PropertyPhotoMosaic({ photoUrls, name, galleryHref, canEdit }: PropertyPhotoMosaicProps) {
  const { t } = useTranslation();
  const photos = displayableMediaUrls(photoUrls);
  const [selected, setSelected] = useState(0);
  const [failed, setFailed] = useState<readonly string[]>([]);
  const markFailed = (url: string) => setFailed((urls) => (urls.includes(url) ? urls : [...urls, url]));

  if (photos.length === 0) {
    return (
      <div className="flex min-h-56 flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border bg-card p-6 text-center" data-testid="property-photo-mosaic-empty">
        <span aria-hidden="true" className="cz-icon-tile rounded-full bg-primary-soft text-primary-text [--cz-icon-size:1.5rem] [--cz-icon-tile-size:3.5rem]">
          <ImagePlus strokeWidth={1.5} />
        </span>
        <div className="space-y-1">
          <p className="font-semibold">{t('property.photos.emptyTitle')}</p>
          <p className="max-w-sm text-sm text-foreground/70">{t('property.photos.description')}</p>
        </div>
        {canEdit ? (
          <Button asChild size="sm" className="min-h-11">
            <Link to={galleryHref} data-testid="property-manage-photos">
              <ImagePlus aria-hidden="true" className="size-4" />
              {t('property.photos.add')}
            </Link>
          </Button>
        ) : null}
      </div>
    );
  }

  const index = selected % photos.length;
  const current = photos[index]!;
  const thumbs = photos.map((url, position) => ({ url, position })).filter(({ position }) => position !== index).slice(0, THUMBS);
  const step = (offset: -1 | 1) => setSelected((index + offset + photos.length) % photos.length);

  return (
    <div className="@container min-w-0" data-testid="property-photo-mosaic">
      <div className={cn('grid min-w-0 gap-2', thumbs.length > 0 && '@xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]')}>
        <div className="relative aspect-[4/3] min-w-0 overflow-hidden rounded-2xl bg-muted @xl:aspect-auto @xl:h-80">
          {failed.includes(current) ? (
            <div className="flex size-full flex-col items-center justify-center gap-2 text-foreground/70">
              <ImageOff aria-hidden="true" className="size-12" />
              <p className="text-sm">{t('property.photos.unavailable')}</p>
            </div>
          ) : (
            <img
              src={current}
              alt={t('property.photos.alt', { name, index: index + 1 })}
              className="size-full object-cover"
              onError={() => markFailed(current)}
            />
          )}
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/45 to-transparent" />
          <Button asChild variant="secondary" size="sm" className="absolute right-3 top-3 min-h-11 bg-card/95 text-foreground shadow-sm backdrop-blur hover:bg-card">
            <Link to={galleryHref} data-testid="property-manage-photos">
              <Images aria-hidden="true" className="size-4" />
              {canEdit ? t('property.photos.manage') : t('property.photos.all', { count: photos.length })}
            </Link>
          </Button>
          {photos.length > 1 ? (
            <>
              <Button type="button" variant="secondary" size="icon" className={cn('absolute bottom-3 left-3', ROUND_BUTTON)} onClick={() => step(-1)} aria-label={t('property.photos.prev')}>
                <ChevronLeft aria-hidden="true" className="size-4" />
              </Button>
              <Button type="button" variant="secondary" size="icon" className={cn('absolute bottom-3 right-3', ROUND_BUTTON)} onClick={() => step(1)} aria-label={t('property.photos.next')}>
                <ChevronRight aria-hidden="true" className="size-4" />
              </Button>
              <div aria-live="polite" aria-atomic="true" className="absolute bottom-5 left-1/2 -translate-x-1/2 rounded-full bg-black/55 px-3 py-1 text-xs font-semibold tabular-nums text-white">
                {index + 1} / {photos.length}
              </div>
            </>
          ) : null}
        </div>

        {thumbs.length > 0 ? (
          <ul role="list" className={cn('grid min-w-0 grid-cols-4 gap-2 @xl:h-80', THUMB_GRID[thumbs.length])}>
            {thumbs.map(({ url, position }, slot) => {
              const more = slot === thumbs.length - 1 ? photos.length - 1 - thumbs.length : 0;
              return (
                <li key={url} className={cn('min-w-0', thumbs.length === 3 && slot === 0 && '@xl:col-span-2')}>
                  <button
                    type="button"
                    onClick={() => setSelected(position)}
                    aria-label={t('property.photos.show', { index: position + 1 })}
                    className="group relative block aspect-[4/3] size-full overflow-hidden rounded-xl bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring @xl:aspect-auto"
                  >
                    {failed.includes(url) ? (
                      <ImageOff aria-hidden="true" className="absolute inset-0 m-auto size-6 text-foreground/60" />
                    ) : (
                      <img src={url} alt="" loading="lazy" className="size-full object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none" onError={() => markFailed(url)} />
                    )}
                    {more > 0 ? (
                      <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center bg-black/50 text-lg font-semibold text-white">
                        +{more}
                      </span>
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>
    </div>
  );
}
