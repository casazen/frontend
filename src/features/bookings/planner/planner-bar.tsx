import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, LogIn, LogOut, Maximize2, Minimize2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Segmented } from '@/components/ui/segmented';
import { cn } from '@/lib/utils';
import type { BookingListItem } from '@/types';
import type { HostCalendarGroup } from '@/types/host-calendar.types';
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
  period: { from: string; to: string };
  density: PlannerDensity;
  onDensityChange: (density: PlannerDensity) => void;
  densityChoice: boolean;
  fullscreen: boolean;
  onToggleFullscreen: () => void;
  onPickBooking: (booking: BookingListItem) => void;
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

  const alertsHref = `${ACTIVITIES_PATH}?${new URLSearchParams(props.period).toString()}`;
  const FullscreenIcon = props.fullscreen ? Minimize2 : Maximize2;

  return (
    <div className="flex flex-wrap items-center gap-2" data-testid="planner-bar">
      {props.groups.length > 0 ? (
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
      ) : null}
      <PlannerSearch onPick={props.onPickBooking} />
      {quickButton('arrivals', LogIn)}
      {quickButton('departures', LogOut)}
      {props.alerts !== null ? (
        <Button asChild variant="outline" className={cn('min-h-11', props.alerts > 0 && 'border-warning-border text-warning-foreground')}>
          <Link to={alertsHref} data-testid="planner-alerts">
            <AlertTriangle className="mr-1.5 size-4" aria-hidden="true" />
            {t('planner.alerts', { count: props.alerts })}
          </Link>
        </Button>
      ) : null}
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
