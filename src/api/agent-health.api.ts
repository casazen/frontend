import { ApiClient } from '@/api/client';
import type {
  AgentEvaluation,
  AgentEvaluationDetail,
  AgentEvaluations,
  AgentEvaluationSet,
  AgentFlowVersionHealth,
  AgentHealth,
  AgentHealthPeriod,
  AgentHealthRuns,
  AgentHealthRunsQuery,
} from '@/types/agent-health.types';

const ROOT = '/admin/agents';
const evaluationPath = (id: string) => `${ROOT}/evaluations/${encodeURIComponent(id)}`;

export const AgentHealthApi = {
  getHealth: (period: AgentHealthPeriod, signal?: AbortSignal) => ApiClient.get<AgentHealth>(`${ROOT}/health`, { period }, { signal }),
  getRuns: (query: AgentHealthRunsQuery, signal?: AbortSignal) => ApiClient.get<AgentHealthRuns>(`${ROOT}/runs`, query, { signal }),
  getVersions: (flowId: string, signal?: AbortSignal) =>
    ApiClient.get<AgentFlowVersionHealth[]>(`${ROOT}/versions/${encodeURIComponent(flowId)}`, undefined, { signal }),
  getEvaluations: (signal?: AbortSignal) => ApiClient.get<AgentEvaluations>(`${ROOT}/evaluations`, undefined, { signal }),
  getEvaluation: (id: string, signal?: AbortSignal) => ApiClient.get<AgentEvaluationDetail>(evaluationPath(id), undefined, { signal }),
  startEvaluation: (set: AgentEvaluationSet) => ApiClient.post<AgentEvaluation>(`${ROOT}/evaluations`, { set }),
  stopEvaluation: (id: string) => ApiClient.post<AgentEvaluation>(`${evaluationPath(id)}/stop`),
};
