import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import * as PopoverPrimitive from '@radix-ui/react-popover';
import { AlertTriangle, ChevronRight, LogIn, LogOut, Maximize2, Minimize2, SlidersHorizontal, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Segmented } from '@/components/ui/segmented';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import type { BookingListItem } from '@/types';
import type { HostCalendarGroup } from '@/types/host-calendar.types';
import type { StayTask } from '@/types/stay-journey.types';
import { TASK_ICONS } from '@/features/stay-journey/stay-journey-model';
import type { PlannerDensity, PlannerQuick } from './planner-model';
import { PlannerSearch } from './planner-search';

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
  period: { from: string; to: string };
  density: PlannerDensity;
  onDensityChange: (density: PlannerDensity) => void;
  densityChoice: boolean;
  fullscreen: boolean;
  onToggleFullscreen: () => void;
  onPickBooking: (booking: BookingListItem) => void;
  phone?: boolean;
}

function typingIn(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

export function PlannerBar(props: PlannerBarProps) {
  const { t } = useTranslation();
  const { onToggleFullscreen } = props;
  const [filtersOpen, setFiltersOpen] = useState(false);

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

  const quickButton = (value: PlannerQuick, Icon: typeof LogIn) => {
    const pressed = props.quick === value;
    return (
      <Button
        type="button"
        variant={pressed ? 'default' : 'outline'}
        aria-pressed={pressed}
        className="min-h-11"
        onClick={() => props.onQuickChange(pressed ? null : value)}
        data-testid={`planner-quick-${value}`}
      >
        <Icon className="mr-1.5 size-4" aria-hidden="true" />
        {t(`planner.quick.${value}`, { count: props.quickCounts[value] })}
      </Button>
    );
  };

  const arrivalsButton = quickButton('arrivals', LogIn);
  const departuresButton = quickButton('departures', LogOut);
  const alertsHref = `${ACTIVITIES_PATH}?${new URLSearchParams(props.period).toString()}`;
  const FullscreenIcon = props.fullscreen ? Minimize2 : Maximize2;

  const groupFilter = props.groups.length > 0 ? (
    <select
      value={props.groupId}
      onChange={(event) => props.onGroupChange(event.target.value)}
      aria-label={t('planner.group.filter')}
      className="min-h-11 rounded-md border bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      data-testid="planner-group-filter"
    >
      <option value="">{t('planner.group.all', { count: props.propertyCount })}</option>
      {props.groups.map((group) => (
        <option key={group.id} value={group.id}>{t('planner.group.option', { name: group.name, count: group.propertyCount })}</option>
      ))}
    </select>
  ) : null;
  const alertsLink = props.alerts === null ? null : props.alerts > 0 && props.alertTasks?.length ? (
    <PlannerAlerts count={props.alerts} tasks={props.alertTasks} period={props.period} allHref={alertsHref} />
  ) : (
    <Button asChild variant="outline" className={cn('min-h-11', props.alerts > 0 && 'border-warning-border text-warning-foreground')}>
      <Link to={alertsHref} data-testid="planner-alerts">
        <AlertTriangle className="mr-1.5 size-4" aria-hidden="true" />
        {t('planner.alerts', { count: props.alerts })}
      </Link>
    </Button>
  );

  if (props.phone) {
    const active = (props.groupId ? 1 : 0) + (props.quick ? 1 : 0);
    return (
      <div className="flex flex-wrap items-center gap-2" data-testid="planner-bar" data-phone="">
        <Sheet open={filtersOpen} onOpenChange={setFiltersOpen}>
          <SheetTrigger asChild>
            <Button type="button" variant="outline" className="min-h-11" data-testid="planner-filters-open">
              <SlidersHorizontal className="mr-1.5 size-4" aria-hidden="true" />
              {t('planner.filters.open')}
              {active > 0 ? <span className="ms-1.5 rounded-full bg-primary px-1.5 text-xs font-bold text-primary-foreground">{active}</span> : null}
            </Button>
          </SheetTrigger>
          <SheetContent side="bottom" aria-describedby={undefined} data-testid="planner-filters-sheet">
            <SheetHeader className="px-5 pb-2 pr-14 pt-0">
              <SheetTitle>{t('planner.filters.title')}</SheetTitle>
            </SheetHeader>
            <div className="flex flex-col gap-3 overflow-y-auto px-5 pb-4">
              <PlannerSearch onPick={(booking) => { setFiltersOpen(false); props.onPickBooking(booking); }} />
              {groupFilter}
              <div role="group" aria-label={t('planner.filters.quick')} className="flex flex-wrap gap-2">
                {arrivalsButton}
                {departuresButton}
              </div>
              <div className="flex justify-end gap-2 border-t pt-3">
                <Button type="button" variant="ghost" className="min-h-11" onClick={() => { props.onGroupChange(''); props.onQuickChange(null); }} data-testid="planner-filters-reset">
                  {t('planner.filters.reset')}
                </Button>
                <Button type="button" className="min-h-11" onClick={() => setFiltersOpen(false)} data-testid="planner-filters-apply">
                  {t('planner.filters.apply')}
                </Button>
              </div>
            </div>
          </SheetContent>
        </Sheet>
        {alertsLink}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2" data-testid="planner-bar">
      {groupFilter}
      <PlannerSearch onPick={props.onPickBooking} />
      {arrivalsButton}
      {departuresButton}
      {alertsLink}
      <div className="ms-auto flex flex-wrap items-center gap-2">
        {props.densityChoice ? (
          <Segmented
            label={t('planner.density.label')}
            value={props.density}
            onValueChange={props.onDensityChange}
            options={[
              { value: 'comfortable', label: t('planner.density.comfortable'), testId: 'planner-density-comfortable' },
              { value: 'compact', label: t('planner.density.compact'), testId: 'planner-density-compact' },
            ]}
            testId="planner-density"
          />
        ) : null}
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          onClick={onToggleFullscreen}
          aria-pressed={props.fullscreen}
          aria-keyshortcuts="F"
          data-testid="planner-fullscreen"
        >
          <FullscreenIcon className="mr-1.5 size-4" aria-hidden="true" />
          {props.fullscreen ? t('planner.fullscreen.exit') : t('planner.fullscreen.enter')}
        </Button>
      </div>
    </div>
  );
}

const ALERTS_SHOWN = 8;

/**
 * «Avvisi (n)» opens the list of what is pending on the visible period, each item opening its task in Da fare. The panel is drawn
 * beside the button and not in a portal, so that it stays on screen when the planner is full screen.
 */
function PlannerAlerts({ count, tasks, period, allHref }: { count: number; tasks: readonly StayTask[]; period: { from: string; to: string }; allHref: string }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const taskHref = (task: StayTask) =>
    task.type === 'conflict' ? allHref : `${ACTIVITIES_PATH}?${new URLSearchParams({ ...period, task: task.type, booking: task.bookingId }).toString()}`;
  return (
    <PopoverPrimitive.Root open={open} onOpenChange={setOpen}>
      <PopoverPrimitive.Trigger asChild>
        <Button type="button" variant="outline" className="min-h-11 border-warning-border bg-warning-soft text-warning-foreground" data-testid="planner-alerts">
          <AlertTriangle className="mr-1.5 size-4" aria-hidden="true" />
          {t('planner.alerts', { count })}
        </Button>
      </PopoverPrimitive.Trigger>
      <PopoverPrimitive.Content
        align="start"
        sideOffset={8}
        collisionPadding={12}
        aria-label={t('planner.alerts', { count })}
        className="z-50 w-[25rem] max-w-[calc(100vw-1.5rem)] rounded-lg border bg-popover text-popover-foreground shadow-md outline-none"
        data-testid="planner-alerts-panel"
      >
        <div className="flex items-center justify-between gap-2 border-b px-3.5 py-2">
          <p className="font-semibold">{t('planner.alertsPanel.title', { count })}</p>
          <PopoverPrimitive.Close asChild>
            <Button type="button" variant="ghost" size="icon" aria-label={t('planner.alertsPanel.close')}>
              <X className="size-4" aria-hidden="true" />
            </Button>
          </PopoverPrimitive.Close>
        </div>
        <ul className="max-h-80 divide-y overflow-y-auto">
          {tasks.slice(0, ALERTS_SHOWN).map((task) => {
            const Icon = TASK_ICONS[task.type];
            const place = [task.propertyName, task.propertyShortCode ? `[${task.propertyShortCode}]` : ''].filter(Boolean).join(' ');
            return (
              <li key={task.id}>
                <Link to={taskHref(task)} onClick={() => setOpen(false)} className="flex min-h-11 items-start gap-2.5 px-3.5 py-2 text-sm hover:bg-muted focus-visible:bg-muted focus-visible:outline-none" data-testid="planner-alert-item">
                  <span className={cn('mt-0.5 inline-flex rounded-sm p-0.5', task.arrivalBlocked || task.type === 'conflict' ? 'bg-destructive/10 text-destructive' : 'bg-warning-soft text-warning-foreground')}>
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{t('planner.alertsPanel.itemTitle', { type: t(`stayJourney.taskType.${task.type}`), guest: task.guestName })}</span>
                    <span className="block break-words text-muted-foreground">{[place, task.text].filter(Boolean).join(' · ')}</span>
                  </span>
                  <ChevronRight className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ul>
        <div className="border-t px-3.5 py-2.5">
          <Link to={allHref} onClick={() => setOpen(false)} className="text-sm font-semibold text-primary-text underline-offset-4 hover:underline" data-testid="planner-alerts-all">
            {t('planner.alertsPanel.openAll')}
          </Link>
        </div>
      </PopoverPrimitive.Content>
    </PopoverPrimitive.Root>
  );
}
