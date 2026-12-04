import { useTranslation } from 'react-i18next';
import { BedDouble, CheckCircle2, Hourglass, LogIn, type LucideIcon } from 'lucide-react';
import { TONE_STYLES, type CalmTone } from '@/components/shared/calm/calm-tone';
import { cn } from '@/lib/utils';
import type { BookingCounts } from '@/types';

type OverviewChip = 'toConfirm' | 'upcoming' | 'inProgress' | 'completed';

const TILES: readonly { chip: OverviewChip; icon: LucideIcon; tone: CalmTone }[] = [
  { chip: 'toConfirm', icon: Hourglass, tone: 'warning' },
  { chip: 'upcoming', icon: LogIn, tone: 'info' },
  { chip: 'inProgress', icon: BedDouble, tone: 'success' },
  { chip: 'completed', icon: CheckCircle2, tone: 'neutral' },
];

interface BookingsOverviewProps {
  counts: BookingCounts | undefined;
  chip: string;
  onChip: (chip: OverviewChip) => void;
}

/** The numbers of the chips, large, over the list: a tile is the chip it counts, pressed it shows those bookings. They follow the search and the filters, as the chips do. */
export function BookingsOverview({ counts, chip, onChip }: BookingsOverviewProps) {
  const { t } = useTranslation();
  return (
    <section aria-label={t('booking.list.overview')} data-testid="bookings-overview">
      <ul role="list" className="grid min-w-0 grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
        {TILES.map(({ chip: id, icon: Icon, tone }) => {
          const style = TONE_STYLES[tone];
          const active = chip === id;
          return (
            <li key={id} className="min-w-0">
              <button
                type="button"
                aria-pressed={active}
                onClick={() => onChip(id)}
                data-testid={`bookings-overview-${id}`}
                className={cn(
                  'flex min-h-11 w-full min-w-0 items-center gap-2.5 rounded-2xl border bg-card p-2.5 text-left sm:gap-3 sm:p-3 shadow-xs transition-colors hover:border-primary/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                  active ? 'border-primary ring-1 ring-primary' : 'border-border',
                )}
              >
                <span aria-hidden="true" className={cn('cz-icon-tile rounded-xl forced-colors:outline-1 [--cz-icon-size:1.125rem] [--cz-icon-tile-size:2.25rem] sm:[--cz-icon-size:1.25rem] sm:[--cz-icon-tile-size:2.75rem]', style.badge, style.accent)}>
                  <Icon strokeWidth={1.75} />
                </span>
                <span className="min-w-0">
                  <span className="block text-xl font-bold leading-tight tabular-nums sm:text-2xl">{counts ? counts[id] : '—'}</span>
                  <span className="block break-words text-xs text-foreground/70 sm:text-sm">{t(`booking.list.chips.${id}`)}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
