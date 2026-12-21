import { useState } from 'react';
import { Building2 } from 'lucide-react';
import { displayableMediaUrls } from '@/lib/media-url';
import { cn } from '@/lib/utils';

interface PropertyThumbProps {
  photoUrls: readonly string[] | undefined;
  className?: string;
  hideFallback?: boolean;
}

export function PropertyThumb({ photoUrls, className, hideFallback }: PropertyThumbProps) {
  const [failedCover, setFailedCover] = useState<string>();
  const cover = displayableMediaUrls(photoUrls)[0];
  if (hideFallback && (!cover || failedCover === cover)) return null;

  return (
    <div aria-hidden="true" className={cn('cz-media-frame h-12 w-16 shrink-0 rounded-lg bg-primary-soft', className)}>
      {cover && cover !== failedCover ? (
        <img src={cover} onError={() => setFailedCover(cover)} alt="" loading="lazy" decoding="async" className="size-full object-cover" />
      ) : (
        <div className="grid size-full place-items-center text-foreground/60">
          <Building2 className="size-5" />
        </div>
      )}
    </div>
  );
}

export function PropertyNameWithThumb({ name, photoUrls, className }: { name: string; photoUrls: readonly string[] | undefined; className?: string }) {
  return (
    <span className={cn('inline-flex min-w-0 items-center gap-1.5', className)} data-testid="property-name-with-thumb">
      <PropertyThumb photoUrls={photoUrls} className="h-5 w-7 rounded [&_svg]:size-3" />
      <span className="min-w-0 truncate">{name}</span>
    </span>
  );
}
