import { useMemo } from 'react';
import { parseActions } from '@/lib/routine-model';
import { useAgentFlows } from '@/queries/agents.queries';
import { useRoutines } from '@/queries/routines';
import type { AgentFlowSummary } from '@/types/agents.types';

/** Every routine is the first step of a flow: where a page knew the routine, it now names that flow. */
export function useFlowOfRoutine(): (routineId: string | null | undefined) => AgentFlowSummary | undefined {
  const { data } = useAgentFlows();
  return useMemo(() => {
    const flows = new Map((data ?? []).flatMap((flow) => (flow.routineId ? [[flow.routineId, flow] as const] : [])));
    return (routineId) => (routineId ? flows.get(routineId) : undefined);
  }, [data]);
}

const RUNNING = new Set<AgentFlowSummary['status']>(['active', 'testing', 'needsAttention']);

/** The flow that asks for the cleaning after a stay, the working one before the stopped one. */
export function useCleaningFlow(): AgentFlowSummary | undefined {
  const flowOf = useFlowOfRoutine();
  const routines = useRoutines();
  const list = Array.isArray(routines.data) ? routines.data : [];
  const flows = list
    .filter((routine) => parseActions(routine.actionsJson).some(({ type }) => type === 'CreateCleaningRequest'))
    .flatMap((routine) => flowOf(routine.id) ?? []);
  return flows.find(({ status }) => RUNNING.has(status)) ?? flows[0];
}
