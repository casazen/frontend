import { useCallback, useContext, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import type { PageHeaderMenuItem } from '@/components/layout/page-header-actions';
import { EmptyState } from '@/components/shared/empty-state';
import { useDetailDrawer } from '@/components/shared/detail-drawer/use-detail-drawer';
import { ErrorState } from '@/components/shared/error-state';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { BulkChangeWizard } from './calendar-bulk-page';
import { BlockDetails } from './components/block-details';
import { BookingCalendar } from './components/booking-calendar';
import { CalendarChangeStatus } from './components/calendar-change-status';
import { CalendarActivityLayer } from './components/calendar-activities';
import { CalendarToolbar } from './components/calendar-toolbar';
import { DayLayerNotice } from './components/day-layer-notice';
import { DayPanel } from './components/day-panel';
import { TimelineSection } from './components/timeline-section';
import { useBooking, useBookingCalendar } from '@/queries/use-bookings';
import { useUnreadMessagesByBooking } from '@/queries/use-booking-messages';
import { UnreadMessagesContext } from './lib/unread-messages-context';
import { useProperties } from '@/queries/use-properties';
import { CalendarDays, CalendarOff, CalendarRange, ChevronLeft, Info, List, Loader2, Plus } from 'lucide-react';
import { WorkspaceContext } from '@/contexts/workspace-context';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { FROM_TABLET_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import type { SlotInfo } from 'react-big-calendar';
import { toStayDate, todayInRome } from '@/lib/stay-dates';
import { PlannerViews } from './planner/planner-views';
import { cn } from '@/lib/utils';
import { stayDateOf } from './lib/booking-price';
import { clearSelection, pressDay, selectionOfDays, startSelection, type DaySelection } from './lib/day-selection';
import {
  hostCalendarRange,
  toHostCalendarEvents,
  type HostCalendarBlockEvent,
  type HostCalendarEvent,
  type HostCalendarView,
} from './lib/host-calendar';
import {
  plannerQuery,
  PLANNER_ZOOM,
  parseCalendarView,
  parseTimelineZoom,
  resolveCalendarAnchor,
  timelineQuery,
  type CalendarPageView,
  type TimelineZoom,
} from './lib/host-timeline';
import { useDayLayer } from './lib/use-day-layer';
import { PlannerHeader, PlannerPhoneActions, PlannerPhoneHeader } from './planner/planner-header';
import { PlannerPhoneViews, PlannerViewsToolbar, type PlannerPeriodState, type PlannerPropertyChoice } from './planner/planner-period';
import type { PlannerPhoneSheetName } from './planner/planner-phone-sheet';

const BOOKINGS_PATH = '/app/short-rent/bookings';
const CALENDAR_PATH = '/app/short-rent/bookings/calendar';
const BULK_PATH = `${CALENDAR_PATH}/bulk`;
const NO_UNREAD: ReadonlyMap<string, number> = new Map();

/**
 * The calendar of the host (SR-02): the Timeline of every property, or the month, the week and the day of one. What is shown is
 * in the address, so that a link (from the Home, from a property) lands on the right place and Back goes where it should:
 * `?view=timeline|month|week|day`, `?zoom=7|14|30` (Timeline), `?from=` (first day of the Timeline, or the day the month, week or
 * day is around), `?propertyId=` and `?focus=` (an item to bring into view). Without a view a screen with room opens the Timeline
 * and a phone the month; with the planner a phone opens the Timeline too.
 */
export function CalendarPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const detailDrawer = useDetailDrawer();
  const wideScreen = useMediaQuery(FROM_TABLET_QUERY);
  const { data: properties, isLoading: propertiesLoading } = useProperties({ mode: 'short' });
  const propertyList = Array.isArray(properties) ? properties : [];
  const photosByProperty = useMemo(
    () => new Map((Array.isArray(properties) ? properties : []).map((property) => [property.id, property.photoUrls] as const)),
    [properties],
  );
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);
  const workspace = useContext(WorkspaceContext);
  const canWriteBookings = workspace?.hasPermission('short-rent', 'booking.write') ?? false;
  const canWriteProperty = workspace?.hasPermission('short-rent', 'property.write') ?? false;
  const canReadProperty = workspace?.hasPermission('short-rent', 'property.read') ?? false;
  const { flags } = useFeatureFlags();
  const connectorOn = flags.octorateConnector;
  const unreadMessages = useUnreadMessagesByBooking(workspace?.hasPermission('short-rent', 'booking.read') ?? false);
  const openPrice = searchParams.get('night');
  const [selection, setSelection] = useState<DaySelection | null>(() =>
    openPrice ? startSelection(searchParams.get('propertyId') ?? '', openPrice) : null,
  );
  const [focusPanel, setFocusPanel] = useState(false);

  const plannerPhone = flags.plannerCompact && !wideScreen;
  const plannerWide = flags.plannerCompact && wideScreen;
  const [phoneSheet, setPhoneSheet] = useState<PlannerPhoneSheetName | null>(null);
  const view = parseCalendarView(searchParams.get('view'), wideScreen || flags.plannerCompact);
  const zoom = parseTimelineZoom(searchParams.get('zoom'), flags.plannerCompact ? PLANNER_ZOOM : undefined);
  const focusId = searchParams.get('focus') ?? '';
  const askedDay = searchParams.get('from');
  // A link may name only the booking: the calendar opens on its arrival, or its bar would be out of the days on view.
  const focused = useBooking(focusId, { enabled: focusId !== '' && !askedDay });
  const anchor = resolveCalendarAnchor(askedDay ?? (focused.data ? stayDateOf(focused.data.checkInDate) : null), view, todayInRome());
  const requestedPropertyId = searchParams.get('propertyId') ?? '';
  const requestedProperty = propertyList.some((property) => property.id === requestedPropertyId) ? requestedPropertyId : '';
  // The Timeline shows every property unless one is asked for; the month, the week and the day show one (the first by default), or every one with the planner.
  const activePropertyId = requestedProperty || (view === 'timeline' || flags.plannerCompact ? '' : (propertyList[0]?.id ?? ''));
  const startPropertyId = activePropertyId || propertyList[0]?.id || '';
  const activeProperty = propertyList.find((property) => property.id === activePropertyId);

  const setQuery = useCallback(
    (changes: Record<string, string | null>) => {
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
      );
    },
    [setSearchParams],
  );

  const monthRange = useMemo(() => (view === 'timeline' ? null : hostCalendarRange(view, anchor)), [view, anchor]);
  const {
    data: calendarResponse,
    isLoading: calendarLoading,
    isError,
    error,
    refetch,
  } = useBookingCalendar(
    monthRange && activePropertyId && !flags.plannerCompact ? { propertyId: activePropertyId, startDate: monthRange.startDate, endDate: monthRange.endDate } : undefined,
  );

  const daysQuery = useMemo(
    () =>
      view === 'timeline'
        ? timelineQuery(anchor, zoom, activePropertyId)
        : flags.plannerCompact
          ? plannerQuery(view, anchor, zoom, activePropertyId)
        : monthRange && activePropertyId
          ? { from: monthRange.startDate, to: monthRange.endDate, propertyId: activePropertyId }
          : undefined,
    [view, anchor, zoom, activePropertyId, monthRange, flags.plannerCompact],
  );
  const dayRead = useDayLayer(daysQuery, canReadProperty);

  const events = useMemo(() => toHostCalendarEvents(calendarResponse?.items ?? []), [calendarResponse]);
  const selectedBlock = events.find(
    (event): event is HostCalendarBlockEvent => event.kind === 'block' && event.id === selectedBlockId,
  );

  const handleSelectEvent = useCallback(
    (event: HostCalendarEvent) => {
      if (event.kind === 'booking') {
        if (!detailDrawer.open('booking', event.id)) navigate(`${BOOKINGS_PATH}/${event.id}`);
      } else {
        setSelection(clearSelection());
        setSelectedBlockId(event.id);
      }
    },
    [detailDrawer, navigate],
  );

  const handleDateChange = useCallback(
    (date: string) => {
      if (!date) return;
      const isToday = date === resolveCalendarAnchor(null, view, todayInRome());
      setQuery(isToday ? { from: null, focus: null } : { from: date });
    },
    [setQuery, view],
  );

  const handleMonthView = useCallback((next: HostCalendarView) => setQuery({ view: next }), [setQuery]);

  const handleSelectSlot = useCallback(
    (slot: SlotInfo) => {
      const next = selectionOfDays(activePropertyId, (slot.slots.length > 0 ? slot.slots : [slot.start]).map(toStayDate));
      if (!next) return;
      setSelectedBlockId(null);
      setFocusPanel(false);
      setSelection(next);
    },
    [activePropertyId],
  );

  const handlePressDay = useCallback((propertyId: string, day: string, shift: boolean, origin?: string) => {
    setSelectedBlockId(null);
    setFocusPanel(false);
    setSelection((previous) => pressDay(previous, propertyId, day, shift, origin));
  }, []);
  const inspectNight = useCallback((propertyId: string, day: string) => {
    setSelectedBlockId(null);
    setFocusPanel(false);
    setSelection(startSelection(propertyId, day));
  }, []);
  const handleClearSelection = useCallback(() => {
    setSelection(clearSelection());
    if (openPrice) setQuery({ night: null });
  }, [openPrice, setQuery]);

  const canInspect = canWriteProperty || canReadProperty;
  const selectedProperty = propertyList.find((item) => item.id === selection?.propertyId);
  const canEditDays = canWriteProperty && propertyList.length > 0;
  const openManualBlock = () => {
    setSelectedBlockId(null);
    setFocusPanel(true);
    setSelection(startSelection(startPropertyId, todayInRome()));
  };
  const listView: PageHeaderMenuItem = { label: t('booking.calendar.listView'), icon: List, to: BOOKINGS_PATH };
  const manualBlockItem: PageHeaderMenuItem = { label: t('booking.calendar.manualBlock.action'), icon: CalendarOff, onClick: openManualBlock, testId: 'manual-block-open' };
  // With the planner «Cambia più giorni» is a wide panel above it (`?panel=bulk`), so the calendar stays behind and shows what was applied.
  const bulkInPanel = flags.plannerCompact && canEditDays;
  const bulkOpen = bulkInPanel && searchParams.get('panel') === 'bulk';
  const openBulk = () => setSearchParams((previous) => {
    const next = new URLSearchParams(previous);
    next.set('panel', 'bulk');
    return next;
  });
  const closeBulk = () => setQuery({ panel: null });
  const bulkExit = (() => {
    const next = new URLSearchParams(searchParams);
    next.delete('panel');
    const query = next.toString();
    return query ? `${CALENDAR_PATH}?${query}` : CALENDAR_PATH;
  })();
  const bulkItem: PageHeaderMenuItem = bulkInPanel
    ? { label: t('booking.calendar.bulk.open'), icon: CalendarRange, onClick: openBulk, testId: 'calendar-bulk-open' }
    : { label: t('booking.calendar.bulk.open'), icon: CalendarRange, to: BULK_PATH, testId: 'calendar-bulk-open' };
  const legendItem: PageHeaderMenuItem = { label: t('booking.calendar.legend.summary'), icon: Info, onClick: () => setPhoneSheet('alerts'), testId: 'planner-legend-open' };
  // On a phone the two buttons would take a row of their own and push the calendar under the fold, so there they are in "⋯".
  const phoneEditItems: PageHeaderMenuItem[] = !canEditDays ? [] : [manualBlockItem, bulkItem];
  const showPeriod = view === 'timeline' || !isError;
  const headerMenu: PageHeaderMenuItem[] = !wideScreen && phoneEditItems.length > 0 ? [...phoneEditItems, { separator: true }, listView] : [listView];
  const createHref = canWriteBookings && propertyList.length > 0 ? `${BOOKINGS_PATH}/create` : undefined;
  const blockDates = canEditDays ? openManualBlock : undefined;
  const changeProperty = (propertyId: string) => {
    setSelectedBlockId(null);
    setSelection(clearSelection());
    setQuery({ propertyId: propertyId || null });
  };
  const periodControls: PlannerPeriodState = {
    view,
    zoom,
    date: anchor,
    onViewChange: (next) => setQuery({ view: next }),
    onZoomChange: (next) => setQuery({ zoom: String(next), view: 'timeline' }),
    onDateChange: handleDateChange,
  };
  const propertyChoice: PlannerPropertyChoice = { properties: propertyList, propertyId: activePropertyId, onPropertyChange: changeProperty };

  return (
    <UnreadMessagesContext.Provider value={unreadMessages.data ?? NO_UNREAD}>
    <AppShell>
      {/* The panel of the days is a sheet fixed to the right edge (28 rem, no dark layer): where the screen has the room (from 80 rem) the page leaves that space to it, so that the days of
          the calendar stay in view and in reach for the next click; below that the panel covers the right of the calendar and the days under it are reached with the keyboard or by closing it. */}
      <div
        className={cn('flex min-h-0 flex-1 flex-col gap-4', flags.plannerCompact && 'gap-3 md:gap-5 planner-body', selection && canInspect && 'xl:pr-[27.5rem]')}
        data-testid="calendar-page-body"
        data-panel-open={selection && canInspect ? 'true' : undefined}
      >
        {plannerWide ? (
          <PlannerHeader
            view={view}
            onViewChange={periodControls.onViewChange}
            listHref={BOOKINGS_PATH}
            createHref={createHref}
            onBlockDates={blockDates}
            onBulkChange={canEditDays ? openBulk : undefined}
          />
        ) : plannerPhone ? (
          <PlannerPhoneHeader onSearch={() => setPhoneSheet('filters')} />
        ) : (
          <PageHeader
            title={flags.unifiedNavigation ? t('planner.pageTitle') : t('booking.calendar.pageTitle')}
            crumbs="auto"
            primary={
              canWriteBookings && propertyList.length > 0
                ? { label: t('booking.list.newBooking'), icon: Plus, to: `${BOOKINGS_PATH}/create`, testId: 'calendar-new-booking' }
                : undefined
            }
            secondary={headerMenu}
            mobilePrimary="none"
            action={
              canEditDays && wideScreen ? (
                <div className="flex flex-wrap items-center gap-2">
                  <Button variant="outline" onClick={openManualBlock} data-testid="manual-block-open">
                    <CalendarOff className="mr-2 h-4 w-4" aria-hidden="true" />
                    {t('booking.calendar.manualBlock.action')}
                  </Button>
                  <Button asChild variant="outline">
                    <Link to={BULK_PATH} data-testid="calendar-bulk-open">
                      <CalendarRange className="mr-2 h-4 w-4" aria-hidden="true" />
                      {t('booking.calendar.bulk.open')}
                    </Link>
                  </Button>
                </div>
              ) : undefined
            }
          />
        )}

        {propertiesLoading ? (
          <div
            role="status"
            aria-busy="true"
            className="flex min-h-[28rem] flex-1 items-center justify-center gap-2 rounded-xl border bg-card text-sm text-foreground/70"
          >
            <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
            {t('booking.calendar.loading')}
          </div>
        ) : propertyList.length === 0 ? (
          <div className="flex min-h-[28rem] flex-1 items-center justify-center rounded-xl border bg-card">
            <EmptyState
              icon={CalendarDays}
              title={t('booking.calendar.noProperties')}
              description={t('booking.calendar.noPropertiesHint')}
              action={{ label: t('booking.calendar.goToProperties'), href: '/app/short-rent/properties' }}
            />
          </div>
        ) : (
          <>
            {canReadProperty && connectorOn ? (
              <CalendarChangeStatus propertyName={(id) => propertyList.find((property) => property.id === id)?.name ?? ''} canRetry={canWriteProperty} />
            ) : null}
            {!flags.plannerCompact ? (
              <CalendarToolbar
                properties={propertyList}
                propertyId={activePropertyId}
                onPropertyChange={changeProperty}
                view={view}
                zoom={zoom}
                date={anchor}
                onViewChange={(next: CalendarPageView) => setQuery({ view: next })}
                onZoomChange={(next: TimelineZoom) => setQuery({ zoom: String(next) })}
                onDateChange={handleDateChange}
                showPeriod={showPeriod}
              />
            ) : view === 'timeline' ? null : plannerPhone ? (
              <PlannerPhoneViews state={periodControls} choice={propertyChoice} open={phoneSheet === 'filters'} onOpenChange={(open) => setPhoneSheet(open ? 'filters' : null)} />
            ) : (
              <PlannerViewsToolbar state={periodControls} choice={propertyChoice} />
            )}

            <CalendarActivityLayer
              enabled={canReadProperty && (view === 'timeline' || !isError)}
              query={daysQuery}
              properties={propertyList}
              focusId={focusId}
              inRows={flags.plannerCompact && view === 'timeline'}
            >
            {view === 'timeline' ? (
              <TimelineSection
                start={anchor}
                zoom={zoom}
                propertyId={activePropertyId}
                focusId={focusId}
                photosByProperty={photosByProperty}
                dayLayer={dayRead.layer}
                dayLayerFailed={dayRead.failed}
                onRetryDayLayer={dayRead.retry}
                selection={selection}
                onPressDay={canWriteProperty ? handlePressDay : canReadProperty ? inspectNight : undefined}
                onClearSelection={handleClearSelection}
                legendInMenu={plannerPhone}
                periodControls={periodControls}
                propertyChoice={propertyChoice}
                phoneSheet={phoneSheet}
                onPhoneSheetChange={setPhoneSheet}
              />
            ) : flags.plannerCompact ? (
              <>
                {dayRead.failed ? <DayLayerNotice onRetry={dayRead.retry} /> : null}
                <PlannerViews
                  view={view}
                  date={anchor}
                  phone={plannerPhone}
                  property={activeProperty}
                  dayLayer={activePropertyId ? dayRead.layer?.get(activePropertyId) : undefined}
                  selection={selection}
                  onPressDay={canWriteProperty ? handlePressDay : canReadProperty ? inspectNight : undefined}
                  onClearSelection={handleClearSelection}
                  onOpenDay={(day) => setQuery({ view: 'day', from: day })}
                />
              </>
            ) : isError ? (
              <ErrorState title={t('booking.calendar.loadError')} error={error} onRetry={() => void refetch()} />
            ) : (
              <>
                {selectedBlock && (
                  <BlockDetails
                    key={selectedBlock.id}
                    block={selectedBlock}
                    propertyId={activePropertyId}
                    onClose={() => setSelectedBlockId(null)}
                    canWrite={canWriteBookings}
                    canWriteProperty={canWriteProperty}
                    onBlockDeleted={() => setSelectedBlockId(null)}
                    onStayCreated={(booking) => {
                      setSelectedBlockId(null);
                      navigate(`${BOOKINGS_PATH}/${booking.id}?tab=guest`);
                    }}
                  />
                )}
                {dayRead.failed ? <DayLayerNotice onRetry={dayRead.retry} /> : null}
                <BookingCalendar
                  events={calendarLoading ? [] : events}
                  date={anchor}
                  view={view}
                  onNavigate={handleDateChange}
                  onView={handleMonthView}
                  onSelectEvent={handleSelectEvent}
                  onSelectSlot={canWriteProperty ? handleSelectSlot : canReadProperty ? (slot) => inspectNight(activePropertyId, toStayDate(slot.start)) : undefined}
                  loading={calendarLoading}
                  property={activeProperty}
                  dayLayer={activePropertyId ? dayRead.layer?.get(activePropertyId) : undefined}
                  selection={selection}
                  onPressDay={canWriteProperty ? handlePressDay : canReadProperty ? inspectNight : undefined}
                  onClearSelection={handleClearSelection}
                />
              </>
            )}
            </CalendarActivityLayer>
          </>
        )}
        {plannerPhone && !propertiesLoading ? (
          <PlannerPhoneActions
            createHref={createHref}
            onBlockDates={blockDates}
            more={[...(canEditDays ? [bulkItem] : []), ...(view === 'timeline' ? [legendItem] : []), listView]}
          />
        ) : null}
      </div>
      {selection && canInspect && selectedProperty ? (
        <DayPanel
          showAvailability={canWriteBookings && canReadProperty}
          selection={selection}
          choice={focusPanel && flags.plannerCompact ? { ...propertyChoice, propertyId: selection.propertyId, onPropertyChange: (propertyId) => setSelection({ ...selection, propertyId }) } : undefined}
          propertyName={selectedProperty?.name ?? ''}
          rates={selectedProperty}
          initialPrice={openPrice === selection.from}
          readOnly={!canWriteProperty}
          layer={dayRead.layer?.get(selection.propertyId)}
          today={todayInRome()}
          onClose={handleClearSelection}
          moveFocus={focusPanel}
        />
      ) : null}
      {bulkInPanel ? (
        <Sheet open={bulkOpen} onOpenChange={(open) => { if (!open) closeBulk(); }}>
          <SheetContent side="right" aria-describedby={undefined} className="planner-panel planner-bulk w-full max-w-none gap-0 sm:max-w-[45rem]" data-testid="calendar-bulk-panel">
            <SheetHeader className="planner-panel__head">
              <Button type="button" variant="ghost" size="icon" className="planner-bulk__back size-11 md:hidden" aria-label={t('planner.bulk.back')} onClick={closeBulk} data-testid="calendar-bulk-back">
                <ChevronLeft className="size-5.5" aria-hidden="true" />
              </Button>
              <p className="planner-label max-md:hidden" aria-hidden="true">{t('planner.bulk.crumb')}</p>
              <SheetTitle>{t('booking.calendar.bulk.title')}</SheetTitle>
              <p className="text-[0.8125rem] text-muted-foreground max-md:hidden">{t('planner.bulk.description')}</p>
            </SheetHeader>
            <div className="min-h-0 flex-1 overflow-y-auto">
              {bulkOpen ? <BulkChangeWizard exitTo={bulkExit} /> : null}
            </div>
          </SheetContent>
        </Sheet>
      ) : null}
    </AppShell>
    </UnreadMessagesContext.Provider>
  );
}
