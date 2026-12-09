import { useState, type ReactNode } from 'react';
import { brandLogoFor } from '@/lib/brand-logos';
import { cn } from '@/lib/utils';

export interface BrandLogoProps {
  /** The brand as CasaZen names it anywhere: «Airbnb», «BookingCom», «Booking.com», «Booking». */
  brand: string | null | undefined;
  /** A logo that comes with the data (a partner of the marketplace): tried first, ours if it does not load. Only an https address. */
  src?: string | null;
  variant?: 'chip' | 'wordmark' | 'tile';
  /** The name, as text only screen readers read, where the logo stands for a word of a sentence or of a table. */
  label?: string;
  /** The text of the picture itself, where the logo is a picture next to the name. */
  alt?: string;
  fallback?: ReactNode;
  className?: string;
}

// One box for every wordmark: the files have their own margins and proportions, and a column of logos of different sizes reads as clutter.
const FRAME = {
  chip: 'inline-flex h-6 w-14 shrink-0 items-center justify-center overflow-hidden rounded-md px-1',
  wordmark: 'inline-flex h-7 w-16 shrink-0 items-center justify-center overflow-hidden rounded-md px-1',
  tile: 'flex h-12 w-[4.5rem] shrink-0 items-center justify-center overflow-hidden rounded-2xl px-2 py-1',
};
const PICTURE = {
  chip: 'size-full object-contain',
  wordmark: 'size-full object-contain',
  tile: 'size-full object-contain',
};

/** The logo of a portal or of a service: the brand people know at a glance, where a name in a list is one more line to read. */
export function BrandLogo({ brand, src, variant = 'wordmark', label, alt = '', fallback = null, className }: BrandLogoProps) {
  const known = brandLogoFor(brand);
  const [failed, setFailed] = useState<readonly string[]>([]);
  const current = [src, known?.src].find((candidate): candidate is string => !!candidate && !failed.includes(candidate));
  if (!current) return <>{fallback}</>;

  const onDark = current === known?.src && known.onDark;
  return (
    <span className={cn(FRAME[variant], onDark ? 'bg-[var(--ink-700)]' : 'bg-white ring-1 ring-border', className)} data-brand-logo={brand ?? ''}>
      <img src={current} alt={alt} loading="lazy" decoding="async" onError={() => setFailed((list) => [...list, current])} className={PICTURE[variant]} />
      {label ? <span className="sr-only">{label}</span> : null}
    </span>
  );
}
