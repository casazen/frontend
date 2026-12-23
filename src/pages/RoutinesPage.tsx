import { useMemo, useRef, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BookOpen, Clock, FlaskConical, Pencil, Plus, Repeat, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { ListRowActions } from '@/components/shared/list-view/list-row-actions';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { SettingsCard } from '@/components/shared/settings-card';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { RoutineEditor } from '@/components/routines/RoutineEditor';
import { RoutineSimulation } from '@/components/routines/RoutineSimulation';
import { RoutineLibrary } from '@/components/routines/RoutineLibrary';
import { BulkCleaningDialog } from '@/features/properties/components/bulk-cleaning-dialog';
import { getHttpStatus } from '@/lib/api-errors';
import { routineTrigger } from '@/lib/routine-trigger';
import { describeRoutineError } from '@/lib/routine-errors';
import { formatRomeDateTime } from '@/lib/stay-dates';
import {
  ACTION_OUTCOME_KEYS,
  actionLabelKey,
  actionReasonKey,
  executionCodeKey,
  executionHeadline,
  parseActions,
  parseExecutionResult,
  parseEventConfig,
  toAvailability,
  unavailableActionTypes,
  utcInstant,
  type ActionAvailability,
} from '@/lib/routine-model';
import {
  useCreateRoutine,
  useDeleteRoutine,
  useRoutineActions,
  useRoutineExecutions,
  useRoutineIdsBeingWritten,
  useRoutines,
  useSetRoutineActive,
  useSetRoutineTestMode,
  useUpdateRoutine,
} from '@/queries/routines';
import type { CreateRoutineDto, Routine, RoutineAction, RoutineExecution, RoutineLibraryTemplate, UpdateRoutineDto } from '@/types';

interface LiveConfirmation {
  name: string;
  trigger: string;
  objective?: string | null;
  actions: RoutineAction[];
  commit: () => Promise<unknown>;
}

type RoutineFilter = 'all' | 'active' | 'test' | 'inactive';

const EXECUTIONS_PAGE_SIZE = 50;

export function RoutinesPage() {
  const { t } = useTranslation();
  const { data: routines, isLoading, isError, error, refetch } = useRoutines();
  const catalog = useRoutineActions();
  const availability = useMemo(() => toAvailability(catalog.data), [catalog.data]);
  const createRoutine = useCreateRoutine();
  const updateRoutine = useUpdateRoutine();
  const deleteRoutine = useDeleteRoutine();
  const setActive = useSetRoutineActive();
  const setTestMode = useSetRoutineTestMode();

  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const view = params.get('view');
  const libraryOpen = view === 'library';
  const [editorOpen, setEditorOpen] = useState(view === 'create');
  const [entry, setEntry] = useState({ key: location.key, view });
  const [template, setTemplate] = useState<RoutineLibraryTemplate>();
  const [simulation, setSimulation] = useState<Routine>();
  const setLibraryOpen = (open: boolean) => setParams(current => {
    const next = new URLSearchParams(current);
    if (open) next.set('view', 'library');
    else next.delete('view');
    return next;
  }, { replace: true });
  const [cleanersOpen, setCleanersOpen] = useState(false);
  const [logRoutineId, setLogRoutineId] = useState<string | undefined>();
  const [selectedRoutine, setSelectedRoutine] = useState<Routine | undefined>();
  const [routineToDelete, setRoutineToDelete] = useState<Routine | undefined>();
  const [liveChange, setLiveChange] = useState<LiveConfirmation>();
  const [liveError, setLiveError] = useState<string>();
  const [livePending, setLivePending] = useState(false);
  const liveRequest = useRef<Promise<void> | null>(null);
  const [filter, setFilter] = useState<RoutineFilter>('all');
  const objective = (location.state as { agentObjective?: unknown } | null)?.agentObjective;
  if (entry.key !== location.key) {
    setEntry({ key: location.key, view });
    if (view === 'create' || view === 'library' || entry.view === 'create') {
      setEditorOpen(view === 'create');
      setSelectedRoutine(undefined);
      setTemplate(undefined);
    }
  }

  // A card waits while ANY write on its routine is on its way, whichever write and however many are in flight on other cards at the same time (the hooks above follow only
  // their last call, so the ids come from the mutation cache): a second click on another button of the same card would answer for a routine that is about to change.
  const busyIds = useRoutineIdsBeingWritten();

  const handleCreate = () => {
    createRoutine.reset();
    setTemplate(undefined);
    setSelectedRoutine(undefined);
    setEditorOpen(true);
  };

  const handleEdit = (routine: Routine) => {
    updateRoutine.reset();
    setTemplate(undefined);
    setSelectedRoutine(routine);
    setEditorOpen(true);
  };

  function reviewLive(change: LiveConfirmation) {
    setLiveError(undefined);
    setLiveChange(change);
  }

  function confirmLive() {
    if (!liveChange) return Promise.resolve();
    if (liveRequest.current) return liveRequest.current;
    setLivePending(true);
    setLiveError(undefined);
    const request = liveChange.commit().then(() => undefined).catch(error => {
      setLiveError(describeRoutineError(error, t) ?? t('routines.updateError'));
      throw error;
    }).finally(() => {
      liveRequest.current = null;
      setLivePending(false);
    });
    liveRequest.current = request;
    return request;
  }

  async function saveRoutine(dto: CreateRoutineDto | UpdateRoutineDto) {
    if (selectedRoutine) {
      await updateRoutine.mutateAsync({ id: selectedRoutine.id, dto });
    } else {
      const saved = await createRoutine.mutateAsync(dto as CreateRoutineDto);
      setFilter(saved.active ? (saved.testMode ? 'test' : 'active') : 'inactive');
    }
    setEditorOpen(false);
  }

  function handleSave(dto: CreateRoutineDto | UpdateRoutineDto) {
    if (dto.active && !dto.testMode && !(selectedRoutine?.active && !selectedRoutine.testMode) && dto.eventType) {
      reviewLive({
        name: dto.name ?? selectedRoutine?.name ?? '',
        trigger: routineTrigger(t, dto.eventType, dto.eventConfig),
        objective: dto.agentObjective,
        actions: dto.actions ?? [],
        commit: () => saveRoutine(dto),
      });
    } else void saveRoutine(dto).catch(() => undefined);
  }

  const handleConfirmDelete = async () => {
    if (routineToDelete) await deleteRoutine.mutateAsync(routineToDelete.id);
  };

  function changeMode(routine: Routine, field: 'active' | 'testMode') {
    const active = field === 'active' ? !routine.active : routine.active;
    const testMode = field === 'testMode' ? !routine.testMode : routine.testMode;
    const commit = () => field === 'active'
      ? setActive.mutateAsync({ id: routine.id, active })
      : setTestMode.mutateAsync({ id: routine.id, testMode });
    if (active && !testMode) {
      reviewLive({
        name: routine.name,
        objective: routine.agentObjective,
        trigger: routineTrigger(t, routine.eventType, parseEventConfig(routine.eventConfig)),
        actions: parseActions(routine.actionsJson),
        commit,
      });
    } else void commit().catch(() => undefined);
  }

  function configureTemplate(value: RoutineLibraryTemplate) {
    createRoutine.reset();
    setSelectedRoutine(undefined);
    setTemplate(value);
    setLibraryOpen(false);
    setEditorOpen(true);
  }

  const notAvailable = isError && getHttpStatus(error) === 404;
  const list = isLoading || isError ? undefined : routines;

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
        primary={list ? { label: t('routines.flow.models'), icon: BookOpen, onClick: () => setLibraryOpen(true), testId: 'open-library-button' } : undefined}
        action={list && <Button variant="outline" onClick={handleCreate} data-testid="create-routine-button"><Plus aria-hidden="true" />{t('routines.create')}</Button>}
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
          <div role="group" aria-label={t('routines.filterLabel')} className="flex gap-1 overflow-x-auto border-b">
            {([
              ['all', 'routines.flow.all', list.length],
              ['active', 'routines.activeTab', activeRoutines.length],
              ['test', 'routines.testTab', testRoutines.length],
              ['inactive', 'routines.inactiveTab', inactiveRoutines.length],
            ] as const).map(([value, label, count]) => (
              <button
                key={value}
                type="button"
                aria-pressed={filter === value}
                onClick={() => setFilter(value)}
                className="inline-flex min-h-11 shrink-0 items-center gap-2 border-b-2 border-transparent px-3 text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring aria-pressed:border-primary aria-pressed:font-semibold aria-pressed:text-primary-text"
                data-testid={`${value}-tab`}
              >
                {t(label)}
                <span className="grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1 text-xs font-semibold tabular-nums text-primary-foreground">{count}</span>
              </button>
            ))}
          </div>

          {shown.length === 0 ? (
            <Card data-testid={`${filter}-empty`}>
              <CardContent className="space-y-3 pt-6 text-center">
                <p className="text-sm text-muted-foreground">{t(emptyKey)}</p>
                {filter === 'active' && (inactiveRoutines.length > 0 || testRoutines.length > 0) && <Button type="button" variant="outline" onClick={() => setFilter(inactiveRoutines.length > 0 ? 'inactive' : 'test')}>{t('routines.flow.resume')}</Button>}
              </CardContent>
            </Card>
          ) : (
            <SettingsCard title={t('routines.listTitle')} bodyClassName="divide-y py-0 space-y-0">
              {shown.map((routine) => (
                <RoutineCard
                  key={routine.id}
                  routine={routine}
                  availability={availability}
                  busy={busyIds.has(routine.id)}
                  onEdit={handleEdit}
                  onSimulate={setSimulation}
                  onDelete={setRoutineToDelete}
                  onToggleActive={routine => changeMode(routine, 'active')}
                  onToggleTestMode={routine => changeMode(routine, 'testMode')}
                  onShowLog={(target) => setLogRoutineId(target.id)}
                />
              ))}
            </SettingsCard>
          )}
        </div>
      )}

      <Dialog open={editorOpen} onOpenChange={setEditorOpen}>
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{selectedRoutine ? t('routines.editTitle') : template ? t('routines.flow.configure') : t('routines.createTitle')}</DialogTitle>
            <DialogDescription>{t(template ? 'routines.flow.savedPaused' : 'routines.editorDescription')}</DialogDescription>
          </DialogHeader>
          {(selectedRoutine ? updateRoutine.isError : createRoutine.isError) && <p role="alert" className="rounded-lg border border-destructive/40 p-3 text-sm text-destructive">
            {describeRoutineError(selectedRoutine ? updateRoutine.error : createRoutine.error, t) ?? t('routines.createError')}
          </p>}
          <RoutineEditor
            routine={selectedRoutine}
            template={template}
            initialObjective={view === 'create' && typeof objective === 'string' ? objective.slice(0, 500) : undefined}
            availability={availability}
            onSave={handleSave}
            onCancel={() => setEditorOpen(false)}
            isSaving={createRoutine.isPending || updateRoutine.isPending}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(list) && libraryOpen} onOpenChange={setLibraryOpen}>
        <DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t('routines.library.title')}</DialogTitle>
            <DialogDescription>{t('routines.library.description')}</DialogDescription>
          </DialogHeader>
          <RoutineLibrary
            suggested={params.get('preset')}
            availability={availability}
            onConfigure={configureTemplate}
            onSetupCleaners={() => setCleanersOpen(true)}
          />
        </DialogContent>
      </Dialog>

      <BulkCleaningDialog open={cleanersOpen} onOpenChange={setCleanersOpen} routineLink={false} />

      <Dialog open={Boolean(simulation)} onOpenChange={open => { if (!open) setSimulation(undefined); }}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t('routines.flow.simulateName', { name: simulation?.name })}</DialogTitle>
            <DialogDescription>{t('routines.flow.simulateHint')}</DialogDescription>
          </DialogHeader>
          {simulation && <RoutineSimulation key={simulation.id} routineId={simulation.id} />}
        </DialogContent>
      </Dialog>

      <Dialog open={logRoutineId !== undefined} onOpenChange={(open) => !open && setLogRoutineId(undefined)}>
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t('routines.executionLog')}</DialogTitle>
            <DialogDescription className="sr-only">{t('routines.log.description')}</DialogDescription>
          </DialogHeader>
          <ExecutionLog routineId={logRoutineId} />
        </DialogContent>
      </Dialog>

      <ConfirmationDialog
        open={Boolean(liveChange)}
        onOpenChange={open => { if (!open && !liveRequest.current) setLiveChange(undefined); }}
        title={t('routines.flow.confirmTitle')}
        description={t('routines.flow.confirmDescription', { name: liveChange?.name })}
        confirmLabel={t('routines.flow.confirmLive')}
        isLoading={livePending}
        onConfirm={confirmLive}
      >
        {liveChange && <div className="space-y-3 rounded-lg bg-muted/60 p-3 text-sm">
          <div><p className="text-muted-foreground">{t('routines.flow.when')}</p><p>{liveChange.trigger}</p></div>
          {liveChange.objective && <div><p className="text-muted-foreground">{t('aiSettings.objective')}</p><p className="break-words">{liveChange.objective}</p></div>}
          <div><p className="text-muted-foreground">{t('routines.flow.what')}</p>
            <ol className="list-inside list-decimal space-y-1">
              {liveChange.actions.map((action, index) => <li key={index}>{t(actionLabelKey(action.type) ?? 'routines.log.unknownAction')}
                {[action.config?.text, action.config?.tag, action.config?.aiCondition].filter(value => typeof value === 'string' && value).map((value, position) => <span key={position} className="ml-1 break-words text-muted-foreground">· {String(value)}</span>)}
              </li>)}
            </ol>
          </div>
          {liveError && <p role="alert" className="text-destructive">{liveError}</p>}
        </div>}
      </ConfirmationDialog>

      <ConfirmationDialog
        open={routineToDelete !== undefined}
        onOpenChange={(open) => !open && setRoutineToDelete(undefined)}
        title={t('routines.deleteTitle')}
        description={t('routines.deleteConfirm', { name: routineToDelete?.name ?? '' })}
        confirmLabel={t('routines.delete')}
        variant="destructive"
        consequences={[t('routines.deleteLogGoes')]}
        isLoading={deleteRoutine.isPending}
        onConfirm={handleConfirmDelete}
      />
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
    <article data-testid={`routine-card-${routine.id}`} className="grid min-w-0 items-center gap-3 py-4 sm:grid-cols-2 sm:gap-x-6">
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
      <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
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

function ExecutionLog({ routineId }: { routineId: string | undefined }) {
  const { t, i18n } = useTranslation();
  const { data: executions, isLoading, isError } = useRoutineExecutions(routineId);

  if (isLoading) {
    return (
      <div className="space-y-2" role="status">
        <Skeleton className="h-16" />
        <Skeleton className="h-16" />
        <span className="sr-only">{t('routines.loading')}</span>
      </div>
    );
  }
  if (isError) {
    return <p className="py-4 text-center text-sm text-destructive">{t('routines.log.loadError')}</p>;
  }
  if (!executions || executions.length === 0) {
    return <p className="py-4 text-center text-sm text-muted-foreground">{t('routines.noExecutions')}</p>;
  }

  const when = (instant: string) =>
    formatRomeDateTime(utcInstant(instant), i18n.language, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  return (
    <div className="space-y-2">
      {executions.length >= EXECUTIONS_PAGE_SIZE && <p className="text-xs text-muted-foreground">{t('routines.log.latest', { max: EXECUTIONS_PAGE_SIZE })}</p>}
      {executions.map((execution) => (
        <ExecutionRow key={execution.id} execution={execution} when={when} />
      ))}
    </div>
  );
}

function ExecutionRow({ execution, when }: { execution: RoutineExecution; when: (instant: string) => string }) {
  const { t } = useTranslation();
  const result = parseExecutionResult(execution.resultJson);
  const headline = executionHeadline(execution.outcome, result.actions);
  const codeKey = executionCodeKey(result.code);

  return (
    <Card data-testid={`execution-${execution.id}`}>
      <CardContent className="space-y-2 pt-4">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-sm font-medium">{when(execution.startedAt)}</p>
            {execution.completedAt && (
              <p className="text-xs text-muted-foreground">
                {t('routines.completed')}: {when(execution.completedAt)}
              </p>
            )}
            {execution.outcome === 'Waiting' && execution.resumeAt && (
              <p className="text-xs text-muted-foreground">{t('routines.log.resumesAt', { when: when(execution.resumeAt) })}</p>
            )}
          </div>
          <Badge
            variant={headline.tone === 'success' ? 'success' : headline.tone === 'danger' ? 'destructive' : 'secondary'}
            data-testid={`execution-outcome-${execution.id}`}
            data-tone={headline.tone}
          >
            {t(headline.labelKey)}
          </Badge>
        </div>

        {result.actions.length > 0 && (
          <ul className="space-y-1 text-sm" data-testid={`execution-actions-${execution.id}`}>
            {result.actions.map((action) => {
              const reasonKey = actionReasonKey(action);
              const nameKey = actionLabelKey(action.type);
              return (
                <li key={action.index} className="text-muted-foreground">
                  <span className="text-foreground">{nameKey ? t(nameKey) : t('routines.log.unknownAction')}</span>
                  {': '}
                  {t(ACTION_OUTCOME_KEYS[action.outcome])}
                  {reasonKey ? ` - ${t(reasonKey)}` : ''}
                </li>
              );
            })}
          </ul>
        )}

        {codeKey && <p className="text-sm text-muted-foreground">{t(codeKey)}</p>}
      </CardContent>
    </Card>
  );
}
