import type { Page } from '@playwright/test';
import { CLEANING_FLOW } from '../../src/test/agents-fixtures';
import {
  ACTIVATED, ALREADY_DONE, ASKS_WHO, CANNOT, CONFLICTS, MATCHES, MEMORY, PROPOSES_CLEANING, SUGGESTIONS, TRIED,
} from '../../src/test/agents-create-fixtures';
import type { AgentImprovement, AgentMemoryItem, AgentNotice, AgentRequestState, AgentSuggestion, AgentWebhookTarget } from '../../src/types/agents.types';
import { mockAgents, type AgentsState } from './agents-mock';

export interface CreateState extends AgentsState {
  request: AgentRequestState | null;
  memory: AgentMemoryItem[];
  suggestions: AgentSuggestion[];
  notices: AgentNotice[];
  improvements: AgentImprovement[];
}

const FLAGS = { agentBuilder: true, agentMemory: true, automationSuggestions: true, agentFlowUpdates: true, agentWebhooks: true, agentImprovement: true };

/** What CasaZen answers to the first words: each sentence of the boards leads to its own panel. */
function firstAnswer(text: string): AgentRequestState {
  if (/domenica/i.test(text)) return MATCHES;
  if (/porta/i.test(text)) return CANNOT;
  if (/sera/i.test(text)) return CONFLICTS;
  if (/pulire/i.test(text)) return ALREADY_DONE;
  return { ...ASKS_WHO, messages: [{ from: 'you', text }] };
}

export async function mockAgentCreation(page: Page, { flags = {}, ...changes }: Partial<CreateState> & { flags?: Record<string, boolean> } = {}): Promise<CreateState> {
  const state: CreateState = Object.assign(await mockAgents(page, { flags: { ...FLAGS, ...flags }, ...changes }), {
    request: changes.request ?? null, memory: changes.memory ?? MEMORY, suggestions: changes.suggestions ?? SUGGESTIONS, notices: changes.notices ?? [], improvements: changes.improvements ?? [],
  });

  await page.route(/\/api\/agents\/(requests|memory|suggestions|notices|improvements)(\/|\?|$)/, (route) => {
    const request = route.request();
    const method = request.method();
    const [part, id, action] = new URL(request.url()).pathname.split('/api/agents/')[1].split('/').map(decodeURIComponent);
    const body = method === 'GET' || part === 'requests' && action === 'files' ? null : request.postDataJSON();
    if (method !== 'GET') state.calls.push({ method, path: [part, id, action].filter(Boolean).join('/'), body });
    const done = () => route.fulfill({ status: 204 });

    if (part === 'requests') {
      if (!id) state.request = firstAnswer(String(body.text));
      else if (action === 'answers') state.request = PROPOSES_CLEANING;
      else if (action === 'confirm') state.request = body.choice === 'cancel' ? null : body.autonomy || body.choice === 'modify' && state.request?.test ? ACTIVATED : TRIED;
      return state.request ? route.fulfill({ json: state.request }) : done();
    }
    if (part === 'memory') {
      if (!id && method === 'GET') return route.fulfill({ json: state.memory });
      if (!id) state.memory = [...state.memory, { ...MEMORY[2], id: 'memory-new', subject: null, scope: body.scope, text: body.text, createdAt: '2026-12-26T09:30:00Z' }];
      else if (method === 'DELETE' || action === 'reject') state.memory = state.memory.filter((item) => item.id !== id);
      else state.memory = state.memory.map((item) => (item.id === id ? { ...item, ...body, status: 'active' as const } : item));
      const item = state.memory.find((candidate) => candidate.id === (id ?? 'memory-new'));
      return item ? route.fulfill({ json: item }) : done();
    }
    if (part === 'suggestions') {
      if (!id) return route.fulfill({ json: state.suggestions });
      if (action === 'accept') return route.fulfill({ json: state.request = PROPOSES_CLEANING });
      const status = action === 'snooze' ? 'snoozed' : body.forever ? 'dismissed' : 'proposed';
      state.suggestions = state.suggestions.map((suggestion) => (suggestion.id === id ? { ...suggestion, status } : suggestion));
      return done();
    }
    if (part === 'improvements') {
      const improvement = state.improvements.find((candidate) => candidate.id === id);
      if (!id) return route.fulfill({ json: state.improvements });
      if (!improvement) return route.fulfill({ status: 404, json: { code: 'not_found', message: '' } });
      state.improvements = state.improvements.filter((candidate) => candidate !== improvement);
      return action === 'accept' ? route.fulfill({ json: { version: improvement.after.version } }) : done();
    }
    if (!id) return route.fulfill({ json: state.notices });
    state.notices = state.notices.filter((notice) => notice.id !== id);
    return done();
  });
  let hasKey = true;
  await page.route(/\/api\/agents\/flows\/[^/]+\/webhook(-key)?$/, (route) => {
    const method = route.request().method();
    const url = `https://api.example.com/api/webhooks/agents/${CLEANING_FLOW.id}`;
    if (method !== 'GET') hasKey = method === 'POST';
    if (method === 'DELETE') return route.fulfill({ status: 204 });
    return route.fulfill({ json: method === 'POST' ? { url, key: 'TEST-chiave-che-si-vede-una-volta' } : { url, hasKey, lastArrivalAt: '2026-12-26T07:40:00Z' } });
  });
  await page.route(/\/api\/agents\/webhook-targets\/[^/]+\/(confirm|secret)$/, (route) => {
    const request = route.request();
    const [id, action] = new URL(request.url()).pathname.split('/webhook-targets/')[1].split('/');
    state.calls.push({ method: request.method(), path: `webhook-targets/${id}/${action}`, body: request.postDataJSON() });
    if (action === 'secret') return route.fulfill({ json: { secret: 'TEST-segreto-che-si-vede-una-volta' } });
    const now = '2026-12-26T09:00:00Z';
    const change = (target: AgentWebhookTarget) => ({ ...target, confirmedAt: target.confirmedAt ?? now, ...(request.postDataJSON().includesGuests ? { includesGuests: true, guestsConfirmedAt: now } : {}) });
    state.settings = { ...state.settings, webhookTargets: state.settings.webhookTargets.map((target) => (target.id === id ? change(target) : target)) };
    return route.fulfill({ json: state.settings.webhookTargets.find((target) => target.id === id) });
  });
  return state;
}

/** The demo has no live channel: the suggestion is announced as the channel does when the event arrives. */
export async function announceSuggestion(page: Page, id: string) {
  await page.evaluate(async ([store, suggestion]) => {
    const { useAgentsStore } = await import(/* @vite-ignore */ store) as typeof import('../../src/features/agents/agents-store');
    useAgentsStore.getState().announce(suggestion);
  }, ['/src/features/agents/agents-store.ts', id]);
}
