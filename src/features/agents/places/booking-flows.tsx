import { Link } from 'react-router-dom';
import { Workflow } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { InfoCard } from '@/components/shared/calm';
import { activeStayRoutines } from '@/features/bookings/lib/booking-routines';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { useAgentFlows, useAgentRuns } from '@/queries/agents.queries';
import { useRoutines } from '@/queries/routines';
import { useScheduledMessages } from '@/queries/use-scheduled-messages';
import type { Booking } from '@/types';
import type { AgentFlowSummary, AgentRunSummary } from '@/types/agents.types';
import { flowChips, isOpenRun, mayAnswer } from '../agents-model';
import { AGENTS_PATH, agentFlowPath, agentRunPath } from '../agents-paths';
import { useAgentsStore } from '../agents-store';
import { KindChip } from '../components/agent-parts';
import { LINK_BUTTON } from '../components/agent-looks';
import { useAgentsOn } from '../use-agents-on';

interface FlowHere {
  id: string;
  name: string;
  detail: string;
  to: string;
  flow?: AgentFlowSummary;
}

/** The flows at work on a booking: the jobs that are open, then the routines that will start by themselves. */
export function BookingFlows({ booking }: { booking: Booking }) {
  const { t, i18n } = useTranslation();
  const { flags } = useFeatureFlags();
  const { builder, canWrite } = useAgentsOn();
  const open = useAgentsStore((store) => store.open);
  const flows = useAgentFlows();
  const runs = useAgentRuns({ subjectId: booking.id });
  const routines = useRoutines();
  const messages = useScheduledMessages(booking.id, flags.scheduledMessages);

  if (flows.isPending || runs.isPending) return null;
  const known = new Map((flows.data ?? []).map((flow) => [flow.id, flow]));
  const openRuns = (runs.data ?? []).filter((run) => isOpenRun(run.status));
  // «Sta aspettando la tua risposta» is said to who may give it: for anybody else the job is waiting.
  const waitsForReader = (run: AgentRunSummary) => run.status === 'waitingPerson' && mayAnswer(run.question, canWrite);
  const stateOf = (run: AgentRunSummary) => t(`agents.places.runNow.${waitsForReader(run) ? 'waitingPerson' : run.status === 'running' ? 'running' : 'waiting'}`);
  const working: FlowHere[] = openRuns.map((run) => ({ id: run.id, name: run.flowName, detail: stateOf(run), to: agentRunPath(AGENTS_PATH, run.id), flow: known.get(run.flowId) }));

  const startOf = (routineId: string) => (Array.isArray(messages.data) ? messages.data : [])
    .filter((message) => message.routineId === routineId && message.status === 'Scheduled')
    .map((message) => message.plannedAtUtc).sort()[0];
  const later: FlowHere[] = activeStayRoutines(Array.isArray(routines.data) ? routines.data : [], booking).flatMap((routine) => {
    const flow = [...known.values()].find(({ routineId }) => routineId === routine.id);
    if (!flow || openRuns.some(({ flowId }) => flowId === flow.id)) return [];
    const at = startOf(routine.id);
    const detail = at
      ? t('agents.places.startsAt', { date: formatRomeDateTime(at, i18n.language, { day: 'numeric', month: 'long' }), time: formatRomeDateTime(at, i18n.language, { hour: 'numeric', minute: '2-digit' }) })
      : flow.trigger?.label ?? flow.goal;
    return [{ id: flow.id, name: flow.name, detail, to: agentFlowPath(AGENTS_PATH, flow.id), flow }];
  });

  const rows = [...later, ...working];
  const failed = flows.isError || runs.isError;
  if (rows.length === 0 && !builder && !failed) return null;
  return (
    <InfoCard divided icon={Workflow} data-testid="booking-flows" title={t('agents.places.onThisBooking')}>
      {failed ? <p role="alert" className="text-sm">{t('agents.list.loadError')}</p> : null}
      {rows.length > 0 ? (
        <ul role="list" className="divide-y divide-(--stone-100)">
          {rows.map(({ id, name, detail, to, flow }) => {
            const chip = flow && flowChips(flow.stepKinds).find(({ kind }, _, all) => kind === 'agents' || !all.some((other) => other.kind === 'agents'));
            return (
              <li key={id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-2.5 first:pt-0 last:pb-0">
                <span className="min-w-0 flex-[1_1_9rem]">
                  <Link to={to} className="text-sm font-semibold underline-offset-4 wrap-anywhere hover:underline focus-visible:outline-2 focus-visible:outline-ring">{name}</Link>
                  <span className="block text-[13px] text-(--stone-700) wrap-anywhere">{detail}</span>
                </span>
                {chip ? <KindChip kind={chip.kind} label={chip.kind === 'agents' ? t('agents.kind.agent') : undefined} /> : null}
              </li>
            );
          })}
        </ul>
      ) : failed ? null : <p className="text-sm text-(--stone-700)">{t('agents.places.noneHere')}</p>}
      {builder ? (
        <button type="button" aria-haspopup="dialog" className={`${LINK_BUTTON} self-start`} onClick={() => open({ kind: 'build', request: { intent: 'new', context: { bookingId: booking.id, propertyId: booking.propertyId } } })} data-testid="booking-add-flow">
          {t('agents.places.addFlow')}
        </button>
      ) : null}
    </InfoCard>
  );
}
