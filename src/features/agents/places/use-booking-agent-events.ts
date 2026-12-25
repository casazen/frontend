import { useQueries } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { TimelineEvent, TimelineTone } from '@/components/shared/timeline/timeline';
import { agentRunQuery, useAgentFlows, useAgentRuns } from '@/queries/agents.queries';
import type { AgentRunStep } from '@/types/agents.types';
import { isRoutineOnly } from '../agents-model';
import { AGENTS_PATH, agentRunPath } from '../agents-paths';
import { kindLook } from '../components/agent-looks';
import { useAgentsOn } from '../use-agents-on';

/** Every job is one more request: a bound, so that the history of a long stay never becomes a burst of them. */
const RUNS_READ = 10;

const AGENT_STEPS: ReadonlySet<AgentRunStep['kind']> = new Set(['agent', 'browser']);
/** Who said no or did not answer is the person the agent asked, not the agent. */
const ANSWERS: ReadonlySet<AgentRunStep['outcome']> = new Set(['rejected', 'failed']);

const TONE: Partial<Record<AgentRunStep['outcome'], TimelineTone>> = { ok: 'success', failed: 'danger', needsConfirmation: 'warning' };

/** What agents and scripts did on a booking. A flow that is one routine is left out: the history already tells what its routine did. */
export function useBookingAgentEvents(bookingId: string): TimelineEvent[] {
  const { t } = useTranslation();
  const { on } = useAgentsOn();
  const flows = useAgentFlows(on);
  const runs = useAgentRuns({ subjectId: bookingId }, on);
  const known = new Map((flows.data ?? []).map((flow) => [flow.id, flow]));
  const told = on && flows.isSuccess ? (runs.data ?? []).filter((run) => {
    const flow = known.get(run.flowId);
    return !flow || !isRoutineOnly(flow);
  }).slice(0, RUNS_READ) : [];
  const details = useQueries({ queries: told.map((run) => agentRunQuery(run.id)) });

  return details.flatMap(({ data }) => (data?.steps ?? [])
    .filter(({ kind, outcome }) => kind !== 'routine' && kind !== 'check' && outcome !== 'skipped' && outcome !== 'retried')
    .map((step, index, all): TimelineEvent => ({
      id: `agent-${data?.id}-${step.number}`,
      at: step.at,
      title: step.title,
      description: step.detail ?? undefined,
      actor: !step.actor ? data?.flowName : AGENT_STEPS.has(step.kind) && !ANSWERS.has(step.outcome) ? t('agents.places.agentNamed', { name: step.actor }) : step.actor,
      href: data && index === all.length - 1 ? agentRunPath(AGENTS_PATH, data.id) : undefined,
      linkLabel: t('agents.places.openRun'),
      tone: TONE[step.outcome] ?? 'neutral',
      topic: 'automation',
      icon: kindLook(step.kind).icon,
    })));
}
