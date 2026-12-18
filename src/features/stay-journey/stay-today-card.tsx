import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { PlainSection } from '@/components/shared/calm';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useStayTasks } from '@/queries/use-stay-journey';
import { TASK_ICONS, flattenTasks } from './stay-journey-model';
import { useTaskPanelParams } from './task-panel-params';
import { StayTaskPanel } from './task-panel/stay-task-panel';

const SHOWN = 5;

/** The first five things the agency has to do: each opens the task panel above the dashboard, not the booking. */
export function StayTodayCard() {
  const { t } = useTranslation();
  const list = useStayTasks({ who: 'me' });
  const tasks = useMemo(() => flattenTasks(list.data), [list.data]);
  const { openTask } = useTaskPanelParams();
  const shown = tasks.slice(0, SHOWN);

  const action = tasks.length > 0
    ? { href: '/app/short-rent/activities', actionLabel: t('stayJourney.today.seeAll', { count: list.data?.counts.all ?? tasks.length }) }
    : {};
  return (
    <PlainSection title={t('stayJourney.today.title')} count={list.data ? tasks.length : undefined} data-testid="stay-today-card" {...action}>
      {list.isPending ? (
        <p role="status" className="py-3 text-sm text-muted-foreground">{t('shared.loading.srOnly')}</p>
      ) : list.isError ? (
        <p role="alert" className="py-3 text-sm text-destructive">{t('stayJourney.todo.loadError')}</p>
      ) : shown.length === 0 ? (
        <p className="flex items-center gap-2 py-2 text-sm text-foreground/75">
          <CheckCircle2 aria-hidden="true" className="size-4 shrink-0 text-success" />{t('stayJourney.today.empty')}
        </p>
      ) : (
        <ul className="divide-y">
          {shown.map((task) => {
            const Icon = TASK_ICONS[task.type];
            return (
              <li key={task.id} className={cn('flex items-center gap-3 py-2', task.arrivalBlocked && 'text-destructive')} data-testid="stay-today-row">
                <Icon aria-hidden="true" className="size-4 shrink-0" />
                <span className="min-w-0 flex-1 text-sm">
                  <span className="font-medium text-foreground">{task.guestName}</span>
                  {task.propertyShortCode ? <span className="text-muted-foreground">{` · ${task.propertyShortCode}`}</span> : null}
                  <span className="block truncate text-muted-foreground">
                    {task.arrivalBlocked && <AlertTriangle aria-label={t('stayJourney.strip.blocked')} className="me-1 inline size-3.5 text-destructive" />}
                    {`${t(`stayJourney.taskType.${task.type}`)} · ${task.text}`}
                  </span>
                </span>
                <Button type="button" size="sm" variant="outline" className="min-h-11 shrink-0 sm:min-h-9" onClick={() => openTask(task.type, task.bookingId)}
                  aria-label={t('stayJourney.todo.actionFor', { action: t(`stayJourney.taskAction.${task.type}`), guest: task.guestName })}>
                  {t(`stayJourney.taskAction.${task.type}`)}
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      <StayTaskPanel tasks={tasks} />
    </PlainSection>
  );
}
