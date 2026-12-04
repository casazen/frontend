import { useState } from 'react';
import { displayableMediaUrls } from '@/lib/media-url';
import { cn } from '@/lib/utils';
import { Monogram } from './monogram';

interface FaceProps {
  name: string;
  photoUrls?: readonly (string | null | undefined)[] | null;
  className?: string;
  testId?: string;
}

// Decorative: the name is always written next to it, so the picture has no text of its own.
export function Face({ name, photoUrls, className, testId }: FaceProps) {
  const [failed, setFailed] = useState<string>();
  const photo = displayableMediaUrls(photoUrls)[0];
  if (!photo || photo === failed) return <Monogram name={name} className={className} />;
  return (
    <img
      src={photo}
      alt=""
      loading="lazy"
      decoding="async"
      onError={() => setFailed(photo)}
      className={cn('size-12 shrink-0 rounded-2xl object-cover', className)}
      data-testid={testId}
    />
  );
}
