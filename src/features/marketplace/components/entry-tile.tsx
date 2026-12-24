import { useState } from 'react';
import { brandLogoFor } from '@/lib/brand-logos';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { httpsUrlOrNull, tileInitials } from '../lib/marketplace-entry';

interface EntryTileProps {
  name: string;
  logoUrl?: string | null;
  /** `false` for what is CasaZen's own: the name of a function is not a brand to look up. */
  brand?: boolean;
}

export function EntryTile({ name, logoUrl, brand = true }: EntryTileProps) {
  const { t } = useTranslation();
  const known = brand ? brandLogoFor(name) : undefined;
  const [failed, setFailed] = useState<readonly string[]>([]);
  const src = [httpsUrlOrNull(logoUrl), known?.src].find((candidate): candidate is string => !!candidate && !failed.includes(candidate));
  const onDark = !src || (src === known?.src && known.onDark);
  return (
    <span className={cn('grid size-10 shrink-0 place-items-center overflow-hidden rounded-lg text-[13px] font-bold leading-none', onDark ? 'bg-(--ink-700) text-white' : 'border bg-card')}>
      {src ? (
        <img src={src} alt={t('marketplace.card.logoAlt', { name })} loading="lazy" decoding="async" onError={() => setFailed((list) => [...list, src])} className="size-full object-contain p-1" />
      ) : (
        <span aria-hidden="true">{tileInitials(name)}</span>
      )}
    </span>
  );
}

export function EntryChip({ name }: { name: string }) {
  return (
    <span aria-hidden="true" className="inline-grid h-4.5 w-5.5 shrink-0 place-items-center rounded-sm border border-(--stone-400) bg-card text-[11px] font-bold leading-none text-foreground/85">
      {tileInitials(name)}
    </span>
  );
}
