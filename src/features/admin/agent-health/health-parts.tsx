import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

/** For a card whose content goes from side to side: a table, a list of rows. */
export const FLUSH = 'space-y-0 p-0 max-md:p-0';

export const TEXT_LINK = 'rounded-sm text-[13px] font-semibold text-primary-text underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

export function Code({ children, className }: { children: string; className?: string }) {
  return <code className={cn('block font-mono text-xs font-normal text-(--stone-700) wrap-anywhere', className)}>{children}</code>;
}

const TILE_TONES = {
  plain: 'bg-(--ametista-100) text-(--ametista-700)',
  warning: 'bg-warning-soft text-warning-foreground',
  danger: 'bg-danger-soft text-danger-foreground',
} as const;

export function Tile({ icon: Icon, tone = 'plain' }: { icon: LucideIcon; tone?: keyof typeof TILE_TONES }) {
  return <span aria-hidden="true" className={cn('grid size-8 shrink-0 place-items-center rounded-md', TILE_TONES[tone])}><Icon className="size-4" /></span>;
}

export function TileRow({ icon, tone, title, detail, end }: { icon: LucideIcon; tone?: keyof typeof TILE_TONES; title: ReactNode; detail?: ReactNode; end?: ReactNode }) {
  return (
    <li className="flex items-center gap-3 px-5 py-3 max-md:px-3.5">
      <Tile icon={icon} tone={tone} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold wrap-anywhere">{title}</p>
        {detail ? <p className="text-[13px] leading-snug text-(--stone-700) wrap-anywhere">{detail}</p> : null}
      </div>
      {end}
    </li>
  );
}

/** What a row of a table says, on the card of a phone. */
export function CardFacts({ facts }: { facts: readonly (readonly [string, ReactNode])[] }) {
  return (
    <dl className="mt-1.5 space-y-1 text-[13px]">
      {facts.map(([term, value]) => (
        <div key={term} className="flex items-center justify-between gap-4">
          <dt className="shrink-0 text-(--stone-700)">{term}</dt>
          <dd className="min-w-0 text-end tabular-nums wrap-anywhere">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
