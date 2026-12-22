import { displayableMediaUrls } from '@/lib/media-url';
import type { ReactNode } from 'react';

export function CoastalCover({ enabled, photo: source, children }: {
  enabled?: boolean;
  photo?: string;
  children: ReactNode;
}) {
  if (!enabled) return <>{children}</>;
  const photo = source && displayableMediaUrls([source])[0];
  return (
    <div className="coast-cover">
      {photo && <img src={photo} alt="" fetchPriority="high" referrerPolicy="no-referrer" />}
      <div className="coast-caption">{children}</div>
    </div>
  );
}
