import { useContext, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CalendarRange, X } from 'lucide-react';
import { PlainSection } from '@/components/shared/calm';
import { ErrorState } from '@/components/shared/error-state';
import { Button } from '@/components/ui/button';
import { HOME_ACTION } from './home-action';
import { SkeletonCard } from '@/components/ui/skeleton';
import { ActivityIcon } from '@/features/bookings/components/calendar-activities';
import { HostTimeline } from '@/features/bookings/components/host-timeline';
import { CalendarActivityContext } from '@/features/bookings/lib/calendar-activity-context';
import { buildTimelineRows, timelineDays } from '@/features/bookings/lib/host-timeline';
import type { PlannerView } from '@/features/bookings/planner/planner-model';
import type { CalendarActivity } from '@/features/bookings/use-calendar-activities';
import { formatStayDate } from '@/lib/stay-dates';
import type { HostCalendarItem, HostCalendarResponse } from '@/types/host-calendar.types';
import { plannerHrefOf } from '../lib/work-model';

import './home-week.css';

export const WEEK_DAYS = 7;
const LEGEND: readonly CalendarActivity['kind'][] = ['cleaning', 'identity', 'payment', 'alloggiati', 'approval', 'maintenance', 'guest'];
const NO_GROUPS = new Set<string>();

interface HomeWeekProps {
  start: string;
  calendar: { data?: HostCalendarResponse; isError: boolean; error: unknown; refetch: () => unknown; isPlaceholderData: boolean };
  highlight: { propertyId?: string | null; bookingId?: string | null };
  selectedLabel?: string;
  onClear: () => void;
  onPickItem: (item: HostCalendarItem) => void;
}

/**
 * The Planner's own Timeline on the next seven days, to read only: no drag, no nights to select, no new stay. Choosing a bar selects its
 * booking on the Cruscotto instead of opening the Planner's editor.
 */
export function HomeWeek({ start, calendar, highlight, selectedLabel, onClear, onPickItem }: HomeWeekProps) {
  const { t, i18n } = useTranslation();
  const agenda = useContext(CalendarActivityContext);
  const [showAll, setShowAll] = useState(false);
  const days = useMemo(() => timelineDays(start, WEEK_DAYS), [start]);
  const { data } = calendar;
  const { busyProperties, kinds } = useMemo(() => {
    const ids = new Set<string>();
    const kinds = new Set<CalendarActivity['kind']>();
    for (const list of agenda?.byDay.values() ?? []) {
      for (const activity of list) {
        ids.add(activity.propertyId);
        kinds.add(activity.kind);
      }
    }
    return { busyProperties: ids, kinds };
  }, [agenda]);
  const allRows = useMemo(() => {
    if (!data) return [];
    const items = data.items.filter((item) => item.type !== 'Service' || !agenda?.ids.has(item.id));
    return buildTimelineRows({ ...data, items }, start, WEEK_DAYS, data.today);
  }, [data, start, agenda]);
  const rows = showAll ? allRows : allRows.filter((row) => row.bars.length > 0 || row.chips.length > 0 || busyProperties.has(row.property.id));
  const planner = useMemo<PlannerView>(
    () => ({ density: 'comfortable', groups: [], collapsed: NO_GROUPS, onToggleGroup: () => undefined, quick: null, today: data?.today ?? start }),
    [data?.today, start],
  );
  const range = `${formatStayDate(days[0], i18n.language, { weekday: 'short', day: 'numeric' })} – ${formatStayDate(days[days.length - 1], i18n.language, { weekday: 'short', day: 'numeric', month: 'long' })}`;

  return (
    <PlainSection title={t('dashboard.week.title')} data-testid="home-week">
      <div className="home-week overflow-hidden rounded-md border bg-card">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b px-3 py-2 sm:px-4">
          <span className="text-sm text-muted-foreground">{range}</span>
          {selectedLabel ? (
            <span className="inline-flex min-h-9 items-center gap-1 rounded-full border border-primary bg-primary-soft ps-3 text-xs font-semibold" data-testid="home-week-selected">
              {t('dashboard.week.selected', { label: selectedLabel })}
              <button type="button" className="grid size-9 place-items-center rounded-full focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:size-11"
                aria-label={t('dashboard.week.clear')} onClick={onClear}>
                <X aria-hidden="true" className="size-4" />
              </button>
            </span>
          ) : null}
          <label className="sm:ms-auto inline-flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" className="size-4 accent-(--ink-700)" checked={showAll} onChange={(event) => setShowAll(event.target.checked)} />
            {t('dashboard.week.showAll')}
          </label>
          <Button asChild variant="outline" size="sm" className={`${HOME_ACTION} max-sm:w-full`}>
            <Link to={plannerHrefOf(start)}><CalendarRange aria-hidden="true" className="size-4" />{t('dashboard.queues.openPlanner')}</Link>
          </Button>
        </div>
        {calendar.isError && !data ? (
          <div className="p-4"><ErrorState title={t('booking.calendar.loadError')} error={calendar.error} onRetry={() => void calendar.refetch()} /></div>
        ) : !data ? (
          <div className="p-4"><SkeletonCard lines={3} /></div>
        ) : rows.length === 0 ? (
          <p role="status" className="px-4 py-5 text-sm text-muted-foreground">{t('dashboard.week.empty')}</p>
        ) : (
          <HostTimeline
            planner={planner}
            rows={rows}
            days={days}
            today={data.today}
            focusId={highlight.bookingId ?? ''}
            highlightPropertyId={highlight.propertyId ?? undefined}
            busy={calendar.isPlaceholderData}
            onOpen={(item) => onPickItem(item)}
          />
        )}
        {kinds.size > 0 && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t px-3 py-2 text-xs text-muted-foreground sm:px-4" data-testid="home-week-legend">
            {LEGEND.filter(kind => kinds.has(kind)).map((kind) => (
              <span key={kind} className="inline-flex items-center gap-1.5"><ActivityIcon kind={kind} />{t(`calendarAgenda.${kind}`)}</span>
            ))}
            <span>{t('dashboard.week.legendNote')}</span>
          </div>
        )}
      </div>
    </PlainSection>
  );
}
