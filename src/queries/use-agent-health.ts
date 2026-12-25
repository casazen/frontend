import { keepPreviousData, useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { AgentHealthApi } from '@/api/agent-health.api';
import type { AgentEvaluation, AgentEvaluations, AgentEvaluationSet, AgentHealthPeriod, AgentHealthRunsQuery } from '@/types/agent-health.types';

export const AGENT_HEALTH_KEY = 'admin-agent-health';
const EVALUATIONS_KEY = [AGENT_HEALTH_KEY, 'evaluations'] as const;

const ROUND_POLL_MS = 5_000;
/** The server did not answer: asking at the same pace would only make it worse. */
const ROUND_POLL_AFTER_ERROR_MS = 30_000;

export const isRoundOpen = (round: Pick<AgentEvaluation, 'status'> | undefined) => round?.status === 'queued' || round?.status === 'running';

const roundPoll = (open: boolean, failed: boolean) => (open ? (failed ? ROUND_POLL_AFTER_ERROR_MS : ROUND_POLL_MS) : false);

export function useAgentHealth(period: AgentHealthPeriod) {
  return useQuery({
    queryKey: [AGENT_HEALTH_KEY, 'health', period],
    queryFn: ({ signal }) => AgentHealthApi.getHealth(period, signal),
    placeholderData: keepPreviousData,
  });
}

export function useAgentHealthRuns(query: AgentHealthRunsQuery) {
  return useQuery({
    queryKey: [AGENT_HEALTH_KEY, 'runs', query],
    queryFn: ({ signal }) => AgentHealthApi.getRuns(query, signal),
    placeholderData: keepPreviousData,
  });
}

export function useAgentFlowVersions(flowId: string) {
  return useQuery({
    queryKey: [AGENT_HEALTH_KEY, 'versions', flowId],
    queryFn: ({ signal }) => AgentHealthApi.getVersions(flowId, signal),
  });
}

export function useAgentEvaluations() {
  return useQuery({
    queryKey: EVALUATIONS_KEY,
    queryFn: ({ signal }) => AgentHealthApi.getEvaluations(signal),
    refetchInterval: ({ state }) => roundPoll(state.data?.items.some(isRoundOpen) === true, state.error !== null),
    refetchIntervalInBackground: false,
  });
}

export function useAgentEvaluation(id: string) {
  return useQuery({
    queryKey: [...EVALUATIONS_KEY, id],
    queryFn: ({ signal }) => AgentHealthApi.getEvaluation(id, signal),
    refetchInterval: ({ state }) => roundPoll(isRoundOpen(state.data), state.error !== null),
    refetchIntervalInBackground: false,
  });
}

function putRound(queryClient: QueryClient, round: AgentEvaluation): void {
  queryClient.setQueryData<AgentEvaluations>(EVALUATIONS_KEY, (current) => current && {
    ...current,
    items: current.items.some(({ id }) => id === round.id)
      ? current.items.map((item) => (item.id === round.id ? round : item))
      : [round, ...current.items],
  });
}

export function useStartAgentEvaluation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (set: AgentEvaluationSet) => AgentHealthApi.startEvaluation(set),
    onSuccess: (round) => putRound(queryClient, round),
    onSettled: () => queryClient.invalidateQueries({ queryKey: EVALUATIONS_KEY }),
  });
}

export function useStopAgentEvaluation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => AgentHealthApi.stopEvaluation(id),
    onSuccess: (round) => putRound(queryClient, round),
    onSettled: () => queryClient.invalidateQueries({ queryKey: EVALUATIONS_KEY }),
  });
}

export function refreshAgentHealth(queryClient: QueryClient): Promise<void> {
  return queryClient.invalidateQueries({ queryKey: [AGENT_HEALTH_KEY] });
}
