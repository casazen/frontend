import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, ChevronRight, ListFilter, Lock, Maximize, Minimize2, RefreshCw, X } from 'lucide-react';
import { FilterPill, FilterRow, FiltersItem, FiltersMenu } from '@/components/shared/filter-row';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select } from '@/components/ui/select';
import type { BookingListItem } from '@/types';
import type { HostCalendarGroup } from '@/types/host-calendar.types';
import type { StayTask } from '@/types/stay-journey.types';
import { TASK_ICONS } from '@/features/stay-journey/stay-journey-model';
import type { PlannerDensity, PlannerQuick } from './planner-model';
import { PlannerDaysShown, PlannerPeriod, PlannerPhonePeriod, PlannerPropertySelect, PlannerViewSelect, type PlannerPeriodState, type PlannerPropertyChoice } from './planner-period';
import { PlannerPhoneSheet, type PlannerPhoneSheetName } from './planner-phone-sheet';
import { CalendarLegendList } from '../components/calendar-legend';
import { PLANNER_KINDS, PLANNER_PHONE_MARKS } from './planner-legend';
import { PlannerSearch } from './planner-search';
import { formatStayDate } from '@/lib/stay-dates';
import type { ChannelAlert } from './channel-alerts';

const ACTIVITIES_PATH = '/app/short-rent/activities';

interface PlannerBarProps {
  groups: readonly HostCalendarGroup[];
  groupId: string;
  onGroupChange: (groupId: string) => void;
  propertyCount: number;
  quick: PlannerQuick | null;
  quickCounts: Record<PlannerQuick, number>;
  onQuickChange: (quick: PlannerQuick | null) => void;
  alerts: number | null;
  alertTasks?: readonly StayTask[];
  channelAlerts?: readonly ChannelAlert[];
  onOpenChannelAlerts?: () => void;
  period: { from: string; to: string };
  density: PlannerDensity;
  onDensityChange: (density: PlannerDensity) => void;
  densityChoice: boolean;
  fullscreen: boolean;
  onToggleFullscreen: () => void;
  onPickBooking: (booking: BookingListItem) => void;
  phone?: boolean;
  /** The controls of the page (period, days shown, property), drawn in the same bar so that they stay in reach when the planner is full screen. */
  periodControls?: PlannerPeriodState;
  propertyChoice?: PlannerPropertyChoice;
  phoneSheet?: PlannerPhoneSheetName | null;
  onPhoneSheetChange?: (sheet: PlannerPhoneSheetName | null) => void;
  onResetFilters?: () => void;
}

function typingIn(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

export function PlannerBar(props: PlannerBarProps) {
  const { t } = useTranslation();
  const { onToggleFullscreen } = props;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'f' && event.key !== 'F') return;
      if (event.ctrlKey || event.metaKey || event.altKey || typingIn(event.target)) return;
      if (document.querySelector('[role="dialog"]')) return;
      event.preventDefault();
      onToggleFullscreen();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onToggleFullscreen]);

  const quickPill = (value: PlannerQuick) => (
    <FilterPill
      aria-pressed={props.quick === value}
      count={props.quickCounts[value]}
      countLabel={String(props.quickCounts[value])}
      onClick={() => props.onQuickChange(props.quick === value ? null : value)}
      data-testid={`planner-quick-${value}`}
    >
      {t(`planner.quick.${value}`)}
    </FilterPill>
  );
  const alertsHref = `${ACTIVITIES_PATH}?${new URLSearchParams(props.period).toString()}`;

  if (props.phone) return <PlannerPhoneBar {...props} quickPill={quickPill} alertsHref={alertsHref} />;

  return (
    <FilterRow
      label={t('booking.calendar.filters.label')}
      testId="planner-bar"
      start={props.periodControls ? <PlannerPeriod state={props.periodControls} /> : null}
      search={<PlannerSearch onPick={props.onPickBooking} />}
      searchClassName="md:w-52"
      pillsLabel={t('planner.filters.quick')}
      pills={
        <>
          {quickPill('arrivals')}
          {quickPill('departures')}
          <AlertsControl {...props} allHref={alertsHref} />
        </>
      }
      end={<PlannerFilters {...props} />}
    />
  );
}

function PlannerFilters(props: PlannerBarProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const { periodControls: state, propertyChoice } = props;
  const count = (props.groupId ? 1 : 0) + (propertyChoice?.propertyId ? 1 : 0);
  const FullscreenIcon = props.fullscreen ? Minimize2 : Maximize;
  return (
    <FiltersMenu open={open} onOpenChange={setOpen} count={count} triggerTestId="planner-filters-open" panelTestId="planner-filters-panel">
      <div className="flex flex-col gap-3">
        {state ? <PlannerDaysShown zoom={state.zoom} onZoomChange={state.onZoomChange} /> : null}
        {props.groups.length > 0 ? <GroupSelect {...props} /> : null}
        {propertyChoice ? <PlannerPropertySelect choice={propertyChoice} /> : null}
        {props.densityChoice ? (
          <div className="planner-panel-field">
            <span aria-hidden="true">{t('planner.density.label')}</span>
            <div role="group" aria-label={t('planner.density.label')} className="planner-segments planner-segments--wide" data-testid="planner-density">
              {(['comfortable', 'compact'] as const).map((value) => (
                <button key={value} type="button" aria-pressed={props.density === value} onClick={() => props.onDensityChange(value)} data-testid={`planner-density-${value}`}>
                  {t(`planner.density.${value}`)}
                </button>
              ))}
            </div>
          </div>
        ) : null}
        {count > 0 ? (
          <Button type="button" variant="link" size="sm" className="h-auto self-start px-0" onClick={props.onResetFilters} data-testid="planner-filters-reset">{t('listView.clear')}</Button>
        ) : null}
        <div className="border-t pt-2">
          <FiltersItem
            icon={FullscreenIcon}
            aria-keyshortcuts="F"
            onClick={() => { setOpen(false); props.onToggleFullscreen(); }}
            data-testid="planner-fullscreen"
          >
            {props.fullscreen ? t('planner.fullscreen.exit') : t('planner.fullscreen.enter')}
          </FiltersItem>
        </div>
      </div>
    </FiltersMenu>
  );
}

function GroupSelect({ groups, groupId, onGroupChange, propertyCount }: Pick<PlannerBarProps, 'groups' | 'groupId' | 'onGroupChange' | 'propertyCount'>) {
  const { t } = useTranslation();
  return (
    <label className="planner-panel-field">
      <span>{t('planner.group.filter')}</span>
      <Select value={groupId} onChange={(event) => onGroupChange(event.target.value)} className="min-h-11" data-testid="planner-group-filter">
        <option value="">{t('planner.group.all', { count: propertyCount })}</option>
        {groups.map((group) => (
          <option key={group.id} value={group.id}>{t('planner.group.option', { name: group.name, count: group.propertyCount })}</option>
        ))}
      </Select>
    </label>
  );
}

function AlertsControl({ alerts, alertTasks, channelAlerts, onOpenChannelAlerts, period, allHref }: Pick<PlannerBarProps, 'alerts' | 'alertTasks' | 'channelAlerts' | 'onOpenChannelAlerts' | 'period'> & { allHref: string }) {
  const { t } = useTranslation();
  if (alerts === null) return null;
  if (alerts > 0 && (alertTasks?.length || channelAlerts?.length)) return <PlannerAlerts count={alerts} tasks={alertTasks ?? []} channel={channelAlerts ?? []} onOpenChannel={onOpenChannelAlerts} period={period} allHref={allHref} />;
  return (
    <Link to={allHref} className="planner-alerts-link" data-tone={alerts > 0 ? 'warning' : undefined} data-testid="planner-alerts">
      <AlertTriangle className="size-3.5" aria-hidden="true" />
      {t('planner.alertsShort')} <span className="tabular-nums">{alerts}</span>
    </Link>
  );
}

interface PlannerPhoneBarProps extends PlannerBarProps {
  quickPill: (value: PlannerQuick) => ReactNode;
  alertsHref: string;
}

function PlannerPhoneBar(props: PlannerPhoneBarProps) {
  const { t } = useTranslation();
  const { periodControls: state, propertyChoice, quickPill, alertsHref } = props;
  const [ownSheet, setOwnSheet] = useState<PlannerPhoneSheetName | null>(null);
  const phoneSheet = props.onPhoneSheetChange ? (props.phoneSheet ?? null) : ownSheet;
  const openSheet = props.onPhoneSheetChange ?? setOwnSheet;
  const close = () => openSheet(null);
  const opensChannel = useRef(false);
  // The sheet gives the focus back to its button when it closes: the list takes it only then, or it would lose it.
  const focusChannel = (event: Event) => {
    if (!opensChannel.current) return;
    opensChannel.current = false;
    event.preventDefault();
    props.onOpenChannelAlerts?.();
  };
  const count = (props.groupId ? 1 : 0) + (propertyChoice?.propertyId ? 1 : 0);
  return (
    <>
      {state ? <PlannerPhonePeriod state={state} /> : null}
      <FilterRow
        label={t('booking.calendar.filters.label')}
        testId="planner-bar"
        pillsLabel={t('planner.filters.quick')}
        pills={
          <>
            {quickPill('arrivals')}
            {quickPill('departures')}
            {props.alerts === null ? null : (
              <FilterPill count={props.alerts} countLabel={String(props.alerts)} aria-haspopup="dialog" onClick={() => openSheet('alerts')} data-testid="planner-alerts">
                {t('planner.alertsShort')}
              </FilterPill>
            )}
            <FilterPill icon={ListFilter} className="sticky end-0" aria-haspopup="dialog" onClick={() => openSheet('filters')} data-testid="planner-filters-open">
              {count > 0 ? t('listView.filters.buttonCount', { count }) : t('listView.filters.button')}
            </FilterPill>
          </>
        }
      />
      <PlannerPhoneSheet
        open={phoneSheet === 'filters'}
        onClose={close}
        title={t('planner.filters.title')}
        testId="planner-filters-sheet"
        footer={
          <>
            <Button type="button" variant="outline" onClick={() => { props.onResetFilters?.(); }} data-testid="planner-filters-reset">{t('planner.filters.reset')}</Button>
            <Button type="button" onClick={close} data-testid="planner-filters-apply">{t('planner.filters.apply')}</Button>
          </>
        }
      >
        {state ? (
          <>
            <label className="planner-panel-field"><span>{t('booking.calendar.filters.view')}</span><PlannerViewSelect view={state.view} onViewChange={state.onViewChange} /></label>
            <PlannerDaysShown zoom={state.zoom} onZoomChange={state.onZoomChange} />
          </>
        ) : null}
        {props.groups.length > 0 ? <GroupSelect {...props} /> : null}
        {propertyChoice ? <PlannerPropertySelect choice={propertyChoice} /> : null}
        <PlannerSearch phone onPick={(booking) => { close(); props.onPickBooking(booking); }} />
        <div className="planner-panel-field">
          <span aria-hidden="true">{t('planner.filters.quick')}</span>
          <div role="group" aria-label={t('planner.filters.quick')} className="flex flex-wrap gap-2">
            {quickPill('arrivals')}
            {quickPill('departures')}
          </div>
        </div>
        <p className="text-xs text-muted-foreground">{t('planner.filters.note')}</p>
      </PlannerPhoneSheet>
      <PlannerPhoneSheet
        open={phoneSheet === 'alerts'}
        onClose={close}
        title={t('planner.alertsLegend')}
        testId="planner-legend-sheet"
        onCloseAutoFocus={focusChannel}
        footer={<Button type="button" variant="outline" onClick={close}>{t('planner.filters.close')}</Button>}
      >
        {props.alerts === null ? null : (
          <section className="flex flex-col gap-3">
            <h3 className="text-base font-semibold">{t('planner.alertsPanel.title', { count: props.alerts })}</h3>
            {props.alertTasks?.length || props.channelAlerts?.length ? (
              <ul className="divide-y overflow-hidden rounded-lg border bg-card">
                {props.alertTasks?.slice(0, ALERTS_SHOWN).map((task) => <AlertItem key={task.id} task={task} href={taskHref(task, props.period, alertsHref)} onOpen={close} />)}
                {props.channelAlerts?.map((alert) => <ChannelAlertItem key={alert.kind} alert={alert} onOpen={() => { opensChannel.current = true; close(); }} />)}
              </ul>
            ) : null}
            <Link to={alertsHref} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-(--terra-800)" data-testid="planner-alerts-all">
              {t('planner.alertsPanel.openAll')}<ChevronRight className="size-4" aria-hidden="true" />
            </Link>
          </section>
        )}
        <section className="flex flex-col gap-2">
          <h3 className="text-base font-semibold">{t('booking.calendar.legend.summary')}</h3>
          <CalendarLegendList kinds={PLANNER_KINDS} marks={PLANNER_PHONE_MARKS} plain className="flex flex-col items-start gap-2 text-sm" />
        </section>
      </PlannerPhoneSheet>
    </>
  );
}

function taskHref(task: StayTask, period: { from: string; to: string }, allHref: string): string {
  return task.type === 'conflict' ? allHref : `${ACTIVITIES_PATH}?${new URLSearchParams({ ...period, task: task.type, booking: task.bookingId }).toString()}`;
}

function AlertItem({ task, href, onOpen }: { task: StayTask; href: string; onOpen: () => void }) {
  const { t } = useTranslation();
  const conflict = task.type === 'conflict';
  const Icon = task.arrivalBlocked ? Lock : TASK_ICONS[task.type];
  const place = [task.propertyName, task.propertyShortCode ? `[${task.propertyShortCode}]` : ''].filter(Boolean).join(' ');
  const type = t(task.arrivalBlocked ? 'stayJourney.strip.blocked' : `stayJourney.taskType.${task.type}`);
  return (
    <li>
      <Link to={href} onClick={onOpen} className="flex min-h-11 items-start gap-2.5 px-3.5 py-2.5 text-[0.8125rem] leading-[1.4] hover:bg-muted focus-visible:bg-muted focus-visible:outline-none" data-testid="planner-alert-item">
        <span className="planner-alert-tone" data-tone={conflict || task.arrivalBlocked ? 'danger' : 'warning'}>
          <Icon className="size-3" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{t('planner.alertsPanel.itemTitle', { type, guest: conflict && place ? place : task.guestName })}</span>
          <span className="block break-words text-muted-foreground">{[conflict ? '' : place, task.text].filter(Boolean).join(' · ')}</span>
        </span>
        <ChevronRight className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      </Link>
    </li>
  );
}

function ChannelAlertItem({ alert, onOpen }: { alert: ChannelAlert; onOpen: () => void }) {
  const { t, i18n } = useTranslation();
  const day = (value: string) => formatStayDate(value, i18n.language, { day: 'numeric', month: 'short' });
  const { from, to } = alert;
  const days = !from ? '' : !to || to === from ? t('planner.alertsPanel.channel.day', { day: day(from) }) : t('planner.alertsPanel.channel.days', { from: day(from), to: day(to) });
  const what = [t(`planner.alertsPanel.channel.what.${alert.change}`), days].filter(Boolean).join(' ');
  return (
    <li>
      <button type="button" onClick={onOpen} className="flex min-h-11 w-full items-start gap-2.5 px-3.5 py-2.5 text-start text-[0.8125rem] leading-[1.4] hover:bg-muted focus-visible:bg-muted focus-visible:outline-none" data-testid="planner-channel-alert">
        <span className="planner-alert-tone" data-tone={alert.kind === 'failed' ? 'danger' : 'info'}>
          <RefreshCw className="size-3" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{t(`planner.alertsPanel.channel.${alert.kind}`, { count: alert.count })}</span>
          <span className="block break-words text-muted-foreground">
            {[alert.propertyName, t(`planner.alertsPanel.channel.${alert.kind}Detail`, { what })].filter(Boolean).join(': ')}
          </span>
        </span>
        <ChevronRight className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      </button>
    </li>
  );
}

const ALERTS_SHOWN = 8;

function PlannerAlerts({ count, tasks, channel, onOpenChannel, period, allHref }: { count: number; tasks: readonly StayTask[]; channel: readonly ChannelAlert[]; onOpenChannel?: () => void; period: { from: string; to: string }; allHref: string }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <FilterPill icon={AlertTriangle} count={count} countLabel={String(count)} className="planner-alerts" data-testid="planner-alerts">
          {t('planner.alertsShort')}
        </FilterPill>
      </PopoverTrigger>
      <PopoverContent align="start" aria-label={t('planner.alerts', { count })} className="w-[25rem] max-w-[calc(100vw-1.5rem)] p-0" data-testid="planner-alerts-panel">
        <div className="flex items-center justify-between gap-2 border-b px-3.5 py-2">
          <p className="font-semibold">{t('planner.alertsPanel.title', { count })}</p>
          <Button type="button" variant="ghost" size="icon" aria-label={t('planner.alertsPanel.close')} onClick={() => setOpen(false)}>
            <X className="size-4" aria-hidden="true" />
          </Button>
        </div>
        <ul className="max-h-[26rem] divide-y overflow-y-auto">
          {tasks.slice(0, ALERTS_SHOWN).map((task) => <AlertItem key={task.id} task={task} href={taskHref(task, period, allHref)} onOpen={() => setOpen(false)} />)}
          {channel.map((alert) => <ChannelAlertItem key={alert.kind} alert={alert} onOpen={() => { setOpen(false); onOpenChannel?.(); }} />)}
        </ul>
        <div className="border-t px-3.5 py-2.5">
          <Link to={allHref} onClick={() => setOpen(false)} className="text-sm font-semibold text-(--terra-800) underline-offset-4 hover:underline" data-testid="planner-alerts-all">
            {t('planner.alertsPanel.openAll')}
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}
