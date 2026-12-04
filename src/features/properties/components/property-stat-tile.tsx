import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { TONE_STYLES, type CalmTone } from '@/components/shared/calm/calm-tone';
import { cn } from '@/lib/utils';

interface PropertyStatTileProps {
  icon: LucideIcon;
  label: string;
  tone?: CalmTone;
  className?: string;
  children: ReactNode;
}

/** A number of the property with its own coloured icon, as an item of a list: it reads «2 Ospiti al massimo», the number first. */
export function PropertyStatTile({ icon: Icon, label, tone = 'neutral', className, children }: PropertyStatTileProps) {
  const style = TONE_STYLES[tone];
  return (
    <li className={cn('flex min-w-0 items-center gap-3 rounded-xl bg-background px-3 py-3', className)}>
      <span aria-hidden="true" className={cn('cz-icon-tile rounded-full forced-colors:outline-1 [--cz-icon-size:1.125rem] [--cz-icon-tile-size:2.5rem]', style.badge, style.accent)}>
        <Icon strokeWidth={1.75} />
      </span>
      <p className="min-w-0">
        <span className="block break-words text-lg font-semibold leading-tight tabular-nums">{children}</span> <span className="block break-words text-xs text-foreground/70">{label}</span>
      </p>
    </li>
  );
}
