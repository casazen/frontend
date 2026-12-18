import { TodoListPage } from '@/features/todo/todo-list';
import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, CheckCircle2, UserRound, X } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { BOOKINGS_PATH } from '@/features/bookings/lib/booking-list-query';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { formatRomeDateTime, formatStayDate, isStayDate, todayInRome } from '@/lib/stay-dates';
import { cn } from '@/lib/utils';
import { useStayTasks } from '@/queries/use-stay-journey';
import { STAY_TASK_TYPES, type StayTask, type StayTaskWho } from '@/types/stay-journey.types';
import { TASK_ICONS, actorKey, flattenTasks, groupTasksByDay, plannerPathOf, queuePathOf } from './stay-journey-model';
import { useTaskPanelParams } from './task-panel-params';
import { StayTaskPanel } from './task-panel/stay-task-panel';

const WHO: readonly StayTaskWho[] = ['all', 'me', 'guest'];
const COLUMNS = 'lg:grid lg:grid-cols-[6.5rem_minmax(0,1.1fr)_minmax(0,2fr)_9rem_9rem_8.5rem] lg:items-center lg:gap-3';

function whoOf(value: string | null): StayTaskWho {
  return value === 'me' || value === 'guest' ? value : 'all';
}

/**
 * Da fare e avvisi: every queue of the stay in one list by arrival day. A row opens the task panel above the list, never the booking;
 * the guest name is the way into the booking. A conflict is the one exception and opens the planner, which shows the bars around it.
 */
export function StayTodoPage() {
  const { t, i18n } = useTranslation();
  const [params, setParams] = useSearchParams();
  const { flags } = useFeatureFlags();
  const who = whoOf(params.get('who'));
  const from = params.get('from');
  const to = params.get('to');
  const period = from && to && isStayDate(from) && isStayDate(to) ? { from, to } : null;
  const list = useStayTasks({ who, ...(period ?? {}) });
  const today = todayInRome();
  const groups = useMemo(() => groupTasksByDay(list.data, today), [list.data, today]);
  const tasks = useMemo(() => flattenTasks(list.data), [list.data]);
  const counts = list.data?.counts;

  const setParam = (key: string, value: string | null) => setParams((current) => {
    const next = new URLSearchParams(current);
    if (value === null) next.delete(key);
    else next.set(key, value);
    return next;
  });

  return (
    <AppShell>
      <div className="min-w-0 space-y-5">
        <PageHeader title={t('stayJourney.todo.title')} description={t('stayJourney.todo.description')} crumbs="auto" />

        {period && (
          <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-info-soft px-3 py-2 text-sm text-info-foreground" data-testid="stay-todo-period">
            <span className="min-w-0 flex-1">
              {t('stayJourney.todo.period', {
                from: formatStayDate(period.from, i18n.language, { day: 'numeric', month: 'long' }),
                to: formatStayDate(period.to, i18n.language, { day: 'numeric', month: 'long', year: 'numeric' }),
              })}
            </span>
            <Button type="button" variant="outline" size="sm" className="min-h-11 sm:min-h-8" onClick={() => setParams((current) => {
              const next = new URLSearchParams(current);
              next.delete('from');
              next.delete('to');
              return next;
            })} data-testid="stay-todo-clear-period">
              <X aria-hidden="true" />{t('stayJourney.todo.clearPeriod')}
            </Button>
          </div>
        )}

        {counts && (
          <ul className="flex flex-wrap gap-2" aria-label={t('stayJourney.todo.queues')}>
            {STAY_TASK_TYPES.filter((type) => (counts.byType[type] ?? 0) > 0).map((type) => {
              const Icon = TASK_ICONS[type];
              const path = queuePathOf(type, flags.checkinQueue);
              const label = t(`stayJourney.todo.tile.${type}`, { count: counts.byType[type] ?? 0 });
              return (
                <li key={type}>
                  {path ? (
                    <Link to={path} className="inline-flex min-h-11 items-center gap-2 rounded-lg border bg-card px-3 text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" data-testid={`stay-todo-tile-${type}`}>
                      <Icon aria-hidden="true" className="size-4 shrink-0" />{label}
                    </Link>
                  ) : <span className="inline-flex min-h-11 items-center gap-2 rounded-lg border px-3 text-sm"><Icon aria-hidden="true" className="size-4" />{label}</span>}
                </li>
              );
            })}
          </ul>
        )}

        <div role="group" aria-label={t('stayJourney.todo.whoLabel')} className="flex flex-wrap gap-2" data-testid="stay-todo-who">
          {WHO.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={who === value}
              onClick={() => setParam('who', value === 'all' ? null : value)}
              className={cn(
                'inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-sm font-medium ring-1 ring-inset focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-9',
                who === value ? 'bg-primary text-primary-foreground ring-primary' : 'bg-card ring-border hover:bg-muted',
              )}
              data-testid={`stay-todo-who-${value}`}
            >
              {t(`stayJourney.todo.who.${value}`)}
              {counts && <span className="tabular-nums">{`· ${counts[value]}`}</span>}
            </button>
          ))}
        </div>

        {list.isPending ? (
          <div className="space-y-2" aria-busy="true">{[0, 1, 2].map((key) => <Skeleton key={key} className="h-16 w-full" />)}</div>
        ) : list.isError ? (
          <ErrorState title={t('stayJourney.todo.loadError')} error={list.error} onRetry={() => void list.refetch()} testId="stay-todo-error" />
        ) : groups.length === 0 ? (
          <EmptyState icon={CheckCircle2} title={t('stayJourney.todo.emptyTitle')} description={t('stayJourney.todo.empty')} />
        ) : (
          groups.map((group) => (
            <section key={`${group.group}-${group.day}`} aria-labelledby={`stay-day-${group.day}`} className="space-y-2" data-testid={`stay-todo-group-${group.group}`}>
              <h2 id={`stay-day-${group.day}`} className="font-display text-base font-semibold">
                {group.group === 'later'
                  ? t('stayJourney.todo.later')
                  : t(`stayJourney.todo.${group.group}`, { date: formatStayDate(group.day, i18n.language, { weekday: 'long', day: 'numeric', month: 'long' }) })}
                <span className="ms-2 text-sm font-normal text-muted-foreground">{group.tasks.length}</span>
              </h2>
              <div aria-hidden="true" className={cn('hidden px-3 text-xs font-medium text-muted-foreground', COLUMNS)}>
                <span>{t('stayJourney.todo.col.arrival')}</span>
                <span>{t('stayJourney.todo.col.booking')}</span>
                <span>{t('stayJourney.todo.col.what')}</span>
                <span>{t('stayJourney.todo.col.who')}</span>
                <span>{t('stayJourney.todo.col.due')}</span>
                <span className="text-end">{t('stayJourney.todo.col.action')}</span>
              </div>
              <ul className="divide-y rounded-xl border bg-card">
                {group.tasks.map((task) => <TaskRow key={task.id} task={task} />)}
              </ul>
            </section>
          ))
        )}
      </div>
      <StayTaskPanel tasks={tasks} />
    </AppShell>
  );
}

function TaskRow({ task }: { task: StayTask }) {
  const { t, i18n } = useTranslation();
  const { openTask } = useTaskPanelParams();
  const Icon = TASK_ICONS[task.type];
  const host = task.actor === 'Host';
  const conflict = task.type === 'conflict';
  const actionLabel = t(`stayJourney.taskAction.${task.type}`);
  return (
    <li
      className={cn('flex flex-col gap-1 px-3 py-3 text-sm', COLUMNS, task.arrivalBlocked && 'bg-destructive/5', !conflict && 'cursor-pointer hover:bg-muted/50')}
      onClick={(event) => {
        if (conflict || (event.target as HTMLElement).closest('a, button')) return;
        openTask(task.type, task.bookingId);
      }}
      data-testid="stay-todo-row"
      data-task={task.type}
      data-blocked={task.arrivalBlocked || undefined}
    >
      <span className="text-xs text-muted-foreground lg:text-sm lg:text-foreground">{formatStayDate(task.arrival, i18n.language, { weekday: 'short', day: 'numeric' })}</span>
      <span className="min-w-0">
        <Link to={`${BOOKINGS_PATH}/${task.bookingId}`} className="font-semibold hover:underline" data-testid="stay-todo-guest">{task.guestName}</Link>
        {task.propertyShortCode && <span className="ms-1.5 rounded-sm bg-muted px-1.5 py-0.5 text-xs font-medium" title={task.propertyName}>{task.propertyShortCode}</span>}
      </span>
      <span className="min-w-0">
        <span className="flex flex-wrap items-center gap-1.5 font-medium">
          <Icon aria-hidden="true" className="size-4 shrink-0" />{t(`stayJourney.taskType.${task.type}`)}
          {task.arrivalBlocked && (
            <span className="inline-flex items-center gap-1 rounded-sm bg-destructive/10 px-1.5 py-0.5 text-xs font-semibold text-destructive">
              <AlertTriangle aria-hidden="true" className="size-3" />{t('stayJourney.strip.blocked')}
            </span>
          )}
        </span>
        <span className="block break-words text-muted-foreground">{task.text}</span>
      </span>
      <span>
        <span className={cn('inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 text-xs font-medium', host ? 'bg-warning-soft text-warning-foreground' : 'bg-info-soft text-info-foreground')}>
          {host ? <AlertTriangle aria-hidden="true" className="size-3" /> : <UserRound aria-hidden="true" className="size-3" />}
          {t(actorKey(task.actor))}
        </span>
      </span>
      <span className="text-xs text-muted-foreground lg:text-sm">
        {task.dueAt ? formatRomeDateTime(task.dueAt, i18n.language, { weekday: 'short', hour: '2-digit', minute: '2-digit' }) : '—'}
      </span>
      <span className="lg:text-end">
        {conflict ? (
          <Button asChild size="sm" variant="outline" className="min-h-11 w-full sm:w-auto lg:min-h-9">
            <Link to={plannerPathOf(task.arrival)} data-testid="stay-todo-action">{actionLabel}</Link>
          </Button>
        ) : (
          <Button
            type="button"
            size="sm"
            variant={host ? 'default' : 'outline'}
            className="min-h-11 w-full sm:w-auto lg:min-h-9"
            onClick={() => openTask(task.type, task.bookingId)}
            aria-label={t('stayJourney.todo.actionFor', { action: actionLabel, guest: task.guestName })}
            data-testid="stay-todo-action"
          >
            {actionLabel}
          </Button>
        )}
      </span>
    </li>
  );
}

export function ActivitiesRoute() {
  const { flags } = useFeatureFlags();
  return flags.stayJourney ? <StayTodoPage /> : <TodoListPage />;
}
