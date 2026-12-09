import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Brush, CalendarHeart, Home, ImageIcon, Images, MapPin, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { MEDIA_LIBRARY_QUERY_KEY, MEDIA_MAX_BYTES, marketingMediaApi, type MarketingMediaItem } from '@/api/marketing-media.api';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Segmented } from '@/components/ui/segmented';
import { Skeleton } from '@/components/ui/skeleton';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { cn } from '@/lib/utils';
import { marketingErrorText } from '../marketing-error';
import { PlacePhotos } from './place-photos';
import { PromoMaker } from './promo-maker';

export type MediaTab = 'homes' | 'library' | 'create' | 'place';

interface MediaPickerProps {
  homePhotos: string[] | undefined;
  homePhotosLoading: boolean;
  selected: string[];
  onToggle: (url: string) => void;
  propertyId: string | null;
  // A content of no home: homePhotos holds only the org's cover, and the picker opens on the host's own images.
  noHome?: boolean;
}

function useMediaLibrary(enabled: boolean) {
  return useQuery({ queryKey: MEDIA_LIBRARY_QUERY_KEY, queryFn: marketingMediaApi.list, enabled, staleTime: 60 * 1000 });
}

export function MediaPicker({ homePhotos, homePhotosLoading, selected, onToggle, propertyId, noHome = false }: MediaPickerProps) {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const libraryOn = flags.marketingMediaLibrary;
  const [tab, setTab] = useState<MediaTab>(noHome && libraryOn ? 'library' : 'homes');
  const queryClient = useQueryClient();
  const library = useMediaLibrary(libraryOn);
  const added = (item: MarketingMediaItem) => {
    void queryClient.invalidateQueries({ queryKey: MEDIA_LIBRARY_QUERY_KEY });
    if (!selected.includes(item.url)) onToggle(item.url);
    setTab('library');
  };

  const homes = homePhotosLoading ? (
    <Skeleton className="h-20 w-full rounded-xl" />
  ) : homePhotos && homePhotos.length === 0 ? (
    <p className="flex items-center gap-2 text-sm text-foreground/70">
      <ImageIcon aria-hidden="true" className="size-4" />
      {noHome ? t('marketingMedia.picker.noBrandImage') : t('marketingHub.studio.edit.noPhotos')}
    </p>
  ) : homePhotos ? (
    <PhotoGrid
      items={homePhotos.map((url, index) => ({ url, label: t('marketingHub.studio.edit.photo', { number: index + 1 }) }))}
      selected={selected}
      onToggle={onToggle}
    />
  ) : null;

  if (!libraryOn) return homes;

  const ownTabs = [
    { value: 'library' as const, label: t('marketingMedia.picker.tabs.library'), icon: Images, testId: 'media-tab-library' },
    { value: 'create' as const, label: t('marketingMedia.picker.tabs.create'), icon: Brush, testId: 'media-tab-create' },
    { value: 'place' as const, label: t('marketingMedia.picker.tabs.place'), icon: MapPin, testId: 'media-tab-place' },
  ];
  // Without a home there are no photos of the homes to offer: only the org's cover, after the host's own images, when it has one.
  const tabs = noHome
    ? [...ownTabs, ...(homePhotos?.length ? [{ value: 'homes' as const, label: t('marketingMedia.picker.tabs.brand'), icon: CalendarHeart, testId: 'media-tab-brand' }] : [])]
    : [{ value: 'homes' as const, label: t('marketingMedia.picker.tabs.homes'), icon: Home, testId: 'media-tab-homes' }, ...ownTabs];

  return (
    <div className="space-y-3" data-testid="media-picker">
      <Segmented label={t('marketingMedia.picker.label')} options={tabs} value={tab} onValueChange={setTab} />
      {tab === 'homes' ? homes : null}
      {tab === 'library' ? (
        <LibraryTab items={library.data?.items} loading={library.isPending} error={library.error} selected={selected} onToggle={onToggle} propertyId={propertyId} onAdded={added} />
      ) : null}
      {tab === 'create' ? (
        <PromoMaker
          brandColor={library.data?.brandColor ?? '#2563eb'}
          backgrounds={[...(homePhotos ?? []), ...(library.data?.items.filter((item) => item.kind !== 'promo').map((item) => item.url) ?? [])]}
          propertyId={propertyId}
          onCreated={added}
        />
      ) : null}
      {tab === 'place' ? <PlacePhotos propertyId={propertyId} onImported={added} /> : null}
    </div>
  );
}

interface GridItem {
  url: string;
  label: string;
  credit?: string | null;
}

function PhotoGrid({ items, selected, onToggle, onRemove }: { items: GridItem[]; selected: string[]; onToggle: (url: string) => void; onRemove?: (url: string) => void }) {
  const { t } = useTranslation();
  return (
    <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
      {items.map((item) => {
        const position = selected.indexOf(item.url);
        return (
          <li key={item.url} className="space-y-1">
            <div className="relative">
              <button
                type="button"
                aria-pressed={position >= 0}
                aria-label={item.label}
                onClick={() => onToggle(item.url)}
                className={cn(
                  'relative block aspect-square w-full overflow-hidden rounded-lg ring-2 ring-offset-2 ring-offset-background focus-visible:outline-none focus-visible:ring-ring',
                  position >= 0 ? 'ring-primary' : 'ring-transparent opacity-80 hover:opacity-100',
                )}
              >
                <img src={item.url} alt="" loading="lazy" className="size-full object-cover" />
                {position >= 0 ? (
                  <span className="absolute right-1 top-1 grid size-5 place-items-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">
                    {position + 1}
                  </span>
                ) : null}
              </button>
              {onRemove ? (
                <button
                  type="button"
                  aria-label={t('marketingMedia.library.remove', { name: item.label })}
                  onClick={() => onRemove(item.url)}
                  className="absolute bottom-1 right-1 grid size-7 place-items-center rounded-full bg-background/90 text-foreground shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Trash2 aria-hidden="true" className="size-3.5" />
                </button>
              ) : null}
            </div>
            {item.credit ? <p className="line-clamp-2 text-[11px] leading-tight text-foreground/65">{item.credit}</p> : null}
          </li>
        );
      })}
    </ul>
  );
}

interface LibraryTabProps {
  items: MarketingMediaItem[] | undefined;
  loading: boolean;
  error: unknown;
  selected: string[];
  onToggle: (url: string) => void;
  propertyId: string | null;
  onAdded: (item: MarketingMediaItem) => void;
}

function LibraryTab({ items, loading, error, selected, onToggle, propertyId, onAdded }: LibraryTabProps) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const upload = useMutation({
    mutationFn: (file: File) => marketingMediaApi.upload(file, 'upload', { fileName: file.name, title: file.name, propertyId }),
    onSuccess: (item) => {
      toast.success(t('marketingMedia.library.uploaded'));
      onAdded(item);
    },
    onError: (failure) => toast.error(marketingErrorText(failure, t)),
  });
  const remove = useMutation({
    mutationFn: (id: string) => marketingMediaApi.remove(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: MEDIA_LIBRARY_QUERY_KEY }),
    onError: (failure) => toast.error(marketingErrorText(failure, t)),
  });

  const pick = (file: File | undefined) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      toast.error(t('marketingMedia.library.wrongType'));
      return;
    }
    if (file.size > MEDIA_MAX_BYTES) {
      toast.error(t('marketingMedia.library.tooLarge'));
      return;
    }
    upload.mutate(file);
  };

  const labelOf = (item: MarketingMediaItem, index: number) => item.title ?? t('marketingMedia.library.image', { number: index + 1 });

  return (
    <div className="space-y-3" data-testid="media-library">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-foreground/70">{t('marketingMedia.library.hint')}</p>
        <input
          ref={input}
          type="file"
          accept="image/jpeg,image/png"
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          data-testid="media-upload-input"
          onChange={(event) => {
            pick(event.target.files?.[0]);
            event.target.value = '';
          }}
        />
        <Button type="button" variant="outline" size="sm" disabled={upload.isPending} onClick={() => input.current?.click()} data-testid="media-upload">
          <Upload aria-hidden="true" className="size-4" />
          {upload.isPending ? t('marketingMedia.library.uploading') : t('marketingMedia.library.upload')}
        </Button>
      </div>
      {loading ? <Skeleton className="h-20 w-full rounded-xl" /> : null}
      {error ? <Alert variant="danger">{marketingErrorText(error, t)}</Alert> : null}
      {items && items.length === 0 ? <p className="text-sm text-foreground/70">{t('marketingMedia.library.empty')}</p> : null}
      {items && items.length > 0 ? (
        <PhotoGrid
          items={items.map((item, index) => ({ url: item.url, label: labelOf(item, index), credit: item.credit ? `${item.credit}${item.license ? ` · ${item.license}` : ''}` : null }))}
          selected={selected}
          onToggle={onToggle}
          onRemove={(url) => {
            const item = items.find((entry) => entry.url === url);
            if (!item) return;
            if (selected.includes(url)) onToggle(url);
            remove.mutate(item.id);
          }}
        />
      ) : null}
    </div>
  );
}
