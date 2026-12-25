import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Clock, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { RoutineSimulatedActions } from '@/components/routines/RoutineSimulation';
import { Button } from '@/components/ui/button';
import { useWorkspace } from '@/hooks/use-workspace';
import { getProblemMessage } from '@/lib/api-errors';
import { describeRoutineError } from '@/lib/routine-errors';
import { simulationVerdictKey } from '@/lib/routine-model';
import { cn } from '@/lib/utils';
import { useRunAgentFlow, useTestAgentFlow } from '@/queries/agents.queries';
import { useSimulateRoutine } from '@/queries/routines';
import type { Routine, RoutineSimulationResult } from '@/types';
import type { AgentFlowSummary, AgentTestResult } from '@/types/agents.types';
import type { RunnableCase } from '../agents-model';
import { agentRunPath } from '../agents-paths';
import type { RunnableFlow } from '../agents-store';
import { useAgentsBase } from '../use-agents-base';
import { AgentPanel } from './agent-panel';
import { BookingChoice } from './booking-choice';
import { HomeChoice } from './home-choice';

const OUTCOME = {
  ok: { icon: Check, tone: 'bg-success-soft text-success-foreground' },
  ask: { icon: Clock, tone: 'bg-[#fdf0d8] text-[#8a4b05]' },
  fail: { icon: X, tone: 'bg-danger-soft text-danger-foreground' },
} as const;

type Outcome = keyof typeof OUTCOME;

function Verdict({ outcome, title, detail }: { outcome: Outcome; title: string; detail?: ReactNode }) {
  const { t } = useTranslation();
  const { icon: Icon, tone } = OUTCOME[outcome];
  return (
    <div className="flex items-start gap-3">
      <span className={cn('grid size-9 shrink-0 place-items-center rounded-full', tone)}>
        <Icon aria-hidden="true" className="size-4" />
        <span className="sr-only">{t(`agents.test.outcome.${outcome}`)}</span>
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-semibold wrap-anywhere">{title}</p>
        {detail ? <div className="mt-0.5 text-sm text-(--stone-700) wrap-anywhere">{detail}</div> : null}
      </div>
    </div>
  );
}

function RoutineOutcome({ result }: { result: RoutineSimulationResult }) {
  const { t } = useTranslation();
  const works = !result.code && result.conditionsMatched && result.wouldExecute && !result.actions.some((action) => action.wouldBlock);
  const onlyMessage = works && result.actions.length === 1 && result.actions[0].type === 'MessageToGuest';
  return (
    <>
      <Verdict
        outcome={works ? 'ok' : 'ask'}
        title={t(onlyMessage ? 'agents.test.wouldSend' : simulationVerdictKey(result))}
        detail={result.active === false ? t('routines.flow.inactiveNotice') : result.testMode ? t('routines.flow.testModeNotice') : undefined}
      />
      {onlyMessage ? null : <RoutineSimulatedActions result={result} />}
    </>
  );
}

function CasesOutcome({ result }: { result: AgentTestResult }) {
  const { t } = useTranslation();
  if (result.cases.length === 0) return <p className="text-sm">{t('agents.test.noCases')}</p>;
  return (
    <>
      {result.cases.length > 1 ? <p className="text-sm font-semibold">{t('agents.test.summary', result.summary)}</p> : null}
      <ul role="list" className="space-y-4">
        {result.cases.map((testCase, index) => <li key={index}><Verdict outcome={testCase.outcome} title={testCase.label} detail={testCase.detail} /></li>)}
      </ul>
    </>
  );
}

interface TestPanelProps {
  flow: Pick<AgentFlowSummary, 'id' | 'name' | 'usesAi'>;
  /** The routine the flow is made of, when it is only that: it is tried on a booking, as always. */
  routine?: Routine;
  onClose: () => void;
}

/** «Prova»: what the flow would do on a real booking. Nothing leaves the app. */
export function TestPanel({ flow, routine, onClose }: TestPanelProps) {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  const canRead = hasPermission('short-rent', 'booking.read');
  const [bookingId, setBookingId] = useState('');
  const simulate = useSimulateRoutine();
  const test = useTestAgentFlow();
  const attempt = routine ? simulate : test;
  const ready = routine ? canRead && bookingId !== '' : true;

  function run() {
    if (routine) simulate.mutate({ id: routine.id, payload: { bookingId } });
    else test.mutate({ id: flow.id, subjectId: bookingId || undefined });
  }
  function choose(id: string) {
    setBookingId(id);
    simulate.reset();
    test.reset();
  }

  const problem = !attempt.isError ? null : routine
    ? describeRoutineError(attempt.error, t) ?? t('routines.simulateError')
    : getProblemMessage(attempt.error, t) ?? t('agents.test.error');

  return (
    <AgentPanel
      title={t('agents.test.title', { name: flow.name })}
      busy={attempt.isPending}
      onClose={onClose}
      testId="agent-test-panel"
      footer={(
        <>
          <Button type="button" variant="outline" disabled={attempt.isPending} onClick={onClose}>{t('agents.close')}</Button>
          <Button type="button" disabled={!ready} loading={attempt.isPending} onClick={run} data-testid="agent-test-run">{t(attempt.isSuccess ? 'agents.test.again' : 'agents.test.run')}</Button>
        </>
      )}
    >
      {canRead
        ? <BookingChoice value={bookingId} onChange={choose} disabled={attempt.isPending} withoutLabel={routine ? undefined : t('agents.test.latestCases')} />
        : <p role="status" className="text-sm">{t(routine ? 'routines.flow.noBookingAccess' : 'agents.test.onLatestCases')}</p>}
      <div aria-live="polite" className="space-y-4 empty:hidden">
        {routine && simulate.data ? <RoutineOutcome result={simulate.data} /> : null}
        {!routine && test.data ? <CasesOutcome result={test.data} /> : null}
      </div>
      {problem ? <p role="alert" className="text-sm text-danger-foreground">{problem}</p> : null}
      <p className="text-sm">{t('agents.test.sendsNothing')}</p>
    </AgentPanel>
  );
}

export function RunNowPanel({ flow, subject, onClose }: { flow: RunnableFlow; subject: RunnableCase; onClose: () => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const base = useAgentsBase();
  const [subjectId, setSubjectId] = useState('');
  const run = useRunAgentFlow();
  return (
    <AgentPanel
      title={t('agents.runNow.title', { name: flow.name })}
      withAi={flow.usesAi}
      busy={run.isPending}
      onClose={onClose}
      testId="agent-run-panel"
      footer={(
        <>
          <Button type="button" variant="outline" disabled={run.isPending} onClick={onClose}>{t('agents.cancel')}</Button>
          <Button type="button" disabled={!subjectId} loading={run.isPending} data-testid="agent-run-start"
            onClick={() => run.mutate({ id: flow.id, subjectType: subject, subjectId }, { onSuccess: (started) => void navigate(agentRunPath(base, started.id)) })}>
            {t('agents.runNow.start')}
          </Button>
        </>
      )}
    >
      {subject === 'booking'
        ? <BookingChoice value={subjectId} onChange={setSubjectId} disabled={run.isPending} />
        : <HomeChoice value={subjectId} onChange={setSubjectId} disabled={run.isPending} />}
      <p className="text-sm">{t(`agents.runNow.hint.${flow.autonomy}`)}</p>
    </AgentPanel>
  );
}
