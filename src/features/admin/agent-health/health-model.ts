import { REPORT_COLORS } from '@/features/reports/suite/report-colors';
import type { AgentEvaluation, AgentEvaluationCase, AgentHealthPeriod, AgentRunSelection } from '@/types/agent-health.types';

export const AGENT_HEALTH_PATH = '/app/admin/agents';
export const HEALTH_TABS = ['trend', 'tests'] as const;
export const PERIODS: readonly AgentHealthPeriod[] = ['day', 'week', 'month'];
export const RUN_SELECTIONS: readonly AgentRunSelection[] = ['failed', 'stuck', 'withPerson'];

export const roundPath = (id: string) => `${AGENT_HEALTH_PATH}?tab=tests&round=${encodeURIComponent(id)}`;

export const HEALTH_COLORS = { alone: '#1e8a47', withPerson: '#3b6fd4', failed: '#b4232a', bar: REPORT_COLORS.current } as const;

/** The part of the right answers a round needs, the same the server asks for to say it is passed. */
export const MINIMUM_RIGHT = 0.9;

export function oneOf<T extends string>(value: string | null, allowed: readonly T[], fallback: T): T {
  return allowed.find((option) => option === value) ?? fallback;
}

export function pageOf(value: string | null): number {
  const page = Number(value);
  return Number.isInteger(page) && page > 0 ? page : 1;
}

export const percentOf = (part: number, total: number) => (total > 0 ? Math.round((part / total) * 100) : null);

export const enoughRight = ({ right, cases }: Pick<AgentEvaluation, 'right' | 'cases'>) => right / cases >= MINIMUM_RIGHT;

/** 89,6 written as 90 would show the target as reached. */
export function rightPercent(round: Pick<AgentEvaluation, 'right' | 'cases'>): number | null {
  const percent = percentOf(round.right, round.cases);
  return percent === null || enoughRight(round) ? percent : Math.min(percent, MINIMUM_RIGHT * 100 - 1);
}

/** The address comes from a setting of the platform: only a real https address becomes a link. */
export function traceHref(url: string | null): string | null {
  if (!url) return null;
  try {
    return new URL(url).protocol === 'https:' ? url : null;
  } catch {
    return null;
  }
}

export const shortTrace = (id: string) => (id.length > 14 ? `${id.slice(0, 8)}…${id.slice(-4)}` : id);

export type CaseOutcome = 'wrong' | 'noAnswer' | 'notRun' | 'right';
export const CASE_OUTCOMES: readonly CaseOutcome[] = ['wrong', 'noAnswer', 'notRun', 'right'];

const NO_ANSWER: ReadonlySet<string> = new Set(['provider_error', 'case_timeout', 'case_error']);

export function caseOutcome({ passed, errorCode }: Pick<AgentEvaluationCase, 'passed' | 'errorCode'>): CaseOutcome {
  if (passed) return 'right';
  if (errorCode === 'not_run') return 'notRun';
  return errorCode && NO_ANSWER.has(errorCode) ? 'noAnswer' : 'wrong';
}

export function worstFirst(results: readonly AgentEvaluationCase[]): AgentEvaluationCase[] {
  return CASE_OUTCOMES.flatMap((outcome) => results.filter((result) => caseOutcome(result) === outcome));
}

export const casesDone = ({ right, wrong, errors }: Pick<AgentEvaluation, 'right' | 'wrong' | 'errors'>) => right + wrong + errors;
