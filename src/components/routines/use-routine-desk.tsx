import { useMemo, useRef, useState, type ReactNode } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { BulkCleaningDialog } from '@/features/properties/components/bulk-cleaning-dialog';
import { describeRoutineError } from '@/lib/routine-errors';
import { actionLabelKey, parseActions, parseEventConfig, toAvailability } from '@/lib/routine-model';
import { routineTrigger } from '@/lib/routine-trigger';
import {
  useCreateRoutine,
  useDeleteRoutine,
  useRoutineActions,
  useSetRoutineActive,
  useSetRoutineTestMode,
  useUpdateRoutine,
} from '@/queries/routines';
import type { CreateRoutineDto, Routine, RoutineAction, RoutineLibraryTemplate, UpdateRoutineDto } from '@/types';
import { RoutineEditor } from './RoutineEditor';
import { RoutineExecutionLog } from './RoutineExecutionLog';
import { RoutineLibrary } from './RoutineLibrary';
import { RoutineSimulation } from './RoutineSimulation';

interface LiveConfirmation {
  name: string;
  trigger: string;
  objective?: string | null;
  actions: RoutineAction[];
  commit: () => Promise<unknown>;
}

/** What a page has to offer above the models of the routines, in the same window. */
interface LibraryLead {
  title: string;
  description: string;
  content: (close: () => void) => ReactNode;
}

interface RoutineDeskOptions {
  /** The library opens over a list that is there, also when the address asked for it. */
  libraryReady?: boolean;
  /** The library also leads to a routine written from scratch: for a page without a button of its own for it. */
  createFromLibrary?: boolean;
  lead?: LibraryLead;
  /** `false` where the routines are off: the window has only its `lead`. */
  withRoutines?: boolean;
  onCreated?: (routine: Routine) => void;
  onDeleted?: () => void;
}

/**
 * Everything a host does with a routine (write it, choose a template, try it, read its log, turn it on, delete it), with its dialogs:
 * one desk for the page of the routines and for «Agenti AI», where a routine is a flow of one step.
 */
export function useRoutineDesk({ libraryReady = true, createFromLibrary = false, lead, withRoutines = true, onCreated, onDeleted }: RoutineDeskOptions = {}) {
  const { t } = useTranslation();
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
    else {
      next.delete('view');
      next.delete('preset');
    }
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
  const objective = (location.state as { agentObjective?: unknown } | null)?.agentObjective;
  if (entry.key !== location.key) {
    setEntry({ key: location.key, view });
    if (view === 'create' || view === 'library' || entry.view === 'create') {
      setEditorOpen(view === 'create');
      setSelectedRoutine(undefined);
      setTemplate(undefined);
    }
  }

  const create = () => {
    createRoutine.reset();
    setTemplate(undefined);
    setSelectedRoutine(undefined);
    setEditorOpen(true);
  };

  const edit = (routine: Routine) => {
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
    if (selectedRoutine) await updateRoutine.mutateAsync({ id: selectedRoutine.id, dto });
    else onCreated?.(await createRoutine.mutateAsync(dto as CreateRoutineDto));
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
    if (!routineToDelete) return;
    await deleteRoutine.mutateAsync(routineToDelete.id);
    onDeleted?.();
  };

  function changeMode(routine: Routine, change: { active?: boolean; testMode?: boolean }) {
    const active = change.active ?? routine.active;
    const testMode = change.testMode ?? routine.testMode;
    const commit = async () => {
      // The simulation first: a routine turned on again in the test never runs for real in between.
      if (testMode !== routine.testMode) await setTestMode.mutateAsync({ id: routine.id, testMode });
      if (active !== routine.active) await setActive.mutateAsync({ id: routine.id, active });
    };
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

  function createFromScratch() {
    setLibraryOpen(false);
    create();
  }

  const writeOne = createFromLibrary && (
    <Button type="button" variant="outline" className="min-h-11 justify-self-start" onClick={createFromScratch} data-testid="library-create-routine">
      {t('routines.create')}
    </Button>
  );

  const dialogs = (
    <>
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

      <Dialog open={libraryReady && libraryOpen} onOpenChange={setLibraryOpen}>
        <DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{lead?.title ?? t('routines.library.title')}</DialogTitle>
            <DialogDescription>{lead?.description ?? t('routines.library.description')}</DialogDescription>
          </DialogHeader>
          {lead?.content(() => setLibraryOpen(false))}
          {withRoutines && (
            <div className="grid gap-4">
              {lead && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <div className="min-w-0 flex-[1_1_16rem]">
                    <h3 className="font-sans text-[17px] font-semibold tracking-normal">{t('routines.library.title')}</h3>
                    <p className="mt-0.5 text-sm text-muted-foreground">{t('routines.library.description')}</p>
                  </div>
                  {writeOne}
                </div>
              )}
              <RoutineLibrary
                suggested={params.get('preset')}
                availability={availability}
                onConfigure={configureTemplate}
                onSetupCleaners={() => setCleanersOpen(true)}
              />
              {!lead && writeOne}
            </div>
          )}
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
          <RoutineExecutionLog routineId={logRoutineId} />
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
    </>
  );

  return {
    availability,
    dialogs,
    create,
    edit,
    openLibrary: () => setLibraryOpen(true),
    simulate: setSimulation,
    showLog: (routine: Pick<Routine, 'id'>) => setLogRoutineId(routine.id),
    remove: setRoutineToDelete,
    changeMode,
  };
}
