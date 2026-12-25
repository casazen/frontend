import type { Page } from '@playwright/test';
import {
  AGENTS_NOW, ARRIVAL_ROUTINE, FLOWS, ME, OVERVIEW, ROUTINES, RUNS, SETTINGS, flowDetail, runDetail,
} from '../../src/test/agents-fixtures';
import type { AgentFlowSummary, AgentOverview, AgentRunSummary, AgentSettings } from '../../src/types/agents.types';
import { demoSections, mockFeatureFlags } from './stay-journey-mock';

export interface AgentsState {
  flows: AgentFlowSummary[];
  runs: AgentRunSummary[];
  overview: AgentOverview;
  settings: AgentSettings;
  calls: { method: string; path: string; body: unknown }[];
}

const bookings = [
  { id: 'booking-1', bookingCode: 'TEST-00042', propertyName: 'Casa Trastevere (TEST)', guestName: 'Ospite di prova', checkInDate: '2026-12-29', checkOutDate: '2027-01-02' },
];

/** The API of the agents answered from the data of the boards; the writes change the state, so the page can be followed after an action. */
export async function mockAgents(page: Page, { flags = {}, ...changes }: Partial<AgentsState> & { flags?: Record<string, boolean> } = {}): Promise<AgentsState> {
  const state: AgentsState = { flows: FLOWS, runs: RUNS, overview: OVERVIEW, settings: SETTINGS, calls: [], ...changes };
  await page.clock.setFixedTime(new Date(AGENTS_NOW));
  await mockFeatureFlags(page, { unifiedNavigation: true, routines: true, agentEngine: true, agentWebhooks: true, ...flags });
  await page.route(/\/api\/settings\/sections(\?|$)/, (route) => route.fulfill({ json: demoSections() }));
  await page.route(/\/api\/message-templates(\?|$)/, (route) => route.fulfill({ json: [{ id: 'demo-arrival', name: "Istruzioni per l'arrivo", subject: '', body: '', language: 'it' }] }));
  await page.route(/\/api\/bookings\/search(\?|$)/, (route) => route.fulfill({ json: { items: bookings, page: 1, pageSize: 25, totalCount: 1 } }));
  await page.route(/\/api\/routines(\/|\?|$)/, (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname.endsWith('/actions')) return route.fulfill({ json: ['CreateCleaningRequest', 'RequestReview', 'MessageToGuest'].map((type) => ({ type, available: true, code: null })) });
    if (pathname.endsWith('/executions')) return route.fulfill({ json: [] });
    if (pathname.endsWith('/simulate')) {
      return route.fulfill({ json: { routineId: ARRIVAL_ROUTINE.id, routineName: ARRIVAL_ROUTINE.name, conditionsMatched: true, wouldExecute: true, actions: [{ index: 0, type: 'MessageToGuest', wouldBlock: false }], testMode: false, active: true } });
    }
    return route.fulfill({ json: ROUTINES });
  });
  await page.route(/\/api\/agents\//, (route) => {
    const request = route.request();
    const { pathname, searchParams } = new URL(request.url());
    const [part, id, action] = pathname.split('/api/agents/')[1].split('/').map(decodeURIComponent);
    if (request.method() !== 'GET') state.calls.push({ method: request.method(), path: [part, id, action].filter(Boolean).join('/'), body: request.postDataJSON() });
    const missing = () => route.fulfill({ status: 404, json: { code: 'not_found', message: '' } });

    if (part === 'overview') return route.fulfill({ json: state.overview });
    if (part === 'settings') {
      if (request.method() === 'PUT') state.settings = { ...state.settings, ...request.postDataJSON() };
      return route.fulfill({ json: state.settings });
    }
    if (part === 'flows') {
      if (!id) return route.fulfill({ json: state.flows });
      const flow = state.flows.find((candidate) => candidate.id === id);
      if (!flow) return missing();
      if (action === 'test') return route.fulfill({ json: { cases: [{ label: 'Casa Trastevere (TEST)', outcome: 'ok', detail: 'Chiede ad Anna, 55 €' }, { label: 'Casa Navigli (TEST)', outcome: 'ask', detail: 'Marco chiede 70 €' }], summary: { ok: 1, ask: 1, fail: 0 } } });
      if (action === 'run') return route.fulfill({ json: RUNS[0] });
      const changed = action === 'pause' ? { ...flow, status: 'paused' as const } : action === 'activate' ? { ...flow, status: 'active' as const } : request.method() === 'PATCH' ? { ...flow, ...request.postDataJSON() } : flow;
      state.flows = state.flows.map((candidate) => (candidate.id === id ? changed : candidate));
      return route.fulfill({ json: flowDetail(changed) });
    }
    if (part === 'runs') {
      if (!id) return route.fulfill({ json: state.runs.filter((run) => ['flowId', 'subjectId'].every((name) => !searchParams.get(name) || searchParams.get(name) === (name === 'flowId' ? run.flowId : run.subject?.id))) });
      const run = state.runs.find((candidate) => candidate.id === id);
      if (!run) return missing();
      const status = action === 'cancel' ? 'cancelled' as const : action === 'take-over' ? 'handedOver' as const : action ? 'running' as const : run.status;
      const changed = action ? { ...run, status, question: null, assignee: action === 'take-over' ? { name: ME.name, isMe: true } : null } : run;
      state.runs = state.runs.map((candidate) => (candidate.id === id ? changed : candidate));
      if (action) state.overview = { ...state.overview, questions: state.overview.questions.filter((question) => question.id !== id) };
      const managed = state.flows.some((flow) => flow.id === run.flowId && flow.canEdit);
      return route.fulfill({ json: runDetail(changed, managed ? {} : { canResume: false }) });
    }
    return missing();
  });
  return state;
}
