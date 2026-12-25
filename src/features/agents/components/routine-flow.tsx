import { Clock, Funnel, MessageSquare, Workflow } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { StatusPill } from '@/components/shared/status/status-pill';
import { Skeleton } from '@/components/ui/skeleton';
import {
  CONDITION_CHANNELS,
  CONDITION_OPERATOR_KEYS,
  actionLabelKey,
  conditionFieldOf,
  executionHeadline,
  parseActions,
  parseEventConfig,
  parseExecutionResult,
  readCondition,
  ruleShape,
  unavailableActionTypes,
  utcInstant,
  type ActionAvailability,
  type RuleDraft,
} from '@/lib/routine-model';
import { routineTrigger } from '@/lib/routine-trigger';
import { useAgentRuns } from '@/queries/agents.queries';
import { useRoutineExecutions } from '@/queries/routines';
import { useMessageTemplates } from '@/queries/use-message-thread';
import { useProperties } from '@/queries/use-properties';
import type { Routine, RoutineAction } from '@/types';
import { momentText } from '../agents-model';
import { AgentCard, KindChip, NodeFlow, Row, RowList, RunStatusPill } from './agent-parts';
import { AGENT_PILL_CLASS, LINK_BUTTON } from './agent-looks';
import { useAgentText } from '../use-agent-text';

const LATEST = 3;
const textOf = (value: unknown): string | null => (typeof value === 'string' && value.trim() !== '' ? value : null);

/** The routine a flow is made of, told as the boards do: when it starts, for which bookings, what it does. */
export function RoutineFlowCard({ routine, availability }: { routine: Routine; availability: ActionAvailability | undefined }) {
  const { t, i18n } = useTranslation();
  const actions = parseActions(routine.actionsJson);
  const condition = readCondition(routine.conditionJson);
  const rules = condition.kind === 'rules' ? condition.rules : [];
  const templates = useMessageTemplates(actions.some((action) => action.type === 'MessageToGuest' && textOf(action.config?.templateId) !== null)).data;
  const properties = useProperties({ mode: 'short' }, { enabled: rules.some((rule) => rule.fieldId === 'propertyId') }).data;
  const cannotRun = unavailableActionTypes(availability, actions);

  function ruleText(rule: RuleDraft): string {
    const field = conditionFieldOf(rule.fieldId);
    const named = (value: string) => {
      if (field.kind === 'properties') return properties?.find((property) => property.id === value)?.name ?? t('routines.condition.unknownProperty');
      const channel = CONDITION_CHANNELS.find((candidate) => candidate.name === value);
      return channel ? t(channel.labelKey) : value;
    };
    const join = (values: string[]) => new Intl.ListFormat(i18n.language, { type: 'conjunction' }).format(values);
    const shape = ruleShape(rule);
    const value = shape === 'list' ? join(rule.list.map(named)) : shape === 'range' ? join([rule.low, rule.high]) : named(rule.single);
    return `${t(field.labelKey)} ${t(CONDITION_OPERATOR_KEYS[rule.operator])} ${value}`;
  }

  function actionText(action: RoutineAction): string {
    const template = templates?.find((candidate) => candidate.id === action.config?.templateId)?.name;
    if (action.type === 'MessageToGuest' && template) return t('agents.routine.sendsMessage', { name: template });
    const label = actionLabelKey(action.type);
    const more = [action.config?.text, action.config?.tag, action.config?.aiCondition].map(textOf).filter(Boolean);
    return [t(label ?? 'routines.log.unknownAction'), ...more].join(' · ');
  }

  const only = condition.kind === 'unsupported' ? [t('agents.routine.ownCondition')] : rules.length > 0 ? rules.map(ruleText) : [t('agents.routine.everyBooking')];
  const messages = actions.length > 0 && actions.every((action) => action.type === 'MessageToGuest');

  return (
    <section aria-label={t('agents.kind.routine')} className="rounded-lg border bg-card px-5 py-4.5 max-md:p-3.5" data-testid="agent-routine">
      <KindChip kind="routine" className="mb-5" />
      <NodeFlow nodes={[
        { tone: 'when', icon: Clock, title: t('agents.routine.when'), content: routineTrigger(t, routine.eventType, parseEventConfig(routine.eventConfig)) },
        {
          tone: 'only', icon: Funnel, title: t(rules.length > 1 && condition.kind === 'rules' && condition.operator === 'OR' ? 'agents.routine.onlyIfAny' : 'agents.routine.onlyIf'),
          content: <ul role="list">{only.map((text) => <li key={text}>{text}</li>)}</ul>,
        },
        {
          tone: 'does', icon: messages ? MessageSquare : Workflow, title: t('agents.routine.does'),
          content: actions.length > 0
            ? <ol role="list" className="space-y-1">{actions.map((action, index) => <li key={index}>{actionText(action)}</li>)}</ol>
            : t('routines.noActions'),
        },
      ]} />
      {routine.agentObjective ? <p className="mt-4 border-t border-(--stone-100) pt-3 text-sm text-(--stone-700) wrap-anywhere">{t('agents.routine.objective', { objective: routine.agentObjective })}</p> : null}
      {cannotRun.length > 0 ? (
        <p className="mt-4 rounded-lg bg-warning-soft px-3.5 py-3 text-sm text-warning-foreground" data-testid="agent-routine-unavailable">
          {t('routines.card.unavailableNote', { actions: cannotRun.map((type) => t(actionLabelKey(type) ?? 'routines.log.unknownAction')).join(', ') })}
        </p>
      ) : null}
    </section>
  );
}

export function LatestExecutions({ flowId, routineId, managesFlow, onShowAll }: { flowId: string; routineId: string; managesFlow: boolean; onShowAll: () => void }) {
  const { t, i18n } = useTranslation();
  const say = useAgentText();
  const runs = useAgentRuns({ flowId });
  const executions = useRoutineExecutions(routineId);
  const latestRuns = (runs.data ?? []).slice(0, LATEST);
  // The jobs know the property. What ran before the routine became a flow is only in the log of the routine.
  const latest = latestRuns.length > 0 ? [] : (executions.data ?? []).slice(0, LATEST);
  const loading = runs.isPending || executions.isPending;
  const failed = !loading && latestRuns.length === 0 && executions.isError;

  return (
    <AgentCard title={t('agents.routine.latest')} testId="agent-latest">
      {loading ? (
        <div role="status" className="space-y-3"><Skeleton className="h-10" /><Skeleton className="h-10" /><span className="sr-only">{t('agents.loading')}</span></div>
      ) : failed ? (
        <p role="alert" className="text-sm text-danger-foreground">{t('routines.log.loadError')}</p>
      ) : latestRuns.length + latest.length === 0 ? (
        <p className="text-sm text-(--stone-700)">{t('routines.noExecutions')}</p>
      ) : (
        <RowList>
          {latestRuns.map((run) => (
            <Row key={run.id} title={run.subject?.label ?? run.flowName} detail={say(momentText(run.startedAt, i18n.language))} end={<RunStatusPill run={run} managesFlow={managesFlow} routine />} />
          ))}
          {latest.map((execution) => {
            const headline = executionHeadline(execution.outcome, parseExecutionResult(execution.resultJson).actions);
            return (
              <Row key={execution.id} title={say(momentText(utcInstant(execution.startedAt), i18n.language))}
                end={<StatusPill tone={headline.tone} className={AGENT_PILL_CLASS}>{t(headline.labelKey)}</StatusPill>} />
            );
          })}
        </RowList>
      )}
      <button type="button" className={`${LINK_BUTTON} -mb-2 mt-1.5`} aria-haspopup="dialog" onClick={onShowAll} data-testid="agent-all-executions">{t('agents.routine.seeAll')}</button>
    </AgentCard>
  );
}
