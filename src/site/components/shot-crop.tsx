import type { CSSProperties } from 'react';

export interface ShotRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type ShotFade = 'right' | 'bottom' | 'both';

interface ShotCropProps {
  src: string;
  crop: ShotRect;
  fade?: ShotFade;
  source?: { w: number; h: number };
  alt?: string;
  className?: string;
  loading?: 'lazy' | 'eager';
  fetchPriority?: 'high' | 'low' | 'auto';
}

const FULL_SHOT = { w: 1600, h: 1000 };

/**
 * A rectangle of a real screenshot, sized by its container: the same file serves every crop (one download), and the text of
 * the app stays sharp because a crop is never shown larger than the pixels it has.
 */
export function ShotCrop({ src, crop, fade, source = FULL_SHOT, alt = '', className = '', loading = 'lazy', fetchPriority }: ShotCropProps) {
  const style = {
    '--cx': crop.x / source.w,
    '--cy': crop.y / source.h,
    '--cw': crop.w / source.w,
    '--ch': crop.h / source.h,
    aspectRatio: `${crop.w} / ${crop.h}`,
  } as CSSProperties;
  return (
    <div className={`cz-crop ${className}`} style={style} data-fade={fade}>
      <img src={src} alt={alt} width={source.w} height={source.h} loading={loading} fetchPriority={fetchPriority} decoding="async" />
    </div>
  );
}
