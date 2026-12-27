import { lazy, Suspense, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Clock, X, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { ErrorState } from '@/components/shared/error-state';
import { Button } from '@/components/ui/button';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { getHttpStatus } from '@/lib/api-errors';
import { cn } from '@/lib/utils';
import { useAgentFlow, useAgentRun, useCancelAgentRun, useResumeAgentRun, useTakeOverAgentRun } from '@/queries/agents.queries';
import type { AgentRunDetail, AgentRunStep } from '@/types/agents.types';
import { deadlineText, isAsking, isLeftToYou, isOpenRun, mayAnswer, momentText, storyTime } from './agents-model';
import { agentFlowPath, agentTabPath } from './agents-paths';
import { AgentDetailHeader, PhoneActions } from './components/agent-detail-header';
import { AgentCard, CheckList, FactList, RunStatusPill } from './components/agent-parts';
import { ListLoading } from './components/list-states';
import { QuestionCard } from './components/question-card';
import { useAgentAccess, useAgentsBase } from './use-agents-base';
import { kindLook } from './components/agent-looks';
import { resultsOf } from './results/proof-model';
import { StepProof } from './results/step-proof';
import { useAgentText } from './use-agent-text';

const RunResults = lazy(() => import('./results/run-results'));

export function AgentRunPage() {
  const { t } = useTranslation();
  const { runId = '' } = useParams<{ runId: string }>();
  const base = useAgentsBase();
  const query = useAgentRun(runId);
  const parent = { label: t('agents.tabs.runs'), to: agentTabPath(base, 'runs') };

  if (query.isPending) return <div className="space-y-6"><AgentDetailHeader title={t('agents.run.title')} parent={parent} /><ListLoading testId="agent-run-loading" /></div>;
  if (!query.data) {
    const gone = getHttpStatus(query.error) === 404;
    return (
      <div className="space-y-6">
        <AgentDetailHeader title={t('agents.run.title')} parent={parent} />
        <ErrorState title={t(gone ? 'agents.run.gone' : 'agents.run.loadError')} error={gone ? undefined : query.error} onRetry={gone ? undefined : () => void query.refetch()} testId="agent-run-error" />
        {gone ? <Button asChild variant="outline" className="min-h-11"><Link to={parent.to}>{t('agents.run.backToList')}</Link></Button> : null}
      </div>
    );
  }
  return <Run key={runId} run={query.data} />;
}

function Run({ run }: { run: AgentRunDetail }) {
  const { t, i18n } = useTranslation();
  const say = useAgentText();
  const base = useAgentsBase();
  const { canWrite } = useAgentAccess();
  const flow = useAgentFlow(run.flowId);
  const cancel = useCancelAgentRun();
  const takeOver = useTakeOverAgentRun();
  const resume = useResumeAgentRun();
  const [cancelling, setCancelling] = useState(false);
  const storyRef = useRef<HTMLDivElement>(null);
  const busy = cancel.isPending || takeOver.isPending || resume.isPending;
  const open = isOpenRun(run.status);
  const handedOver = run.status === 'handedOver';
  const managesFlow = run.canResume || flow.data?.canEdit === true;
  const title = run.subject?.label ?? run.flowName;
  const moment = (instant: string) => say(momentText(instant, i18n.language));
  const deadline = open ? deadlineText(run.deadline, i18n.language) : null;
  const maxSteps = flow.data?.limits.maxSteps;

  // Taking a job over ends it for CasaZen as cancelling does: the server allows the two together.
  const canTakeOver = open && run.canCancel;

  const buttons = canWrite && (run.canCancel || run.canResume) ? (
    <>
      {run.canCancel ? <Button type="button" variant="outline" disabled={busy} onClick={() => setCancelling(true)} data-testid="agent-run-cancel">{t('agents.run.cancel')}</Button> : null}
      {run.canResume ? <Button type="button" loading={resume.isPending} disabled={busy} onClick={() => resume.mutate(run.id)} data-testid="agent-run-resume">{t('agents.run.resume')}</Button> : null}
      {canTakeOver ? <Button type="button" variant="outline" loading={takeOver.isPending} disabled={busy} onClick={() => takeOver.mutate(run.id)} data-testid="agent-run-take-over">{t('agents.run.takeOver')}</Button> : null}
    </>
  ) : null;

  return (
    <div className="space-y-6 max-md:space-y-3.5" data-testid="agent-run-page">
      <AgentDetailHeader title={title} parent={{ label: run.flowName, to: agentFlowPath(base, run.flowId) }} status={<span aria-live="polite"><RunStatusPill run={run} managesFlow={managesFlow} /></span>} actions={buttons} />

      {isAsking(run) ? <QuestionCard key={run.question.id} run={run} place="run" canAnswer={mayAnswer(run.question, canWrite)} onAnswered={() => storyRef.current?.focus()} /> : handedOver ? (
        <p role="status" className="rounded-lg bg-warning-soft px-5 py-4 text-sm text-warning-foreground" data-testid="agent-run-handed-over">
          <strong className="block text-base font-semibold">{isLeftToYou(run, managesFlow) ? t('agents.run.yours') : run.assignee?.name ? t('agents.run.othersNamed', { name: run.assignee.name }) : t('agents.run.others')}</strong>{t(run.canResume ? 'agents.run.yoursText' : flow.data?.canEdit === false ? 'agents.run.yoursOthers' : 'agents.run.yoursOnly')}
        </p>
      ) : run.status === 'failed' ? (
        <p role="status" className="rounded-lg border border-danger-border bg-danger-soft px-5 py-4 text-sm text-danger-foreground" data-testid="agent-run-failed">
          <strong className="block text-base font-semibold">{t('agents.run.notReached')}</strong>{run.steps.at(-1)?.detail ?? t('agents.run.notReachedText')}
        </p>
      ) : null}

      <div ref={storyRef} tabIndex={-1} className="grid items-start gap-6 outline-none max-md:gap-3.5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-5 max-md:space-y-3.5">
          {resultsOf(run.steps).length > 0 ? <Suspense fallback={<ListLoading testId="agent-results-loading" />}><RunResults run={run} /></Suspense> : null}
          <AgentCard title={t('agents.run.story')} testId="agent-run-story">
            {run.steps.length === 0
              ? <p className="text-sm text-(--stone-700)">{t('agents.run.noSteps')}</p>
              : <Story run={run} moment={(instant) => say(storyTime(instant, i18n.language))} />}
          </AgentCard>
        </div>
        <div className="min-w-0 space-y-5 max-md:space-y-3.5">
          <AgentCard title={t('agents.flow.goal')} testId="agent-run-goal">
            {run.checks.length > 0
              ? <CheckList items={run.checks.map(({ code, label, ok }) => ({ key: code, label, ok }))} />
              : <p className="text-sm font-medium wrap-anywhere">{run.goal}</p>}
          </AgentCard>
          <AgentCard title={t('agents.run.details')}>
            <FactList facts={[
              { term: t('agents.run.started'), value: moment(run.startedAt) },
              ...(deadline ? [{ term: t('agents.run.deadline'), value: say(deadline) }] : []),
              ...(run.endedAt ? [{ term: t('agents.run.ended'), value: moment(run.endedAt) }] : []),
              { term: t('agents.run.flow'), value: t('agents.versions.number', { number: run.version }) },
              { term: t('agents.run.steps'), value: maxSteps ? t('agents.run.stepsOf', { done: run.steps.length, max: maxSteps }) : String(run.steps.length) },
            ]} />
          </AgentCard>
        </div>
      </div>
      {buttons ? <PhoneActions>{buttons}</PhoneActions> : null}

      <ConfirmationDialog
        open={cancelling}
        onOpenChange={setCancelling}
        title={t('agents.run.cancelTitle')}
        description={t('agents.run.cancelText')}
        confirmLabel={t('agents.run.cancel')}
        cancelLabel={t('agents.run.keep')}
        variant="destructive"
        isLoading={cancel.isPending}
        onConfirm={async () => { await cancel.mutateAsync(run.id); }}
      />
    </div>
  );
}

function stepLook(step: AgentRunStep, waiting: boolean): { icon: LucideIcon; tone: string } {
  if (waiting) return { icon: Clock, tone: 'bg-[#fdf0d8] text-[#8a4b05]' };
  if (step.outcome === 'failed' || step.outcome === 'rejected') return { icon: X, tone: 'bg-(--stone-50) text-(--stone-700)' };
  return kindLook(step.kind);
}

function Story({ run, moment }: { run: AgentRunDetail; moment: (instant: string) => string }) {
  const { t } = useTranslation();
  const receipts = useFeatureFlags().flags.agentBrowser === true;
  const last = run.steps.length - 1;
  return (
    <ol role="list">
      {run.steps.map((step, index) => {
        const waiting = index === last && step.outcome === 'needsConfirmation' && isOpenRun(run.status);
        const { icon: Icon, tone } = stepLook(step, waiting);
        const actor = step.actor ? t(step.kind === 'routine' ? 'agents.run.byRoutine' : step.kind === 'agent' || step.kind === 'check' ? 'agents.run.byAgent' : 'agents.run.by', { name: step.actor }) : null;
        return (
          <li key={step.number} className={cn('relative flex gap-3.5 pb-5.5 last:pb-0', index < last && "before:absolute before:bottom-0 before:left-[17px] before:top-9 before:w-0.5 before:bg-(--stone-200) before:content-['']")}>
            <span aria-hidden="true" className={cn('grid size-9 shrink-0 place-items-center rounded-full', tone)}><Icon className="size-[18px]" /></span>
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-semibold wrap-anywhere">{step.title}</p>
              <p className="text-[13px] text-(--stone-600)">{[waiting ? null : actor, waiting ? t('agents.run.now') : moment(step.at)].filter(Boolean).join(' · ')}</p>
              {step.outcome === 'ok' || waiting ? null : <p className={step.outcome === 'rejected' ? 'sr-only' : 'text-[13px] font-semibold text-(--stone-700)'}>{t(`agents.run.outcome.${step.outcome}`)}</p>}
              {step.detail ? <p className="mt-1.5 rounded-md bg-(--stone-50) px-3 py-2.5 text-sm wrap-anywhere">{step.detail}</p> : null}
              <StepProof proof={step.proof} receipts={receipts} />
            </div>
          </li>
        );
      })}
    </ol>
  );
}
