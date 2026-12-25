import type { AgentRunStatus } from './agents.types';

export type AgentHealthPeriod = 'day' | 'week' | 'month';
export type AgentServiceKey = 'aiProvider' | 'scripts' | 'webhooks' | 'portals';
export type AgentServiceStatus = 'ok' | 'degraded' | 'down' | 'off';
export type AgentAlertKind = 'providerDown' | 'failures' | 'stuck' | 'tokens' | 'outOfLimits';
export type AgentRunSelection = 'failed' | 'stuck' | 'withPerson';
export type AgentEvaluationSet = 'small' | 'full';
export type AgentEvaluationStatus = 'queued' | 'running' | 'passed' | 'failed' | 'stopped';

export interface AgentHealthTotals {
  runs: number;
  alone: number;
  withPerson: number;
  failed: number;
  stuck: number;
  running: number;
  tokens: number;
  aiDecisions: number;
  medianMinutes: number | null;
}

export interface AgentHealthTool {
  tool: string;
  calls: number;
  failures: number;
  medianMs: number | null;
  p95Ms: number | null;
}

export interface AgentHealthFlow {
  specialist: string;
  runs: number;
  alone: number;
  withPerson: number;
  failed: number;
  tokensPerRun: number | null;
  medianMinutes: number | null;
}

export interface AgentHealthModel {
  provider: string;
  model: string;
  calls: number;
  tokens: number;
  errors: number;
  medianMs: number | null;
  p95Ms: number | null;
}

export interface AgentHealthService {
  key: AgentServiceKey;
  status: AgentServiceStatus;
  reasonCode: string | null;
  checkedAt: string | null;
}

export interface AgentHealthAlert {
  id: string;
  kind: AgentAlertKind;
  openedAt: string;
  lastAt: string;
  count: number;
}

export interface AgentHealth {
  period: AgentHealthPeriod;
  generatedAt: string;
  totals: AgentHealthTotals;
  previous: AgentHealthTotals;
  reasons: { code: string; count: number }[];
  tools: AgentHealthTool[];
  flows: AgentHealthFlow[];
  models: AgentHealthModel[];
  guardrails: { outOfLimits: number; blocked: number; invalidAnswers: number; unknownTools: number };
  services: AgentHealthService[];
  alerts: AgentHealthAlert[];
}

export interface AgentHealthRun {
  id: string;
  workspaceId: string;
  workspaceName: string;
  flowId: string | null;
  flowVersion: number | null;
  /** Null for the coordinator, which `flows` calls by its name. */
  specialist: string | null;
  status: AgentRunStatus;
  code: string | null;
  startedAt: string;
  endedAt: string | null;
  tokens: number;
  traceId: string | null;
  traceUrl: string | null;
}

export interface AgentHealthRuns {
  items: AgentHealthRun[];
  total: number;
}

export interface AgentHealthRunsQuery {
  status: AgentRunSelection;
  period: AgentHealthPeriod;
  page: number;
  pageSize: number;
}

export interface AgentFlowVersionHealth {
  number: number;
  active: boolean;
  runs: number;
  alone: number;
  withPerson: number;
  failed: number;
  tokensPerRun: number | null;
  medianMinutes: number | null;
  since: string | null;
}

export interface AgentEvaluation {
  id: string;
  set: AgentEvaluationSet;
  status: AgentEvaluationStatus;
  reasonCode: string | null;
  provider: string | null;
  model: string | null;
  startedAt: string | null;
  endedAt: string | null;
  cases: number;
  right: number;
  wrong: number;
  errors: number;
  outOfLimits: number;
  invented: number;
  duplicates: number;
  tokens: number;
  tokenLimit: number;
  medianMs: number | null;
}

export interface AgentEvaluationCase {
  key: string;
  specialist: string;
  passed: boolean;
  expected: string;
  actual: string;
  tools: string[];
  questions: number;
  tokens: number;
  ms: number;
  errorCode: string | null;
}

export interface AgentEvaluationDetail extends AgentEvaluation {
  results: AgentEvaluationCase[];
}

export interface AgentEvaluations {
  allowed: boolean;
  reasonCode: string | null;
  sets: { key: AgentEvaluationSet; cases: number; tokenLimit: number }[];
  items: AgentEvaluation[];
}
