import { useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { FilterRow, FiltersMenu } from '@/components/shared/filter-row';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { isStayDate, todayInRome } from '@/lib/stay-dates';
import { cn } from '@/lib/utils';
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

export interface PlannerPeriodState {
  view: CalendarPageView;
  zoom: TimelineZoom;
  date: string;
  onViewChange: (view: CalendarPageView) => void;
  onZoomChange: (zoom: TimelineZoom) => void;
  onDateChange: (date: string) => void;
}

export interface PlannerPropertyChoice {
  properties: readonly { id: string; name: string; shortCode?: string | null }[];
  propertyId: string;
  onPropertyChange: (propertyId: string) => void;
}

function usePeriod({ view, zoom, date, onDateChange }: PlannerPeriodState) {
  const { i18n } = useTranslation();
  const timeline = view === 'timeline';
  return {
    label: timeline ? timelineLabel(date, zoom, i18n.language) : hostCalendarLabel(view, date, i18n.language),
    shift: (direction: -1 | 1) => onDateChange(timeline ? shiftTimelineStart(date, zoom, direction) : shiftHostCalendarDate(view, date, direction)),
    goToday: () => onDateChange(resolveCalendarAnchor(null, view, todayInRome())),
  };
}

function ShiftButton({ direction, onShift, className, variant = 'ghost' }: { direction: -1 | 1; onShift: (direction: -1 | 1) => void; className?: string; variant?: 'ghost' | 'outline' }) {
  const { t } = useTranslation();
  const Icon = direction < 0 ? ChevronLeft : ChevronRight;
  return (
    <Button type="button" variant={variant} size="icon" className={className} aria-label={t(direction < 0 ? 'booking.calendar.toolbar.previous' : 'booking.calendar.toolbar.next')} onClick={() => onShift(direction)}>
      <Icon className="size-4" aria-hidden="true" />
    </Button>
  );
}

function PeriodDate({ state, label, className }: { state: PlannerPeriodState; label: string; className?: string }) {
  const { t } = useTranslation();
  return (
    <label className={cn('planner-period__date', className)}>
      <span aria-live="polite" aria-atomic="true" className="first-letter:uppercase" data-testid="planner-period-label">{label}</span>
      <ChevronDown className="size-4" aria-hidden="true" />
      <input
        type="date"
        value={state.date}
        aria-label={t('booking.calendar.toolbar.date')}
        onChange={(event) => { if (isStayDate(event.target.value)) state.onDateChange(event.target.value); }}
      />
    </label>
  );
}

export function PlannerPeriod({ state }: { state: PlannerPeriodState }) {
  const { t } = useTranslation();
  const { label, shift, goToday } = usePeriod(state);
  return (
    <div className="flex shrink-0 items-center gap-1" role="group" aria-label={t('booking.calendar.filters.period')}>
      <ShiftButton direction={-1} onShift={shift} className="planner-control w-9" />
      <Button type="button" variant="outline" className="planner-control" onClick={goToday}>{t('booking.calendar.toolbar.today')}</Button>
      <ShiftButton direction={1} onShift={shift} className="planner-control w-9" />
      <PeriodDate state={state} label={label} />
    </div>
  );
}

export function PlannerDaysShown({ zoom, onZoomChange, inView = true }: Pick<PlannerPeriodState, 'zoom' | 'onZoomChange'> & { inView?: boolean }) {
  const { t } = useTranslation();
  return (
    <div className="planner-panel-field">
      <span aria-hidden="true">{t('planner.daysShown')}{inView ? null : <small> {t('planner.daysShownView')}</small>}</span>
      <div role="group" aria-label={t('booking.calendar.timeline.zoom')} className="planner-segments planner-segments--wide">
        {TIMELINE_ZOOMS.map((days) => (
          <button key={days} type="button" aria-pressed={inView && days === zoom} onClick={() => onZoomChange(days)}>
            {days}<span className="sr-only"> {t('booking.calendar.timeline.days')}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function PlannerPropertySelect({ choice, required = false }: { choice: PlannerPropertyChoice; required?: boolean }) {
  const { t } = useTranslation();
  return (
    <label className="planner-panel-field">
      <span>{t('booking.calendar.property')}</span>
      <Select value={choice.propertyId} className="min-h-11" onChange={(event) => choice.onPropertyChange(event.target.value)} data-testid="planner-property-filter">
        {required ? null : <option value="">{t('booking.calendar.timeline.allProperties')}</option>}
        {choice.properties.map(({ id, name, shortCode }) => (
          <option key={id} value={id}>{shortCode ? `${shortCode} · ${name}` : name}</option>
        ))}
      </Select>
    </label>
  );
}

/** The row of the month, the week and the day: the days shown belong to «Per unità», so choosing them goes there. */
export function PlannerViewsToolbar({ state, choice }: { state: PlannerPeriodState; choice: PlannerPropertyChoice }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <FilterRow
      label={t('booking.calendar.filters.label')}
      testId="calendar-filters"
      start={<PlannerPeriod state={state} />}
      end={
        <FiltersMenu open={open} onOpenChange={setOpen} count={choice.propertyId ? 1 : 0} triggerTestId="planner-filters-open" panelTestId="planner-filters-panel">
          <div className="flex flex-col gap-3">
            <label className="planner-panel-field">
              <span>{t('booking.calendar.toolbar.date')}</span>
              <Input type="date" value={state.date} onChange={(event) => { if (isStayDate(event.target.value)) state.onDateChange(event.target.value); }} />
            </label>
            <PlannerPropertySelect choice={choice} />
            <PlannerDaysShown zoom={state.zoom} onZoomChange={state.onZoomChange} inView={false} />
          </div>
        </FiltersMenu>
      }
    />
  );
}

export function PlannerViewSelect({ view, onViewChange, id }: Pick<PlannerPeriodState, 'view' | 'onViewChange'> & { id?: string }) {
  const { t } = useTranslation();
  return (
    <Select id={id} value={view} className="min-h-11 w-full" onChange={(event) => onViewChange(event.target.value as CalendarPageView)} data-testid="calendar-view-select">
      {CALENDAR_PAGE_VIEWS.map((value) => (
        <option key={value} value={value}>{t(value === 'timeline' ? 'planner.view.timeline' : `booking.calendar.toolbar.${value}`)}</option>
      ))}
    </Select>
  );
}

export function PlannerPhonePeriod({ state }: { state: PlannerPeriodState }) {
  const { t } = useTranslation();
  const { label, shift, goToday } = usePeriod(state);
  return (
    <div className="flex flex-col gap-2" role="group" aria-label={t('booking.calendar.filters.label')} data-testid="calendar-filters">
      <div className="flex items-center gap-2 text-sm font-semibold">
        <label htmlFor="planner-view">{t('booking.calendar.filters.view')}</label>
        <div className="min-w-0 flex-1"><PlannerViewSelect id="planner-view" view={state.view} onViewChange={state.onViewChange} /></div>
        <Button type="button" variant="outline" className="min-h-11 px-3" onClick={goToday}>{t('booking.calendar.toolbar.today')}</Button>
      </div>
      <div className="flex items-center justify-between gap-1">
        <ShiftButton direction={-1} onShift={shift} className="size-11" />
        <PeriodDate state={state} label={label} className="planner-period__date--phone" />
        <ShiftButton direction={1} onShift={shift} className="size-11" />
      </div>
    </div>
  );
}

interface PlannerPhoneViewsProps {
  state: PlannerPeriodState;
  choice: PlannerPropertyChoice;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function PlannerPhoneViews({ state, choice, open, onOpenChange }: PlannerPhoneViewsProps) {
  const { t } = useTranslation();
  return (
    <>
      <PlannerPhonePeriod state={state} />
      <FilterRow
        label={t('booking.calendar.filters.label')}
        end={
          <FiltersMenu open={open} onOpenChange={onOpenChange} count={choice.propertyId ? 1 : 0} triggerTestId="planner-filters-open" panelTestId="planner-filters-panel">
            <div className="flex flex-col gap-3">
              <PlannerPropertySelect choice={choice} />
              <PlannerDaysShown zoom={state.zoom} onZoomChange={state.onZoomChange} inView={false} />
            </div>
          </FiltersMenu>
        }
      />
    </>
  );
}
