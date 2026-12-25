import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BookOpen, Clock, FlaskConical, Pencil, Plus, Repeat, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { ListRowActions } from '@/components/shared/list-view/list-row-actions';
import { FilterPill, FilterRow } from '@/components/shared/filter-row';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { useRoutineDesk } from '@/components/routines/use-routine-desk';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { HostAutomationList } from '@/features/automation/host-automation-list';
import { getHttpStatus } from '@/lib/api-errors';
import { routineTrigger } from '@/lib/routine-trigger';
import { actionLabelKey, parseActions, parseEventConfig, unavailableActionTypes, type ActionAvailability } from '@/lib/routine-model';
import { useRoutineIdsBeingWritten, useRoutines } from '@/queries/routines';
import type { Routine } from '@/types';

type RoutineFilter = 'all' | 'active' | 'test' | 'inactive';

export function RoutinesPage() {
  const { t } = useTranslation();
  const { data: routines, isLoading, isError, error, refetch } = useRoutines();
  const { flags } = useFeatureFlags();
  const [filter, setFilter] = useState<RoutineFilter>('all');
  const notAvailable = isError && getHttpStatus(error) === 404;
  const list = isLoading || isError ? undefined : routines;
  const desk = useRoutineDesk({
    libraryReady: Boolean(list),
    onCreated: (saved) => setFilter(saved.active ? (saved.testMode ? 'test' : 'active') : 'inactive'),
  });
  // A card waits while ANY write on its routine is on its way, whichever write and however many are in flight on other cards at the same time (the mutation hooks follow only
  // their last call, so the ids come from the mutation cache): a second click on another button of the same card would answer for a routine that is about to change.
  const busyIds = useRoutineIdsBeingWritten();

  const activeRoutines = list?.filter((r) => r.active && !r.testMode) ?? [];
  const testRoutines = list?.filter((r) => r.active && r.testMode) ?? [];
  const inactiveRoutines = list?.filter((r) => !r.active) ?? [];
  const shown = filter === 'all' ? [...activeRoutines, ...testRoutines, ...inactiveRoutines] : filter === 'active' ? activeRoutines : filter === 'test' ? testRoutines : inactiveRoutines;
  const emptyKey = filter === 'active' ? 'routines.noActiveRoutines' : filter === 'test' ? 'routines.noTestRoutines' : 'routines.noInactiveRoutines';

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('routines.title')}
        mobilePrimary="none"
        description={t('routines.description')}
        crumbs="auto"
        primary={list ? { label: t('routines.flow.models'), icon: BookOpen, onClick: desk.openLibrary, testId: 'open-library-button' } : undefined}
        action={list && <Button variant="outline" onClick={desk.create} data-testid="create-routine-button"><Plus aria-hidden="true" />{t('routines.create')}</Button>}
      />

      {isLoading && (
        <div className="space-y-4" role="status" data-testid="routines-loading">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
          <span className="sr-only">{t('routines.loading')}</span>
        </div>
      )}

      {notAvailable && (
        <Alert variant="info" title={t('routines.unavailable.title')} data-testid="routines-unavailable">
          {t('routines.unavailable.description')}
        </Alert>
      )}

      {isError && !notAvailable && (
        <ErrorState testId="routines-error" title={t('routines.loadError')} error={error} onRetry={() => void refetch()} />
      )}

      {list && list.length === 0 && (
        <div data-testid="routines-empty">
          <EmptyState
            icon={Repeat}
            title={t('routines.empty.title')}
            description={`${t('routines.empty.description')} ${t('routines.flow.scope')}`}
          />
        </div>
      )}

      {list && list.length > 0 && (
        <div className="space-y-4">
          <FilterRow
            label={t('listView.filters.title')}
            pillsLabel={t('routines.filterLabel')}
            pills={([
              ['all', t('routines.flow.all'), list.length],
              ['active', t('routines.activeTab'), activeRoutines.length],
              ['test', t('routines.testTab'), testRoutines.length],
              ['inactive', t('routines.inactiveTab'), inactiveRoutines.length],
            ] as const).map(([value, label, count]) => (
              <FilterPill key={value} aria-pressed={filter === value} count={count} onClick={() => setFilter(value)} data-testid={`${value}-tab`}>
                {label}
              </FilterPill>
            ))}
          />

          {shown.length === 0 ? (
            <Card data-testid={`${filter}-empty`}>
              <CardContent className="space-y-3 pt-6 text-center">
                <p className="text-sm text-muted-foreground">{t(emptyKey)}</p>
                {filter === 'active' && (inactiveRoutines.length > 0 || testRoutines.length > 0) && <Button type="button" variant="outline" onClick={() => setFilter(inactiveRoutines.length > 0 ? 'inactive' : 'test')}>{t('routines.flow.resume')}</Button>}
              </CardContent>
            </Card>
          ) : (
            <div className="divide-y border-y">
              {shown.map((routine) => (
                <RoutineCard
                  key={routine.id}
                  routine={routine}
                  availability={desk.availability}
                  busy={busyIds.has(routine.id)}
                  onEdit={desk.edit}
                  onSimulate={desk.simulate}
                  onDelete={desk.remove}
                  onToggleActive={routine => desk.changeMode(routine, { active: !routine.active })}
                  onToggleTestMode={routine => desk.changeMode(routine, { testMode: !routine.testMode })}
                  onShowLog={desk.showLog}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {desk.dialogs}

      {flags.dashboardTodayCards ? <HostAutomationList /> : null}
    </div>
  );
}

interface RoutineCardProps {
  routine: Routine;
  availability: ActionAvailability | undefined;
  busy: boolean;
  onEdit: (routine: Routine) => void;
  onSimulate: (routine: Routine) => void;
  onDelete: (routine: Routine) => void;
  onToggleActive: (routine: Routine) => void;
  onToggleTestMode: (routine: Routine) => void;
  onShowLog: (routine: Routine) => void;
}

function RoutineCard({ routine, availability, busy, onEdit, onSimulate, onDelete, onToggleActive, onToggleTestMode, onShowLog }: RoutineCardProps) {
  const { t } = useTranslation();

  const timing = parseEventConfig(routine.eventConfig);
  const actions = parseActions(routine.actionsJson);
  const cannotRun = unavailableActionTypes(availability, actions);
  const actionNames = actions.map((action) => {
    const key = actionLabelKey(action.type);
    return key ? t(key) : t('routines.log.unknownAction');
  });

  return (
    <article data-testid={`routine-card-${routine.id}`} className="grid min-w-0 items-center gap-3 py-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)_auto] xl:gap-6">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
            <Badge variant={routine.active && !routine.testMode ? 'success' : 'secondary'} data-testid={!routine.active ? 'paused-badge' : routine.testMode ? 'test-mode-badge' : 'active-badge'}>
              {t(!routine.active ? 'routines.flow.paused' : routine.testMode ? 'routines.flow.testing' : 'routines.flow.live')}
            </Badge>
          <h2 className="min-w-0 break-words font-semibold leading-snug">{routine.name}</h2>
        </div>
        {routine.agentObjective && <p className="break-words text-sm text-muted-foreground">{routine.agentObjective}</p>}
      </div>
      <dl className="min-w-0 space-y-1 text-sm">
        <div><dt className="inline text-muted-foreground">{t('routines.flow.when')} · </dt><dd className="inline">{routineTrigger(t, routine.eventType, timing)}</dd></div>
        <div><dt className="inline text-muted-foreground">{t('routines.flow.what')} · </dt><dd className="inline font-medium">{actionNames.join(' → ') || t('routines.noActions')}</dd></div>
        {cannotRun.length > 0 && (
          <div className="text-warning-foreground" data-testid={`routine-unavailable-${routine.id}`}>
            <dt className="sr-only">{t('routines.unavailable.title')}</dt>
            <dd>{t('routines.card.unavailableNote', {
              actions: cannotRun.map((type) => t(actionLabelKey(type) ?? 'routines.log.unknownAction')).join(', '),
            })}</dd>
          </div>
        )}
      </dl>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" className="min-h-11" variant="outline" disabled={busy} onClick={() => onSimulate(routine)} data-testid={`simulate-${routine.id}`}>
          <FlaskConical aria-hidden="true" className="size-4" />{t('routines.flow.simulate')}
        </Button>
        <Button type="button" variant="ghost" className="min-h-11 px-2" aria-label={t('routines.card.log', { name: routine.name })} onClick={() => onShowLog(routine)} data-testid={`show-log-${routine.id}`}>
          <Clock aria-hidden="true" className="size-4" />{t('routineDesk.log')}
        </Button>
        <Switch
          checked={routine.active}
          disabled={busy}
          aria-label={`${t('routines.active')} · ${routine.name}`}
          onCheckedChange={() => onToggleActive(routine)}
          data-testid={`toggle-active-${routine.id}`}
        />
          <ListRowActions
            name={routine.name}
            primary={{ label: t('routines.flow.edit'), icon: Pencil, disabled: busy, onSelect: () => onEdit(routine), testId: `edit-routine-${routine.id}` }}
            menu={[
              { label: t(routine.testMode ? 'routines.flow.useLiveMode' : 'routines.flow.useTestMode'), icon: Repeat, disabled: busy, onSelect: () => onToggleTestMode(routine), testId: `toggle-test-mode-${routine.id}` },
              'separator',
              { label: t('routines.delete'), icon: Trash2, danger: true, disabled: busy, onSelect: () => onDelete(routine), testId: `delete-routine-${routine.id}` },
            ]}
          />
      </div>
    </article>
  );
}
