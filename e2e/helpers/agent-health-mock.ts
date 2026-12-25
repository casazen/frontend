import type { Page } from '@playwright/test';
import { demoAgentEvaluation, demoAgentEvaluations, demoAgentHealth, readAgentHealthDemo } from '../../src/lib/guided-demo/agent-health-demo';
import type { AgentEvaluation, AgentEvaluations, AgentHealth } from '../../src/types/agent-health.types';
import { mockFeatureFlags } from './stay-journey-mock';

export const HEALTH_DAY = '2026-12-25';

export interface AgentHealthState {
  health: AgentHealth;
  evaluations: AgentEvaluations;
  calls: string[];
  /** While it is set, every read answers with this status. */
  failWith: number | null;
  noRuns: boolean;
}

/** The API of «Salute degli agenti» answered from the examples of the demo; a round that starts goes ahead at every read. */
export async function mockAgentHealth(page: Page, changes: Partial<AgentHealthState> = {}): Promise<AgentHealthState> {
  const state: AgentHealthState = {
    health: demoAgentHealth(HEALTH_DAY),
    evaluations: { ...demoAgentEvaluations(HEALTH_DAY), allowed: true, reasonCode: null },
    calls: [],
    failWith: null,
    noRuns: false,
    ...changes,
  };
  await page.clock.install({ time: new Date(`${HEALTH_DAY}T08:42:00Z`) });
  await mockFeatureFlags(page, { unifiedNavigation: true, agentObservability: true });
  await page.route(/\/api\/admin\/agents\//, (route) => {
    const request = route.request();
    const { pathname, searchParams } = new URL(request.url());
    const path = pathname.split('/api')[1];
    state.calls.push(`${request.method()} ${path.replace('/admin/agents/', '')}`);
    if (state.failWith) return route.fulfill({ status: state.failWith, json: {} });
    if (request.method() === 'POST') return route.fulfill({ status: path.endsWith('/stop') ? 200 : 202, json: path.endsWith('/stop') ? stop(state) : start(state, request.postDataJSON().set) });
    if (path.endsWith('/health')) return route.fulfill({ json: { ...state.health, period: searchParams.get('period') } });
    if (path.endsWith('/runs') && state.noRuns) return route.fulfill({ json: { items: [], total: 0 } });
    if (path.endsWith('/evaluations')) return route.fulfill({ json: state.evaluations });
    const data = readAgentHealthDemo(path, HEALTH_DAY, Object.fromEntries(searchParams));
    return data === undefined ? route.fulfill({ status: 404, json: { code: 'evaluation_not_found' } }) : route.fulfill({ json: data });
  });
  return state;
}

function replace(state: AgentHealthState, round: AgentEvaluation): AgentEvaluation {
  state.evaluations = { ...state.evaluations, items: [round, ...state.evaluations.items.filter(({ id }) => id !== round.id)] };
  return round;
}

function start(state: AgentHealthState, set: AgentEvaluation['set']): AgentEvaluation {
  const { cases, tokenLimit } = state.evaluations.sets.find(({ key }) => key === set)!;
  const model = demoAgentEvaluation(HEALTH_DAY, 'TEST-ROUND-4')!;
  return replace(state, {
    ...model, id: 'TEST-ROUND-5', set, status: 'queued', startedAt: null, endedAt: null, cases, tokenLimit, right: 0, wrong: 0, errors: 0, tokens: 0, medianMs: null,
  });
}

export function advance(state: AgentHealthState, changes: Partial<AgentEvaluation>): AgentEvaluation {
  return replace(state, { ...state.evaluations.items[0], ...changes });
}

const stop = (state: AgentHealthState) => advance(state, { status: 'stopped', reasonCode: 'stopped_by_staff', endedAt: `${HEALTH_DAY}T08:44:00Z` });
