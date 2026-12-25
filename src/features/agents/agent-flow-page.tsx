import { Suspense, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Ellipsis, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useRoutineDesk } from '@/components/routines/use-routine-desk';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { ErrorState } from '@/components/shared/error-state';
import { Button } from '@/components/ui/button';
import { useAutomationStore } from '@/features/automation/automation-store';
import { useAutomationOffers } from '@/features/automation/use-automation-offers';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { getHttpStatus } from '@/lib/api-errors';
import { useAgentFlow, useAgentFlowBusy, useDeleteAgentFlow, useDuplicateAgentFlow, usePauseAgentFlow, useRestoreAgentFlow } from '@/queries/agents.queries';
import { useRoutineIdsBeingWritten, useRoutines } from '@/queries/routines';
import { useCurrentUser } from '@/queries/use-users';
import type { AgentFlowDetail } from '@/types/agents.types';
import { caseOf, flowAuthor, hasAgents, isRoutineOnly, routineVersionOf } from './agents-model';
import { agentFlowPath, agentTabPath } from './agents-paths';
import { useAgentScreens, type AgentBuilderRequest } from './agents-screens';
import { automationKindOf } from './builtin-automation';
import { ActionsPanel, type FlowAction } from './components/actions-panel';
import { AgentAutomations } from './components/agent-automations';
import { AgentDetailHeader, PhoneActions } from './components/agent-detail-header';
import { AgentCard, FlowStatusPill } from './components/agent-parts';
import { AutonomyPanel } from './components/autonomy-panel';
import { BuiltinActions, BuiltinFacts } from './components/builtin-panel';
import { AutonomyCard, GoalCard, ScriptCards, ScriptFacts, StartAndAskCards, StatsCard, VersionsCard, WebhookFacts } from './components/flow-facts';
import { AddressBar, FlowImprovementBar, FlowNoticeBar } from './components/flow-bars';
import { FlowSteps } from './components/flow-steps';
import { ListLoading } from './components/list-states';
import { LatestExecutions, RoutineFlowCard } from './components/routine-flow';
import { RUNS_FLOW_PARAM } from './components/runs-tab';
import { RunNowPanel, TestPanel } from './components/try-panels';
import { IncomingWebhookPanel, OutgoingWebhookPanel } from './components/webhook-panels';
import { useAgentAccess, useAgentsBase } from './use-agents-base';
import { useAuthorText } from './use-agent-text';

export function AgentFlowPage() {
  const { t } = useTranslation();
  const { flowId = '' } = useParams<{ flowId: string }>();
  const base = useAgentsBase();
  const query = useAgentFlow(flowId);

  if (query.isPending) return <div className="space-y-6"><AgentDetailHeader title={t('nav.agents')} /><ListLoading testId="agent-flow-loading" /></div>;
  if (!query.data) {
    const gone = getHttpStatus(query.error) === 404;
    return (
      <div className="space-y-6">
        <AgentDetailHeader title={t('nav.agents')} />
        <ErrorState title={t(gone ? 'agents.flow.gone' : 'agents.flow.loadError')} error={gone ? undefined : query.error} onRetry={gone ? undefined : () => void query.refetch()} testId="agent-flow-error" />
        {gone ? <Button asChild variant="outline" className="min-h-11"><Link to={base}>{t('agents.flow.backToList')}</Link></Button> : null}
      </div>
    );
  }
  return query.data.builtin !== null ? <BuiltinFlow flow={query.data} /> : <Flow key={flowId} flow={query.data} />;
}

function BuiltinFlow({ flow }: { flow: AgentFlowDetail }) {
  const offers = useAutomationOffers();
  const open = useAutomationStore((state) => state.open);
  const kind = automationKindOf(flow.builtin);
  const actions = <BuiltinActions flow={flow} onEdit={kind && offers[kind] ? () => open({ kind }) : undefined} />;
  return (
    <div className="space-y-6 max-md:space-y-3.5" data-testid="agent-flow-page">
      <AgentDetailHeader title={flow.name} status={<FlowStatusPill status={flow.status} />} actions={actions} />
      <AgentCard className="max-w-3xl"><div className="space-y-5"><BuiltinFacts flow={flow} /></div></AgentCard>
      <PhoneActions>{actions}</PhoneActions>
      <AgentAutomations />
    </div>
  );
}

type OpenPanel = 'actions' | 'test' | 'run' | 'autonomy' | 'activate' | 'delete' | 'routineOnly' | 'webhookIn' | 'webhookOut' | null;

function Flow({ flow }: { flow: AgentFlowDetail }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const base = useAgentsBase();
  const phone = useMediaQuery(PHONE_QUERY);
  const { user } = useCurrentUser();
  const { canWrite } = useAgentAccess();
  const { builder: Builder } = useAgentScreens();
  const authorText = useAuthorText();
  const { flags } = useFeatureFlags();
  const [panel, setPanel] = useState<OpenPanel>(null);
  const [building, setBuilding] = useState<AgentBuilderRequest | null>(null);
  const pause = usePauseAgentFlow();
  const duplicate = useDuplicateAgentFlow();
  const remove = useDeleteAgentFlow();
  const restore = useRestoreAgentFlow();
  const routinesBusy = useRoutineIdsBeingWritten();
  const flowBusy = useAgentFlowBusy();
  const desk = useRoutineDesk({ onDeleted: () => void navigate(base, { replace: true }) });

  const { routine } = flow;
  const routineOnly = isRoutineOnly(flow) && routine !== null;
  const busy = flowBusy || (routine !== null && routinesBusy.has(routine.id));
  const canEdit = canWrite && flow.canEdit;
  const otherRoutines = useRoutines(canEdit && flow.definition.steps.some((step) => step.routine !== undefined && step.routine !== flow.routineId));
  const openable = canEdit ? [...(routine ? [routine] : []), ...(otherRoutines.data ?? []).filter(({ id }) => id !== routine?.id)] : [];
  const working = flow.status === 'active' || flow.status === 'testing';
  const subject = caseOf(flow.definition);
  const canStart = flow.status === 'active';
  const routineVersion = routineVersionOf(flow);
  const newAddress = flags.agentWebhooks ? flow.webhooks.find((webhook) => !webhook.confirmed) : undefined;
  const mine = flowAuthor(flow, user?.id) !== 'others';
  const close = () => setPanel(null);
  const build = (request: Omit<AgentBuilderRequest, 'flowId'>) => setBuilding({ ...request, flowId: flow.id });

  // The routine keeps its own rules: turned on for real it asks first, with the list of what it is going to do.
  const start = () => (routineOnly ? desk.changeMode(routine, { active: true }) : setPanel('activate'));
  const stop = () => (routineOnly ? desk.changeMode(routine, { active: false }) : pause.mutate(flow.id));
  const copy = () => duplicate.mutate(flow.id, { onSuccess: (created) => { close(); void navigate(agentFlowPath(base, created.id)); } });
  const seeRuns = () => {
    close();
    if (routineOnly) desk.showLog(routine);
    else void navigate(`${agentTabPath(base, 'runs')}&${RUNS_FLOW_PARAM}=${encodeURIComponent(flow.id)}`);
  };
  const changeTest = () => {
    if (routineOnly) {
      close();
      desk.changeMode(routine, { testMode: !routine.testMode });
    } else if (flow.status === 'testing') setPanel('activate');
    else setPanel('test');
  };

  const actions: FlowAction[] = [
    ...(phone && !routineOnly && subject !== null ? [{ key: 'run', label: t('agents.runNow.start'), onSelect: () => setPanel('run'), disabled: !canStart }] : []),
    ...(routineOnly
      ? [{ key: 'mode', label: t(routine.testMode ? 'agents.actions.goLive' : 'agents.actions.goTest'), onSelect: changeTest }]
      : flow.status === 'testing'
        ? [{ key: 'mode', label: t('agents.actions.goLive'), onSelect: changeTest }]
        : [{ key: 'try', label: t('agents.actions.try'), onSelect: changeTest }]),
    ...(routineOnly || !hasAgents(flow.stepKinds) ? [] : [{ key: 'autonomy', label: t('agents.autonomy.change'), onSelect: () => setPanel('autonomy') }]),
    ...(flags.agentWebhooks && flow.trigger?.kind === 'webhook' ? [{ key: 'webhook', label: t('agents.webhookIn.action'), onSelect: () => setPanel('webhookIn') }] : []),
    { key: 'runs', label: t('agents.actions.runs'), onSelect: seeRuns },
    { key: 'copy', label: t('agents.copy'), onSelect: copy },
    ...(routineVersion !== null ? [{ key: 'routine', label: t('agents.actions.routineOnly'), onSelect: () => setPanel('routineOnly') }] : []),
    { key: 'delete', label: t('agents.actions.delete'), danger: true, onSelect: () => { if (routineOnly) { close(); desk.remove(routine); } else setPanel('delete'); } },
  ];

  const more = (
    <Button type="button" variant="outline" size="icon" className="min-w-[50px] max-md:flex-none!" aria-label={t('pageHeader.moreActions')} aria-haspopup="dialog" onClick={() => setPanel('actions')} data-testid="agent-more">
      <Ellipsis aria-hidden="true" className="size-4" />
    </Button>
  );
  const buttons = canEdit ? (
    <>
      <Button type="button" variant="outline" disabled={busy} onClick={working ? stop : start} data-testid="agent-toggle">
        {t(working ? (phone ? 'agents.pauseShort' : 'agents.pause') : 'agents.activate')}
      </Button>
      {routineOnly
        ? <Button type="button" variant="outline" disabled={busy} onClick={() => setPanel('test')} data-testid="agent-try">{t('agents.try')}</Button>
        : phone || subject === null ? null : <Button type="button" variant="outline" disabled={busy || !canStart} onClick={() => setPanel('run')} data-testid="agent-run-now">{t('agents.runNow.start')}</Button>}
      {routineOnly
        ? <Button type="button" disabled={busy} onClick={() => desk.edit(routine)} data-testid="agent-edit">{t('agents.edit')}</Button>
        : Builder ? <Button type="button" disabled={busy} onClick={() => build({ intent: 'edit' })} data-testid="agent-edit-words">{t('agents.editInWords')}</Button> : null}
      {more}
    </>
  ) : canWrite ? (
    <>
      <Button type="button" variant="outline" disabled={busy} onClick={copy} data-testid="agent-copy">{t('agents.copy')}</Button>
      {Builder && flow.owner ? <Button type="button" variant="outline" disabled={busy} onClick={() => build({ intent: 'askAuthor' })}>{t('agents.askChange', { name: flow.owner.name })}</Button> : null}
    </>
  ) : null;

  const phoneActions = buttons ? <PhoneActions>{buttons}</PhoneActions> : null;

  const aside = routineOnly ? <LatestExecutions flowId={flow.id} routineId={routine.id} managesFlow={flow.canEdit} onShowAll={seeRuns} /> : (
    <>
      <StatsCard flow={flow} />
      {hasAgents(flow.stepKinds) ? <AutonomyCard flow={flow} /> : null}
      <ScriptFacts flow={flow} />
      <WebhookFacts flow={flow} />
      <VersionsCard flow={flow} />
    </>
  );

  return (
    <div className="space-y-6 max-md:space-y-3.5" data-testid="agent-flow-page">
      <AgentDetailHeader
        title={flow.name}
        status={<><FlowStatusPill status={flow.status} />{mine ? null : <span className="text-sm text-(--stone-700)">{authorText(flow, user?.id)}</span>}</>}
        actions={buttons}
      />
      {flow.status === 'needsAttention' ? (
        <p role="status" className="rounded-lg bg-warning-soft px-4 py-3 text-sm text-warning-foreground" data-testid="agent-attention">
          <strong className="font-semibold">{t('agents.flow.attentionTitle')}</strong> {t(canEdit ? 'agents.flow.attentionText' : 'agents.flow.attentionOthers')}
        </p>
      ) : null}
      <FlowNoticeBar flow={flow} />
      <FlowImprovementBar flowId={flow.id} />
      {newAddress ? <AddressBar webhook={newAddress} onOpen={() => setPanel('webhookOut')} /> : null}
      <div className="grid items-start gap-6 max-md:gap-3.5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-5 max-md:space-y-3.5">
          {routineOnly ? (
            <>
              <RoutineFlowCard routine={routine} availability={desk.availability} />
              {canEdit && Builder ? (
                <button type="button" onClick={() => build({ intent: 'addAgent' })} data-testid="agent-add-agent"
                  className="flex min-h-18 w-full flex-wrap items-center gap-3.5 rounded-lg border border-dashed border-(--stone-500) px-5 py-3.5 text-start hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-md bg-[#ece6fa] text-(--ametista-700)"><Sparkles className="size-[18px]" /></span>
                  <span className="min-w-0 flex-1"><span className="block text-[15px] font-semibold">{t('agents.routine.addAgent')}</span><span className="block text-sm text-(--stone-700)">{t('agents.routine.addAgentHint')}</span></span>
                </button>
              ) : null}
              {phoneActions}
            </>
          ) : (
            <>
              <GoalCard goal={flow.goal} />
              {phone ? <StatsCard flow={flow} /> : null}
              <FlowSteps flow={flow} phone={phone} routineIds={openable.map(({ id }) => id)} onOpenRoutine={(id) => { const chosen = openable.find((candidate) => candidate.id === id); if (chosen) desk.edit(chosen); }} onAddStep={canEdit && Builder ? () => build({ intent: 'addStep' }) : undefined} />
              <ScriptCards flow={flow} />
              <StartAndAskCards flow={flow} />
            </>
          )}
        </div>
        <div className="min-w-0 space-y-5 max-md:space-y-3.5 max-md:[&>[data-testid=agent-stats]]:hidden">{aside}</div>
      </div>
      {routineOnly ? null : phoneActions}

      {desk.dialogs}
      {building && Builder ? <Suspense fallback={null}><Builder request={building} onClose={() => setBuilding(null)} /></Suspense> : null}
      {panel === 'actions' ? <ActionsPanel title={flow.name} withAi={flow.usesAi} actions={actions} busy={busy} onClose={close} /> : null}
      {panel === 'test' ? <TestPanel flow={flow} routine={routineOnly ? routine : undefined} onClose={close} /> : null}
      {panel === 'webhookIn' ? <IncomingWebhookPanel flow={flow} onClose={close} /> : null}
      {panel === 'webhookOut' && newAddress ? <OutgoingWebhookPanel flow={flow} webhook={newAddress} onClose={close} /> : null}
      {panel === 'run' && subject !== null ? <RunNowPanel flow={flow} subject={subject} onClose={close} /> : null}
      {panel === 'autonomy' || panel === 'activate' ? <AutonomyPanel key={panel} flow={flow} activate={panel === 'activate'} onClose={close} /> : null}
      <ConfirmationDialog
        open={panel === 'delete'}
        onOpenChange={(open) => { if (!open) close(); }}
        title={t('agents.delete.title', { name: flow.name })}
        description={t('agents.delete.text')}
        consequences={flow.stats.running > 0 ? [t('agents.delete.running', { count: flow.stats.running })] : undefined}
        confirmLabel={t('agents.actions.delete')}
        variant="destructive"
        isLoading={remove.isPending}
        onConfirm={async () => {
          await remove.mutateAsync(flow.id);
          void navigate(base, { replace: true });
        }}
      />
      <ConfirmationDialog
        open={panel === 'routineOnly'}
        onOpenChange={(open) => { if (!open) close(); }}
        title={t('agents.routineOnly.title')}
        description={t('agents.routineOnly.text')}
        confirmLabel={t('agents.actions.routineOnly')}
        isLoading={restore.isPending}
        onConfirm={async () => { if (routineVersion !== null) await restore.mutateAsync({ id: flow.id, version: routineVersion }); }}
      />
    </div>
  );
}
