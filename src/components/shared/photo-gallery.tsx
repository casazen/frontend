import { useState, type ComponentPropsWithoutRef, type ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import { ImageOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';

export interface PhotoThumbProps<P> {
  photo: P;
  index: number;
  count: number;
  onOpen: (src: string) => void;
}

interface PhotoThumbButtonProps {
  src: string | undefined;
  failed: boolean;
  label: string;
  onOpen: (src: string) => void;
}

// A photo is read with the caller's own credentials, so each kind of photo brings the thumb that reads it; what it looks like is the same.
export function PhotoThumbButton({ src, failed, label, onOpen }: PhotoThumbButtonProps) {
  const { t } = useTranslation();
  if (failed) {
    return (
      <div className="grid aspect-square place-items-center rounded-md bg-muted text-foreground/70" role="img" aria-label={t('interventions.photos.unavailable')}>
        <ImageOff aria-hidden="true" className="size-6" />
      </div>
    );
  }
  if (!src) return <Skeleton className="aspect-square w-full rounded-md motion-reduce:animate-none" />;

  return (
    <button
      type="button"
      aria-label={label}
      onClick={() => onOpen(src)}
      className="block aspect-square min-w-0 overflow-hidden rounded-md bg-muted outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      data-testid="intervention-photo"
    >
      <img src={src} alt="" className="size-full object-cover" loading="lazy" />
    </button>
  );
}

interface PhotoGalleryProps<P extends { id: string }> {
  photos: readonly P[];
  Thumb: ComponentType<PhotoThumbProps<P>>;
  label: string;
  title: string;
  description: string;
  alt: string;
  testId: string;
  listClassName?: string;
  dialogProps?: ComponentPropsWithoutRef<typeof DialogContent>;
}

export function PhotoGallery<P extends { id: string }>({ photos, Thumb, label, title, description, alt, testId, listClassName = 'grid grid-cols-3 gap-2 sm:grid-cols-4', dialogProps }: PhotoGalleryProps<P>) {
  const { t } = useTranslation();
  const [open, setOpen] = useState<string | null>(null);
  if (photos.length === 0) return null;

  return (
    <>
      <ul role="list" aria-label={label} className={listClassName} data-testid={testId}>
        {photos.map((photo, index) => (
          <li key={photo.id} className="min-w-0">
            <Thumb photo={photo} index={index} count={photos.length} onOpen={setOpen} />
          </li>
        ))}
      </ul>
      <Dialog open={open !== null} onOpenChange={(next) => !next && setOpen(null)}>
        <DialogContent {...dialogProps} className={['max-h-[92vh] overflow-y-auto sm:max-w-3xl', dialogProps?.className].filter(Boolean).join(' ')}>
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          {open ? <img src={open} alt={alt} className="mx-auto max-h-[70vh] w-auto max-w-full rounded-md" /> : null}
          <Button type="button" variant="outline" onClick={() => setOpen(null)}>
            {t('interventions.photos.close')}
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
