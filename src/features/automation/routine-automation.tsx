import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Check, CircleAlert, Loader2, Minus } from 'lucide-react';
import { bookingsApi } from '@/api/bookings.api';
import { routinesApi } from '@/api/routines.api';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { BulkCleaningDialog } from '@/features/properties/components/bulk-cleaning-dialog';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { describeRoutineError } from '@/lib/routine-errors';
import { simulationCodeKey } from '@/lib/routine-model';
import { formatStayDate } from '@/lib/stay-dates';
import { cn } from '@/lib/utils';
import { useRoutines } from '@/queries/routines';
import type { BookingListItem, RoutineSimulationResult } from '@/types';
import { actionTextKey, changesStay, cleaningRoutine, cleaningRoutineOf, customRoutine, EMPTY_STEPS, hasLiveCleaning, messagesOf, NEW_MESSAGE, proposedRoutine, stepsComplete, stepsOf, trialOutcome, type AutomationKind, type CustomSteps } from './automation-model';
import { Actions, Flow, ModeChoice, ModuleNeeded, StepBar, type AutomationStepProps } from './automation-parts';
import { CustomFlow } from './custom-steps';
import { deleteDraftMessages, saveDraftMessages, type DraftMessage } from './message-drafts';
import { RoutineConversation } from './routine-conversation';
import { ROUTINES_PATH, useRoutinesPlace } from './use-automation-offers';
import { useRoutineConversation } from './use-routine-conversation';

type Mode = 'live' | 'test';
type Trial = { booking: BookingListItem; result: RoutineSimulationResult };

const TRIAL_BOOKINGS = 8;
const TEXT_LENGTH = 500;
const NO_CLEANER = 'routine_cleaning_not_configured';
const IDEAS = ['longStay', 'review', 'groups', 'arrival'] as const;

export function RoutineAutomation({ kind, text: initialText = '', subjectId, subject, needsModule, onBack, onClose, onDone, onBusy, onPick }: AutomationStepProps & { kind: 'cleaning' | 'custom'; text?: string; subjectId?: string; subject?: string; onPick: (kind: AutomationKind) => void }) {
  const { t, i18n } = useTranslation();
  const routinesPlace = useRoutinesPlace();
  const id = useId();
  const queryClient = useQueryClient();
  const custom = kind === 'custom';
  const { flags } = useFeatureFlags();
  const [byHand, setByHand] = useState(false);
  const talks = custom && flags.routineProposals && !byHand;
  const conversation = useRoutineConversation();
  const talking = talks && conversation.turns.length > 0;
  const proposal = talking && conversation.answer !== 'failed' ? conversation.answer?.routine ?? null : null;
  const routines = useRoutines(!custom && !needsModule);
  const already = !custom && hasLiveCleaning(routines.data);
  const existing = custom ? undefined : cleaningRoutineOf(routines.data);
  const [written, setWritten] = useState<string | null>(custom ? initialText : null);
  const text = written ?? existing?.agentObjective ?? t('automation.cleaning.say');
  const [steps, setSteps] = useState<CustomSteps | null>(null);
  const [notice, setNotice] = useState<'ready' | 'partial' | 'byHand' | null>(null);
  const [step, setStep] = useState(0);
  const [mode, setMode] = useState<Mode>('live');
  const [startNow, setStartNow] = useState(true);
  const [trials, setTrials] = useState<Trial[]>([]);
  const [pending, setPending] = useState<'read' | 'try' | 'activate' | 'leave' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cleanersOpen, setCleanersOpen] = useState(false);
  // The routine made only to be tried: it goes away with the panel unless it is switched on.
  const draftId = useRef<string | null>(null);
  // The messages written for it go away with it: a template no routine uses is only noise in the list of the host.
  const messageIds = useRef<string[]>([]);
  const gone = useRef(false);
  const activating = useRef(false);
  const reading = useRef(0);
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['routines'] });

  const dropDraft = useCallback(() => {
    const left = draftId.current;
    draftId.current = null;
    const messages = messageIds.current;
    messageIds.current = [];
    if (!left && messages.length === 0) return Promise.resolve();
    return (left ? routinesApi.delete(left) : Promise.resolve()).catch(() => undefined)
      .then(() => deleteDraftMessages(messages))
      .then(() => queryClient.invalidateQueries({ queryKey: ['routines'] }))
      .then(() => undefined);
  }, [queryClient]);

  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      reading.current += 1;
      if (!activating.current) void dropDraft();
    };
  }, [dropDraft]);

  const read = async (words: string) => {
    if (talks) {
      conversation.send(words);
      return;
    }
    const turn = ++reading.current;
    setWritten(words);
    setError(null);
    setPending('read');
    try {
      const next = stepsOf(await routinesApi.draft(words.trim()), words);
      if (turn !== reading.current) return;
      setSteps(next);
      setNotice(next.event && next.action ? 'ready' : 'partial');
    } catch {
      if (turn !== reading.current) return;
      setSteps(EMPTY_STEPS);
      setNotice('byHand');
    }
    setPending(null);
  };

  useEffect(() => {
    // What was written in «Chiedi a CasaZen» is read once, when the panel opens.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (custom && initialText.trim() && !needsModule) void read(initialText);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const run = async (what: 'try' | 'activate', work: () => Promise<void>) => {
    setPending(what);
    setError(null);
    onBusy(true);
    try {
      await work();
    } catch (failure) {
      setError(describeRoutineError(failure, t) ?? t(what === 'try' ? 'automation.trial.error' : 'automation.activate.error'));
    } finally {
      setPending(null);
      onBusy(false);
    }
  };

  const tryIt = () => run('try', async () => {
    const messages: DraftMessage[] = proposal
      ? messagesOf(proposal).map((action, index) => ({ name: proposal.name, language: action.language ?? i18n.language, body: conversation.bodies[index].trim() }))
      : custom && steps?.action === 'MessageToGuest' && steps.templateId === NEW_MESSAGE
        ? [{ name: text.trim(), language: i18n.language.slice(0, 2), body: steps.body.trim() }]
        : [];
    if (messageIds.current.length > 0) await dropDraft();
    if (messages.length > 0) {
      await saveDraftMessages(messages, messageIds.current);
      if (gone.current) {
        void dropDraft();
        return;
      }
    }
    const dto = proposal ? proposedRoutine(proposal, messageIds.current)
      : custom ? customRoutine(steps ?? EMPTY_STEPS, text, messageIds.current[0]) : cleaningRoutine(t('automation.kind.cleaning.title'), text);
    // Always on a copy: a routine of the organization changes only with «Attiva».
    if (draftId.current) await routinesApi.update(draftId.current, dto);
    else draftId.current = (await routinesApi.create(dto)).id;
    if (gone.current) {
      void dropDraft();
      return;
    }
    const routineId = draftId.current;
    const bookings = await bookingsApi.search({ page: 1, pageSize: TRIAL_BOOKINGS });
    setTrials(await Promise.all(bookings.items.slice(0, TRIAL_BOOKINGS).map(async (booking) => ({ booking, result: await routinesApi.simulate(routineId, { bookingId: booking.id }) }))));
    setStep(1);
  });

  const activate = () => run('activate', async () => {
    const routineId = existing?.id ?? draftId.current;
    if (!routineId) return;
    activating.current = true;
    try {
      if (existing && existing.agentObjective !== text.trim()) await routinesApi.update(existing.id, { agentObjective: text.trim() });
      await routinesApi.setTestMode(routineId, mode === 'test');
      try {
        await routinesApi.setActive(routineId, true);
      } catch (failure) {
        // The answer can be lost after the routine was switched on: only the list says it, and what is on is never thrown away.
        const list = await routinesApi.getAll().catch(() => null);
        if (!list) { draftId.current = null; messageIds.current = []; }
        if (!list?.some((routine) => routine.id === routineId && routine.active)) throw failure;
      }
      if (existing) void dropDraft();
      else { draftId.current = null; messageIds.current = []; }
    } finally {
      activating.current = false;
      if (gone.current) void dropDraft();
    }
    void refresh();
    let body = t('automation.done.body');
    if (starts && startNow && subjectId) {
      // The routine is on whatever happens now: only this cleaning is said not to be asked for.
      const started = await routinesApi.start(routineId, subjectId).catch(() => null);
      body = t(started === null ? 'automationMore.started.unknown' : started.done ? 'automationMore.cleaning.started' : 'automationMore.cleaning.notStarted');
      for (const key of ['stay-tasks', 'stay-journey', 'service-requests', 'dashboard', 'internal-activities', 'work-log', 'booking-cleaning']) void queryClient.invalidateQueries({ queryKey: [key] });
    }
    onDone(mode === 'live'
      ? { title: t('automation.done.ai'), body }
      : { title: t('automation.done.test'), body: t('automation.done.testBody') });
  });

  const outcomeText = (result: RoutineSimulationResult): string => {
    const outcome = trialOutcome(result);
    if (outcome.would) {
      return outcome.cleaner ? t('automation.trial.wouldAsk', { name: outcome.cleaner })
        : t(changesStay(result.actions) ? 'automation.trial.wouldIfAsked' : 'automation.trial.would', { action: result.actions.filter((action) => action.type !== 'Wait').map((action) => t(actionTextKey(action.type))).join(', ') });
    }
    if (!outcome.stopped) return t('automation.trial.unmatched');
    const why = simulationCodeKey(outcome.code);
    return why ? t(why) : t('automation.trial.stopped');
  };
  const noCleaner = trials.some(({ result }) => result.actions.some((action) => action.code === NO_CLEANER));
  const ready = talks ? proposal !== null && conversation.bodies.every((body) => body.trim() !== '') : custom ? steps !== null && stepsComplete(steps) && text.trim() !== '' : text.trim() !== '' && routines.isSuccess && !already;
  const busy = pending !== null;
  const starts = !custom && mode === 'live' && Boolean(subjectId);

  return (
    <>
      <StepBar steps={[t('automation.steps.what'), t('automation.steps.trial'), t('automation.steps.activate')]} current={step} />

      {step === 0 ? (
        <div className="space-y-5">
          {talking ? (
            <RoutineConversation conversation={conversation} onPick={onPick}
              onManual={() => { setWritten(conversation.turns[0].text); setSteps(EMPTY_STEPS); setNotice(null); setByHand(true); }} />
          ) : null}
          {talking ? null : <div className="space-y-2">
            <Label htmlFor={id} className="text-base font-semibold">{t(custom ? 'automation.custom.label' : 'automation.steps.what')}</Label>
            <Textarea id={id} rows={3} maxLength={TEXT_LENGTH} value={text} disabled={needsModule} aria-describedby={custom ? `${id}-hint` : undefined} data-testid="automation-text"
              onChange={(event) => {
                reading.current += 1;
                setPending(null);
                setWritten(event.target.value);
                if (custom && !byHand) { setSteps(null); setNotice(null); }
              }} />
            {custom ? <p id={`${id}-hint`} className="text-sm text-muted-foreground">{t('automation.custom.hint')}</p> : null}
          </div>}
          {custom && !talking && !steps && pending !== 'read' ? (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">{t('automation.custom.ideas')}</p>
              <div className="flex flex-wrap gap-2">
                {IDEAS.map((idea) => (
                  <Button key={idea} type="button" variant="outline" disabled={needsModule} className="h-auto min-h-11 whitespace-normal text-left" onClick={() => void read(t(`automation.custom.idea.${idea}.text`))}>
                    {t(`automation.custom.idea.${idea}.name`)}
                  </Button>
                ))}
              </div>
            </div>
          ) : null}
          {pending === 'read' ? (
            <p role="status" className="flex items-center gap-2 text-sm"><Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />{t('automation.custom.reading')}</p>
          ) : notice ? <p role="status" className="text-sm font-medium" data-testid="automation-notice">{t(`automation.custom.${notice}`)}</p> : null}
          {custom ? (steps ? <CustomFlow steps={steps} onChange={setSteps} /> : null) : (
            <Flow when={t('automation.cleaning.when')} does={t('automation.cleaning.does')} fail={t('automation.cleaning.fail')} />
          )}
          {already && !needsModule ? <Alert variant="info" data-testid="automation-already"><Link to={ROUTINES_PATH} className="font-semibold underline">{t('automation.cleaning.already', { place: routinesPlace })}</Link></Alert> : null}
          {routines.isError ? (
            <Alert variant="danger" data-testid="automation-load-error">
              {t('automation.cleaning.loadError')} <button type="button" className="min-h-11 font-semibold underline" onClick={() => void routines.refetch()}>{t('automation.retry')}</button>
            </Alert>
          ) : null}
          {needsModule ? <ModuleNeeded onClose={onClose} /> : null}
        </div>
      ) : step === 1 ? (
        <div className="space-y-4" aria-live="polite" data-testid="automation-trial">
          <p className="text-muted-foreground">{t(trials.length ? 'automation.trial.intro' : 'automation.trial.none')}</p>
          <ul role="list" className="divide-y">
            {trials.map(({ booking, result }) => {
              const outcome = trialOutcome(result);
              const Icon = outcome.would ? Check : outcome.stopped ? CircleAlert : Minus;
              return (
                <li key={booking.id} className="flex gap-3 py-3.5" data-testid="automation-trial-booking">
                  <span aria-hidden="true" className={cn('grid size-7 shrink-0 place-items-center rounded-full', outcome.would ? 'bg-success-soft text-success-foreground' : outcome.stopped ? 'bg-warning-soft text-warning-foreground' : 'bg-muted text-muted-foreground')}>
                    <Icon className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-semibold wrap-anywhere">
                      {[booking.propertyName, booking.bookingCode, formatStayDate(booking.checkInDate, i18n.language)].filter(Boolean).join(' · ')}
                    </p>
                    <p className="text-sm text-muted-foreground wrap-anywhere">{outcomeText(result)}</p>
                  </div>
                </li>
              );
            })}
          </ul>
          {noCleaner ? <Button type="button" variant="outline" className="min-h-11" onClick={() => setCleanersOpen(true)} data-testid="automation-cleaners">{t('automation.cleaning.choose')}</Button> : null}
          <BulkCleaningDialog open={cleanersOpen} routineLink={false} onOpenChange={(open) => { setCleanersOpen(open); if (!open) void tryIt(); }} />
        </div>
      ) : (
        <div className="space-y-4">
          <ModeChoice<Mode>
            legend={t('automation.activate.freedom')}
            value={mode}
            onChange={setMode}
            options={[
              { value: 'live', label: t('automation.activate.live'), hint: t('automation.activate.liveHint') },
              { value: 'test', label: t('automation.activate.test'), hint: t('automation.activate.testHint') },
            ]}
          />
          {starts ? (
            <div className="flex min-h-11 items-center gap-2.5" data-testid="automation-start">
              <Checkbox id={`${id}-start`} checked={startNow} onCheckedChange={(checked) => setStartNow(checked === true)} />
              <Label htmlFor={`${id}-start`} className="wrap-anywhere">{t('automationMore.cleaning.start', { subject: subject ?? t('automationMore.thisWork') })}</Label>
            </div>
          ) : null}
          <p className="text-sm text-muted-foreground">{t('automation.activate.where', { place: routinesPlace })}</p>
        </div>
      )}

      {error ? <Alert variant="danger" className="mt-4" data-testid="automation-error">{error}</Alert> : null}

      <Actions>
        {step === 0 ? (
          <>
            <Button type="button" variant="outline" disabled={pending === 'try'} onClick={onBack ?? onClose}>{t(onBack ? 'automation.back' : 'automation.cancel')}</Button>
            {needsModule ? null : custom && !talking && !steps ? (
              <Button type="button" disabled={!text.trim() || busy} onClick={() => void read(text)} data-testid="automation-read">{t(talks ? 'automation.talk.start' : 'automation.custom.read')}</Button>
            ) : talking && !proposal ? null : (
              <Button type="button" disabled={!ready || (busy && pending !== 'try')} loading={pending === 'try'} onClick={() => void tryIt()} data-testid="automation-next">{t('automation.try')}</Button>
            )}
          </>
        ) : (
          <>
            <Button type="button" variant="outline" disabled={busy} onClick={() => { setError(null); setStep(step - 1); }}>{t('automation.back')}</Button>
            {step === 1
              ? <Button type="button" disabled={busy} onClick={() => setStep(2)} data-testid="automation-next">{t('automation.next')}</Button>
              : <Button type="button" loading={pending === 'activate'} onClick={() => void activate()} data-testid="automation-activate">{t('automation.activateAction')}</Button>}
          </>
        )}
      </Actions>
    </>
  );
}
