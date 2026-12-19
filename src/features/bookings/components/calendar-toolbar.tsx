import { ChevronLeft, ChevronRight, List } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Segmented } from '@/components/ui/segmented';
import { Select } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { isStayDate, todayInRome } from '@/lib/stay-dates';
import { hostCalendarLabel, shiftHostCalendarDate } from '../lib/host-calendar';
import {
  CALENDAR_PAGE_VIEWS,
  TIMELINE_ZOOMS,
  resolveCalendarAnchor,
  shiftTimelineStart,
  timelineLabel,
  type CalendarPageView,
  type TimelineZoom,
} from '../lib/host-timeline';

interface CalendarToolbarProps {
  properties: readonly { id: string; name: string }[];
  propertyId: string;
  onPropertyChange: (propertyId: string) => void;
  view: CalendarPageView;
  zoom: TimelineZoom;
  date: string;
  onViewChange: (view: CalendarPageView) => void;
  onZoomChange: (zoom: TimelineZoom) => void;
  onDateChange: (date: string) => void;
  showPeriod: boolean;
  viewSelect?: boolean;
  planner?: boolean;
  listHref?: string;
}

export function CalendarToolbar({
  properties,
  propertyId,
  onPropertyChange,
  view,
  zoom,
  date,
  onViewChange,
  onZoomChange,
  onDateChange,
  showPeriod,
  viewSelect = false,
  planner = false,
  listHref,
}: CalendarToolbarProps) {
  const { t, i18n } = useTranslation();
  const timeline = view === 'timeline';
  const viewLabel = (value: CalendarPageView) => t(planner && value === 'timeline' ? 'planner.view.timeline' : `booking.calendar.toolbar.${value}`);

  const shift = (direction: -1 | 1) =>
    onDateChange(timeline ? shiftTimelineStart(date, zoom, direction) : shiftHostCalendarDate(view, date, direction));

  return (
    <div role="group" aria-label={t('booking.calendar.filters.label')} className="flex flex-wrap items-center gap-x-5 gap-y-2" data-testid="calendar-filters">
      <div className="relative w-full min-w-0 sm:w-56">
        <label htmlFor="calendar-property" className="sr-only">
          {t('booking.calendar.property')}
        </label>
        <Select
          id="calendar-property"
          value={propertyId}
          className="font-medium"
          onChange={(event) => onPropertyChange(event.target.value)}
        >
          {timeline ? <option value="">{t('booking.calendar.timeline.allProperties')}</option> : null}
          {properties.map((property) => (
            <option key={property.id} value={property.id}>
              {property.name}
            </option>
          ))}
        </Select>
      </div>

      {showPeriod && (
        <>
          {viewSelect ? (
            <label className="flex min-w-0 items-center gap-2 text-sm font-medium">
              <span>{t('booking.calendar.filters.view')}</span>
              <Select value={view} className="min-h-11 w-auto" onChange={(event) => onViewChange(event.target.value as CalendarPageView)} data-testid="calendar-view-select">
                {CALENDAR_PAGE_VIEWS.map((value) => (
                  <option key={value} value={value}>{viewLabel(value)}</option>
                ))}
              </Select>
            </label>
          ) : (
            <div className="flex w-full min-w-0 flex-wrap items-center gap-x-3 gap-y-1 sm:w-auto">
              <Segmented
                className="w-full justify-between gap-1 rounded-none border-b bg-transparent p-0 sm:w-auto sm:gap-3 *:min-h-11 *:rounded-none *:border-b-2 *:border-transparent *:px-1 *:aria-pressed:border-(--ink-700) *:aria-pressed:bg-transparent *:aria-pressed:shadow-none"
                label={t('booking.calendar.filters.view')}
                value={view}
                onValueChange={onViewChange}
                options={CALENDAR_PAGE_VIEWS.map((value) => ({ value, label: viewLabel(value) }))}
              />
              {listHref ? (
                <Button asChild variant="ghost" className="min-h-11 px-2">
                  <Link to={listHref} data-testid="calendar-list-view">
                    <List className="mr-1.5 size-4" aria-hidden="true" />
                    {t('booking.calendar.listView')}
                  </Link>
                </Button>
              ) : null}
            </div>
          )}
          {timeline ? (
            <Segmented
              className="sm:ml-auto"
              label={t('booking.calendar.timeline.zoom')}
              value={String(zoom) as `${TimelineZoom}`}
              onValueChange={(value) => onZoomChange(Number(value) as TimelineZoom)}
              options={TIMELINE_ZOOMS.map((days) => ({
                value: String(days) as `${TimelineZoom}`,
                label: (
                  <>
                    {days}
                    <span className="sr-only"> {t('booking.calendar.timeline.days')}</span>
                  </>
                ),
              }))}
            />
          ) : null}
          <div className="flex w-full min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-1 sm:justify-start" role="group" aria-label={t('booking.calendar.filters.period')}>
            <label className="flex min-w-0 items-center text-sm font-medium sm:ml-auto">
              <span className="sr-only">{t('booking.calendar.toolbar.date')}</span>
              <Input type="date" value={date} className="min-h-11 w-auto max-w-full px-2"
                onChange={event => { if (isStayDate(event.target.value)) onDateChange(event.target.value); }} />
            </label>
            <div className="flex items-center gap-1 sm:-order-1">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={t('booking.calendar.toolbar.previous')}
                onClick={() => shift(-1)}
              >
                <ChevronLeft className="size-4" aria-hidden="true" />
              </Button>
              <Button type="button" variant="ghost" onClick={() => onDateChange(resolveCalendarAnchor(null, view, todayInRome()))}>
                {t('booking.calendar.toolbar.today')}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={t('booking.calendar.toolbar.next')}
                onClick={() => shift(1)}
              >
                <ChevronRight className="size-4" aria-hidden="true" />
              </Button>
            </div>
            <p className="-order-2 w-full min-w-0 break-words font-display text-2xl font-medium tracking-tight text-(--ink-800) first-letter:uppercase sm:w-auto" aria-live="polite" aria-atomic="true">
              {timeline ? timelineLabel(date, zoom, i18n.language) : hostCalendarLabel(view, date, i18n.language)}
            </p>
          </div>
        </>
      )}
    </div>
  );
}
