import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CalendarOff, Loader2 } from 'lucide-react';
import { useDetailDrawer } from '@/components/shared/detail-drawer/use-detail-drawer';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { Button } from '@/components/ui/button';
import { PROPERTIES_PATH, propertyTabPath } from '@/features/properties/properties-paths';
import { todayInRome } from '@/lib/stay-dates';
import { cn } from '@/lib/utils';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { FROM_TABLET_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { useHostCalendar } from '@/queries/use-host-calendar';
import { useStayTasks } from '@/queries/use-stay-journey';
import type { BookingListItem } from '@/types';
import type { HostCalendarItem } from '@/types/host-calendar.types';
import { TIMELINE_KINDS } from '../lib/calendar-kinds';
import type { DayLayer } from '../lib/day-layer';
import type { DaySelection } from '../lib/day-selection';
import { buildTimelineRows, drawerKindOf, timelineDays, timelineQuery } from '../lib/host-timeline';
import { CalendarActivityContext } from '../lib/calendar-activity-context';
import { CalendarLegend } from './calendar-legend';
import { DayLayerNotice } from './day-layer-notice';
import { HostTimeline } from './host-timeline';
import { stayDateOf } from '../lib/booking-price';
import { plannerBookingOrder, quickCounts, quickOf, type PlannerQuick, type PlannerView } from '../planner/planner-model';
import { setPlannerOrder } from '../planner/planner-order';
import { PlannerBar } from '../planner/planner-bar';
import { PLANNER_KINDS, PLANNER_MARKS } from '../planner/planner-legend';
import { useCollapsedGroups, usePlannerDensity } from '../planner/planner-prefs';
import { flattenTasks } from '@/features/stay-journey/stay-journey-model';
import { WorkspaceContext } from '@/contexts/workspace-context';
import { MoveToUnitDialog, type MovingStay } from '../workspace/move-to-unit-dialog';

// A channel or a calendar feed holds its stays on the unit it booked: only the stays entered in CasaZen are dragged; «Sposta» explains the others.
function dragsToAnotherUnit(item: HostCalendarItem): boolean {
  return item.type === 'Booking' && item.status === 'Confirmed' && !item.icalFeedId && (item.channel === undefined || item.channel === 'Direct' || item.channel === 'Manual');
}

const BOOKINGS_PATH = '/app/short-rent/bookings';

interface TimelineSectionProps {
  start: string;
  zoom: number;
  propertyId: string;
  focusId: string;
  photosByProperty?: ReadonlyMap<string, readonly string[]>;
  dayLayer?: DayLayer;
  dayLayerFailed?: boolean;
  onRetryDayLayer?: () => void;
  selection?: DaySelection | null;
  onPressDay?: (propertyId: string, day: string, shift: boolean, origin?: string) => void;
  onClearSelection?: () => void;
  legendInMenu?: boolean;
}

/**
 * The Timeline of every property (SR-02): reads `GET /api/calendar` for the days shown, draws the legend and the rows (with the price and the rules of each day when the page
 * has them), and opens the drawer of whatever is pressed. A failed read is an error with "Riprova", never an empty calendar; moving the window keeps the last one on screen
 * until the next arrives.
 */
export function TimelineSection({
  start,
  zoom,
  propertyId,
  focusId,
  photosByProperty,
  dayLayer,
  dayLayerFailed = false,
  onRetryDayLayer,
  selection,
  onPressDay,
  onClearSelection,
  legendInMenu = false,
}: TimelineSectionProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const drawer = useDetailDrawer();
  const gridRef = useRef<HTMLDivElement>(null);
  const sectionRef = useRef<HTMLDivElement>(null);
  const openedFocus = useRef('');
  const { flags } = useFeatureFlags();
  const plannerOn = flags.plannerCompact;
  const wideScreen = useMediaQuery(FROM_TABLET_QUERY);
  const [searchParams, setSearchParams] = useSearchParams();
  const quick = plannerOn ? quickOf(searchParams.get('quick')) : null;
  const groupId = plannerOn ? (searchParams.get('group') ?? '') : '';
  const [density, setDensity, densityChoice] = usePlannerDensity();
  const [collapsed, toggleGroup] = useCollapsedGroups();
  const [fullscreen, setFullscreen] = useState(false);

  const { data, isError, error, refetch, isPlaceholderData } = useHostCalendar(timelineQuery(start, zoom, propertyId));
  const today = data?.today ?? todayInRome();
  const days = useMemo(() => timelineDays(start, zoom), [start, zoom]);
  const agenda = useContext(CalendarActivityContext);
  const rows = useMemo(() => {
    if (!data) return [];
    const items = data.items.filter(item => item.type !== 'Service' || !agenda?.ids.has(item.id));
    const built = buildTimelineRows({ ...data, items }, start, zoom, today);
    return groupId ? built.filter((row) => row.property.groupId === groupId) : built;
  }, [data, start, zoom, today, agenda, groupId]);

  const period = useMemo(() => ({ from: start, to: days[days.length - 1] ?? start }), [start, days]);
  const alertsRead = useStayTasks({ from: period.from, to: period.to, who: 'all', propertyId: propertyId || undefined }, plannerOn && flags.stayJourney);
  const alertTasks = useMemo(() => (alertsRead.data?.days ? flattenTasks(alertsRead.data) : []), [alertsRead.data]);
  const setPlannerQuery = useCallback(
    (changes: Record<string, string | null>) =>
      setSearchParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          for (const [key, value] of Object.entries(changes)) {
            if (value) next.set(key, value);
            else next.delete(key);
          }
          return next;
        },
        { replace: true },
      ),
    [setSearchParams],
  );
  const workspace = useContext(WorkspaceContext);
  const canMove = plannerOn && flags.plannerDragMove && wideScreen && (workspace?.hasPermission('short-rent', 'booking.write') ?? false);
  const [moving, setMoving] = useState<{ stay: MovingStay; targetId: string } | null>(null);
  const move = useMemo(() => (canMove ? {
    canDrag: dragsToAnotherUnit,
    onDrop: (item: HostCalendarItem, propertyId: string) => setMoving({
      stay: { bookingId: item.id, guestName: item.type === 'Booking' ? item.guestName ?? '' : '', checkIn: item.from, checkOut: item.to, fromPropertyId: item.propertyId },
      targetId: propertyId,
    }),
  } : undefined), [canMove]);
  const planner = useMemo<PlannerView | undefined>(
    () => (plannerOn ? { density, groups: data?.groups ?? [], collapsed, onToggleGroup: toggleGroup, quick, today, move } : undefined),
    [plannerOn, density, data?.groups, collapsed, toggleGroup, quick, today, move],
  );

  useEffect(() => {
    if (!plannerOn) return;
    setPlannerOrder(plannerBookingOrder(rows, data?.groups ?? [], collapsed));
  }, [plannerOn, rows, data?.groups, collapsed]);
  useEffect(() => (plannerOn ? () => setPlannerOrder([]) : undefined), [plannerOn]);

  useEffect(() => {
    if (!plannerOn) return;
    const sync = () => setFullscreen(document.fullscreenElement === sectionRef.current && sectionRef.current !== null);
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, [plannerOn]);

  const toggleFullscreen = useCallback(() => {
    const element = sectionRef.current;
    if (!element) return;
    if (document.fullscreenElement) void document.exitFullscreen?.();
    else if (element.requestFullscreen) void element.requestFullscreen().catch(() => undefined);
  }, []);

  const pickBooking = useCallback(
    (booking: BookingListItem) => setPlannerQuery({ from: stayDateOf(booking.checkInDate), focus: booking.id, group: null, quick: null }),
    [setPlannerQuery],
  );

  const handleOpen = useCallback(
    (item: HostCalendarItem, opener: HTMLElement) => {
      if (!drawer.open(drawerKindOf(item), item.id, { opener }) && item.type === 'Booking') navigate(`${BOOKINGS_PATH}/${item.id}`);
    },
    [drawer, navigate],
  );

  const focusItem = useMemo(() => (focusId ? data?.items.find((item) => item.id === focusId) : undefined), [data, focusId]);
  useEffect(() => {
    if (!focusItem || isPlaceholderData) return;
    const element = Array.from(gridRef.current?.querySelectorAll<HTMLElement>('[data-item-id]') ?? []).find((candidate) => candidate.dataset.itemId === focusItem.id);
    element?.scrollIntoView?.({ block: 'nearest', inline: 'center' });
    if (openedFocus.current === focusItem.id) return;
    openedFocus.current = focusItem.id;
    drawer.open(drawerKindOf(focusItem), focusItem.id, { opener: element });
  }, [focusItem, isPlaceholderData, drawer]);

  if (isError && !data) {
    return <ErrorState title={t('booking.calendar.loadError')} error={error} onRetry={() => void refetch()} />;
  }

  if (!data) {
    return (
      <div
        role="status"
        aria-busy="true"
        className="flex min-h-[28rem] flex-1 items-center justify-center gap-2 rounded-xl border bg-card text-sm text-foreground/70"
      >
        <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
        {t('booking.calendar.loading')}
      </div>
    );
  }

  if (data.properties.length === 0) {
    return (
      <div className="flex min-h-[28rem] flex-1 items-center justify-center rounded-xl border bg-card">
        <EmptyState
          icon={CalendarOff}
          title={t('booking.calendar.noProperties')}
          description={t('booking.calendar.noPropertiesHint')}
          action={{ label: t('booking.calendar.goToProperties'), href: '/app/short-rent/properties' }}
        />
      </div>
    );
  }

  const connectHref = data.properties.length === 1 ? propertyTabPath(data.properties[0].id, 'ical') : PROPERTIES_PATH;

  return (
    <div
      ref={sectionRef}
      className={cn('flex flex-col gap-3', fullscreen && 'overflow-auto bg-background p-4')}
      data-testid="calendar-timeline"
    >
      {planner ? (
        <PlannerBar
          groups={planner.groups}
          groupId={groupId}
          onGroupChange={(next) => setPlannerQuery({ group: next || null })}
          propertyCount={data.properties.length}
          quick={quick}
          quickCounts={quickCounts(data.items, today)}
          onQuickChange={(next: PlannerQuick | null) => setPlannerQuery({ quick: next })}
          alerts={flags.stayJourney ? (alertsRead.data?.counts.all ?? null) : null}
          alertTasks={alertTasks}
          period={period}
          density={density}
          onDensityChange={setDensity}
          densityChoice={densityChoice}
          fullscreen={fullscreen}
          onToggleFullscreen={toggleFullscreen}
          onPickBooking={pickBooking}
          phone={!wideScreen}
        />
      ) : null}
      {data.propertiesTotal > data.properties.length ? (
        <p className="text-sm text-foreground/70" data-testid="timeline-cut">
          {t('booking.calendar.timeline.shown', { shown: data.properties.length, total: data.propertiesTotal })}
        </p>
      ) : null}
      {dayLayerFailed && onRetryDayLayer ? <DayLayerNotice onRetry={onRetryDayLayer} /> : null}
      <div ref={gridRef} data-guide="planner">
        <HostTimeline
          planner={planner}
          rows={rows}
          photosByProperty={photosByProperty}
          days={days}
          today={today}
          focusId={focusId}
          busy={isPlaceholderData}
          onOpen={handleOpen}
          dayLayer={dayLayer}
          selection={selection}
          onPressDay={onPressDay}
          onClearSelection={onClearSelection}
        />
      </div>
      {data.items.length === 0 && !agenda?.day ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card px-4 py-3 text-sm" data-testid="timeline-empty">
          <p className="min-w-0 text-foreground/80">{t('booking.calendar.timeline.nothing')}</p>
          <Button asChild variant="outline" className="h-auto min-h-11 whitespace-normal py-2">
            <Link to={connectHref}>{t('booking.calendar.timeline.connect')}</Link>
          </Button>
        </div>
      ) : null}
      {moving ? (
        <MoveToUnitDialog key={`${moving.stay.bookingId}-${moving.targetId}`} stay={moving.stay} targetId={moving.targetId} open
          onOpenChange={(open) => { if (!open) setMoving(null); }} />
      ) : null}
      {legendInMenu ? null : planner ? <CalendarLegend kinds={PLANNER_KINDS} marks={PLANNER_MARKS} /> : <CalendarLegend kinds={TIMELINE_KINDS} />}
    </div>
  );
}
