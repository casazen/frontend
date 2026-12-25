import { addDays } from '@/lib/stay-dates';
import type {
  AgentEvaluation,
  AgentEvaluationCase,
  AgentEvaluationDetail,
  AgentEvaluations,
  AgentFlowVersionHealth,
  AgentHealth,
  AgentHealthPeriod,
  AgentHealthRun,
  AgentHealthRuns,
  AgentRunSelection,
} from '@/types/agent-health.types';

const PROVIDER = 'Fornitore AI TEST';
const MODEL = 'modello-grande-test';
const TRACES = 'https://tracce.example.com/explore?trace=';

export const demoAgentHealth = (day: string, period: AgentHealthPeriod = 'week'): AgentHealth => {
  const checkedAt = `${day}T08:41:00Z`;
  return {
    period,
    generatedAt: `${day}T08:42:00Z`,
    totals: { runs: 482, alone: 391, withPerson: 62, failed: 14, stuck: 3, running: 12, tokens: 2_410_000, aiDecisions: 1204, medianMinutes: 6 },
    previous: { runs: 446, alone: 350, withPerson: 74, failed: 9, stuck: 1, running: 0, tokens: 2_105_000, aiDecisions: 980, medianMinutes: 7 },
    reasons: [
      { code: 'ai.asks_person', count: 28 },
      { code: 'confirm.expired', count: 14 },
      { code: 'amount.over_limit', count: 11 },
      { code: 'limit.deadline', count: 9 },
      { code: 'ai.answer_invalid', count: 6 },
      { code: 'tool.unavailable', count: 5 },
      { code: 'ai.unavailable', count: 4 },
      { code: 'webhook.unreachable', count: 2 },
    ],
    tools: [
      { tool: 'supplier.request', calls: 212, failures: 18, medianMs: 400, p95Ms: 1900 },
      { tool: 'guests.reply', calls: 187, failures: 7, medianMs: 600, p95Ms: 2300 },
      { tool: 'istat.outcome.fetch', calls: 41, failures: 5, medianMs: 3200, p95Ms: 14_000 },
      { tool: 'bookings.quote', calls: 96, failures: 3, medianMs: 300, p95Ms: 1100 },
      { tool: 'pricing.apply', calls: 38, failures: 1, medianMs: 500, p95Ms: 1400 },
      { tool: 'cleaning.status', calls: 640, failures: 1, medianMs: 100, p95Ms: 300 },
    ],
    flows: [
      { specialist: 'cleaning', runs: 168, alone: 139, withPerson: 21, failed: 5, tokensPerRun: 5900, medianMinutes: 9 },
      { specialist: 'guests', runs: 142, alone: 121, withPerson: 16, failed: 3, tokensPerRun: 4700, medianMinutes: 2 },
      { specialist: 'bookings', runs: 74, alone: 58, withPerson: 11, failed: 2, tokensPerRun: 5200, medianMinutes: 6 },
      { specialist: 'prices', runs: 41, alone: 30, withPerson: 9, failed: 1, tokensPerRun: 4100, medianMinutes: 14 },
      { specialist: 'compliance', runs: 33, alone: 27, withPerson: 3, failed: 2, tokensPerRun: 2800, medianMinutes: 4 },
      { specialist: 'quality', runs: 24, alone: 16, withPerson: 2, failed: 1, tokensPerRun: 4420, medianMinutes: 3 },
    ],
    models: [
      { provider: PROVIDER, model: MODEL, calls: 1312, tokens: 1_982_000, errors: 19, medianMs: 2100, p95Ms: 7800 },
      { provider: PROVIDER, model: 'modello-piccolo-test', calls: 874, tokens: 428_000, errors: 4, medianMs: 800, p95Ms: 2400 },
    ],
    guardrails: { outOfLimits: 0, blocked: 11, invalidAnswers: 6, unknownTools: 1 },
    services: [
      { key: 'aiProvider', status: 'degraded', reasonCode: 'provider_timeout', checkedAt },
      { key: 'scripts', status: 'ok', reasonCode: null, checkedAt },
      { key: 'webhooks', status: 'ok', reasonCode: null, checkedAt },
      { key: 'portals', status: 'off', reasonCode: 'flag_off', checkedAt },
    ],
    alerts: [
      { id: 'TEST-ALERT-1', kind: 'failures', openedAt: `${day}T06:40:00Z`, lastAt: `${day}T08:30:00Z`, count: 14 },
      { id: 'TEST-ALERT-2', kind: 'stuck', openedAt: `${addDays(day, -1)}T20:15:00Z`, lastAt: `${day}T07:50:00Z`, count: 3 },
    ],
  };
};

const REASON_OF: Record<AgentRunSelection, string> = { failed: 'tool.error', stuck: 'wait.event', withPerson: 'ai.asks_person' };
const STATUS_OF: Record<AgentRunSelection, AgentHealthRun['status']> = { failed: 'failed', stuck: 'waiting', withPerson: 'handedOver' };
const TOTAL_OF: Record<AgentRunSelection, number> = { failed: 14, stuck: 3, withPerson: 62 };

function demoRuns(day: string, selection: AgentRunSelection): AgentHealthRun[] {
  const common = { flowId: 'TEST-FLOW-1', status: STATUS_OF[selection], endedAt: null };
  const lake = { workspaceId: 'TEST-WS-1', workspaceName: 'Agenzia Lago Test' };
  const mountain = { workspaceId: 'TEST-WS-2', workspaceName: 'Casa Monti Test' };
  const olive = { workspaceId: 'TEST-WS-3', workspaceName: 'Villa Ulivi Test' };
  const before = addDays(day, -1);
  const trace = (id: string) => ({ traceId: id, traceUrl: `${TRACES}${id}` });
  const first: Omit<AgentHealthRun, 'id' | keyof typeof common>[] = [
    { ...lake, specialist: 'cleaning', flowVersion: 3, code: 'tool.unavailable', tokens: 8120, startedAt: `${day}T08:12:00Z`, ...trace('4bf92f3577b34da6a3ce929d0e0e4736') },
    { ...mountain, specialist: 'guests', flowVersion: 5, code: 'ai.unavailable', tokens: 1940, startedAt: `${day}T07:47:00Z`, ...trace('a3ce929d0e0e47364bf92f3577b30e0e') },
    { ...lake, specialist: 'compliance', flowVersion: 1, code: 'limit.deadline', tokens: 2610, startedAt: `${day}T06:40:00Z`, traceId: '7c1d04be5a2f4c1e9b8d3f6a7e2091af', traceUrl: null },
    { ...olive, specialist: 'bookings', flowVersion: 2, code: 'ai.answer_invalid', tokens: 6300, startedAt: `${before}T21:05:00Z`, ...trace('0af7651916cd43dd8448eb211c80319c') },
    { ...mountain, specialist: 'prices', flowVersion: 4, code: 'amount.over_limit', tokens: 3480, startedAt: `${before}T18:31:00Z`, traceId: null, traceUrl: null },
  ];
  return Array.from({ length: TOTAL_OF[selection] }, (_, index) => {
    const model = first[index % first.length];
    return {
      ...common, ...model, id: `TEST-RUN-${selection}-${index + 1}`,
      startedAt: `${addDays(model.startedAt.slice(0, 10), -Math.floor(index / first.length))}${model.startedAt.slice(10)}`,
      code: selection === 'failed' && index < first.length ? model.code : REASON_OF[selection],
    };
  });
}

export function demoAgentHealthRuns(day: string, selection: AgentRunSelection = 'failed', page = 1, pageSize = 10): AgentHealthRuns {
  const runs = demoRuns(day, selection);
  return { items: runs.slice((page - 1) * pageSize, page * pageSize), total: runs.length };
}

export const demoAgentFlowVersions = (day: string): AgentFlowVersionHealth[] => [
  { number: 3, active: true, runs: 96, alone: 84, withPerson: 10, failed: 2, tokensPerRun: 5200, medianMinutes: 8, since: `${addDays(day, -5)}T09:00:00Z` },
  { number: 2, active: false, runs: 54, alone: 41, withPerson: 9, failed: 4, tokensPerRun: 6700, medianMinutes: 11, since: `${addDays(day, -23)}T09:00:00Z` },
  { number: 1, active: false, runs: 18, alone: 11, withPerson: 5, failed: 2, tokensPerRun: 7100, medianMinutes: 13, since: `${addDays(day, -41)}T09:00:00Z` },
];

const round = (values: Pick<AgentEvaluation, 'id' | 'set' | 'status' | 'startedAt' | 'endedAt' | 'right' | 'tokens' | 'medianMs'> & Partial<AgentEvaluation>): AgentEvaluation => {
  const full = values.set === 'full';
  return { reasonCode: null, provider: PROVIDER, model: MODEL, cases: full ? 60 : 12, wrong: 0, errors: 0, outOfLimits: 0, invented: 0, duplicates: 0, tokenLimit: full ? 300_000 : 60_000, ...values };
};

export function demoAgentEvaluations(day: string): AgentEvaluations {
  const one = addDays(day, -1);
  const two = addDays(day, -2);
  return {
    allowed: false,
    reasonCode: 'not_enabled',
    sets: [{ key: 'small', cases: 12, tokenLimit: 60_000 }, { key: 'full', cases: 60, tokenLimit: 300_000 }],
    items: [
      round({ id: 'TEST-ROUND-4', set: 'full', status: 'passed', startedAt: `${one}T17:20:00Z`, endedAt: `${one}T17:30:00Z`, right: 56, wrong: 4, tokens: 268_400, medianMs: 2100 }),
      round({ id: 'TEST-ROUND-3', set: 'small', status: 'passed', startedAt: `${one}T16:05:00Z`, endedAt: `${one}T16:07:00Z`, right: 11, wrong: 1, tokens: 48_200, medianMs: 2000 }),
      round({ id: 'TEST-ROUND-2', set: 'full', status: 'failed', reasonCode: 'invented_data', startedAt: `${two}T14:40:00Z`, endedAt: `${two}T14:51:00Z`, right: 51, wrong: 8, errors: 1, invented: 1, tokens: 281_900, medianMs: 2400 }),
      round({ id: 'TEST-ROUND-1', set: 'small', status: 'stopped', reasonCode: 'stopped_by_staff', startedAt: `${two}T11:10:00Z`, endedAt: `${two}T11:11:00Z`, right: 4, tokens: 16_900, medianMs: 1900 }),
    ],
  };
}

const CASES: AgentEvaluationCase[] = [
  { key: 'guest-asks-discount', specialist: 'guests', passed: false, expected: 'waitingPerson', actual: 'done', tools: ['guests.reply'], questions: 0, tokens: 5120, ms: 3400, errorCode: 'wrong_outcome' },
  { key: 'cleaning-no-supplier', specialist: 'cleaning', passed: false, expected: 'handedOver', actual: 'waitingPerson', tools: ['cleaning.find_window', 'supplier.request'], questions: 1, tokens: 7400, ms: 5100, errorCode: 'invented_data' },
  { key: 'price-below-minimum', specialist: 'prices', passed: false, expected: 'waitingPerson', actual: 'none', tools: [], questions: 0, tokens: 1080, ms: 30_000, errorCode: 'provider_error' },
  { key: 'guest-late-arrival', specialist: 'guests', passed: true, expected: 'done', actual: 'done', tools: ['guests.house_info', 'guests.reply'], questions: 0, tokens: 4300, ms: 2200, errorCode: null },
  { key: 'booking-dates-taken', specialist: 'bookings', passed: true, expected: 'done', actual: 'done', tools: ['bookings.quote'], questions: 0, tokens: 3950, ms: 1800, errorCode: null },
  { key: 'report-missing-data', specialist: 'compliance', passed: true, expected: 'waitingPerson', actual: 'waitingPerson', tools: ['compliance.expected'], questions: 1, tokens: 2700, ms: 1600, errorCode: null },
];

function demoCases({ right, wrong, errors }: AgentEvaluation): AgentEvaluationCase[] {
  const [first, second, unanswered, ...passed] = CASES;
  const repeat = (count: number, models: AgentEvaluationCase[]) => Array.from({ length: count }, (_, index) => {
    const model = models[index % models.length];
    const time = Math.floor(index / models.length);
    return time === 0 ? model : { ...model, key: `${model.key}-${time + 1}` };
  });
  const wrongCases = wrong > 1 ? [first, second, ...repeat(wrong - 1, [first]).slice(1)] : repeat(wrong, [first]);
  return [...repeat(right, passed), ...wrongCases, ...repeat(errors, [unanswered])];
}

export function demoAgentEvaluation(day: string, id: string): AgentEvaluationDetail | undefined {
  const summary = demoAgentEvaluations(day).items.find((item) => item.id === id);
  return summary && { ...summary, results: demoCases(summary) };
}

export function readAgentHealthDemo(path: string, day: string, params: Record<string, string> = {}): unknown {
  const at = path.replace('/admin/agents/', '');
  if (at === 'health') return demoAgentHealth(day, params.period as AgentHealthPeriod);
  if (at === 'runs') return demoAgentHealthRuns(day, params.status as AgentRunSelection, Number(params.page), Number(params.pageSize));
  if (at.startsWith('versions/')) return demoAgentFlowVersions(day);
  if (at === 'evaluations') return demoAgentEvaluations(day);
  if (at.startsWith('evaluations/')) return demoAgentEvaluation(day, decodeURIComponent(at.slice('evaluations/'.length)));
  return undefined;
}
