import { useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { CALENDAR_KINDS, type CalendarKindInfo } from '../lib/calendar-kinds';

interface CalendarLegendProps {
  kinds?: readonly CalendarKindInfo[];
}

export function CalendarLegend({ kinds = CALENDAR_KINDS }: CalendarLegendProps) {
  const { t } = useTranslation();
  const listId = useId();
  const [open, setOpen] = useState(false);

  return (
    <div data-testid="calendar-legend">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((current) => !current)}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-md text-sm font-medium text-foreground/70 hover:text-foreground"
      >
        {t('booking.calendar.legend.summary')}
        <ChevronDown className={cn('size-4 transition-transform', open && 'rotate-180')} aria-hidden="true" />
      </button>
      <ul
        id={listId}
        aria-label={t('booking.calendar.legend.title')}
        className={cn('flex-wrap items-center gap-x-4 gap-y-2 text-xs text-foreground/80', open ? 'flex' : 'hidden')}
      >
        {kinds.map(({ kind, icon: Icon, labelKey }) => (
          <li key={kind} className="inline-flex min-w-0 items-center gap-2">
            <span className={cn('host-calendar-swatch', `host-calendar-event--${kind}`)} aria-hidden="true">
              <Icon />
            </span>
            {t(labelKey)}
          </li>
        ))}
      </ul>
    </div>
  );
}
