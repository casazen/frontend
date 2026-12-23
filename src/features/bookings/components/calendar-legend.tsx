import { useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { CALENDAR_KINDS, type CalendarKindInfo } from '../lib/calendar-kinds';
import type { LegendMark } from '../planner/planner-legend';

interface CalendarLegendProps {
  kinds?: readonly CalendarKindInfo[];
  marks?: readonly LegendMark[];
  /** Only the box of each kind, without its icon. */
  plain?: boolean;
}

export function CalendarLegendList({ kinds = CALENDAR_KINDS, marks = [], plain = false, id, className }: CalendarLegendProps & { id?: string; className?: string }) {
  const { t } = useTranslation();
  return (
    <ul id={id} aria-label={t('booking.calendar.legend.title')} className={cn('flex-wrap items-center gap-x-4 gap-y-2 text-xs text-foreground/80', className)} data-testid="calendar-legend-list">
      {kinds.map(({ kind, icon: Icon, labelKey }) => (
        <li key={kind} className="inline-flex min-w-0 items-center gap-2">
          <span className={cn('host-calendar-swatch', `host-calendar-event--${kind}`)} data-plain={plain || undefined} aria-hidden="true">
            {plain ? null : <Icon />}
          </span>
          {t(labelKey)}
        </li>
      ))}
      {marks.map(({ id: markId, icon: Icon, labelKey }) => (
        <li key={markId} className="inline-flex min-w-0 items-center gap-2" data-mark={markId}>
          <Icon className="planner-mark size-4 shrink-0" data-mark={markId} aria-hidden="true" />
          {t(labelKey)}
        </li>
      ))}
    </ul>
  );
}

export function CalendarLegend({ kinds = CALENDAR_KINDS, marks }: CalendarLegendProps) {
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
      <CalendarLegendList id={listId} kinds={kinds} marks={marks} className={open ? 'flex' : 'hidden'} />
    </div>
  );
}

export function PlannerLegend({ kinds, marks }: CalendarLegendProps) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap items-center gap-x-[1.125rem] gap-y-2" data-testid="calendar-legend">
      <span className="planner-label" aria-hidden="true">{t('booking.calendar.legend.summary')}</span>
      <CalendarLegendList kinds={kinds} marks={marks} plain className="contents" />
    </div>
  );
}
