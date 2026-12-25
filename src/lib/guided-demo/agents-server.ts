import { addDays } from '@/lib/stay-dates';
import type { Routine } from '@/types';
import type {
  AgentAssistantLink, AgentFlowDetail, AgentFlowSummary, AgentMemoryItem, AgentOverview, AgentPortal, AgentRequestConfirm, AgentRequestState, AgentRunDetail, AgentRunSummary, AgentTestResult, AgentWebhookTarget,
} from '@/types/agents.types';
import { ASSISTED_ID, CLEANING_ID, DEMO_SITES, HOME, STAY, demoAgents, demoFlow, demoPortal, demoRunActions, type DemoAgents } from './agents-data';
import { DEMO_TEMPLATES, demoTemplates } from './agents-templates';
import { sampleVilla } from './scenario';

/** The functions of the agents that have a screen. */
export const DEMO_AGENT_FLAGS = {
  agentEngine: true, agentBuilder: true, agentScripts: true, agentWebhooks: true, agentFlowUpdates: true, agentMemory: true, agentImprovement: true, automationSuggestions: true, agentBrowser: true,
  agentSpidAccess: true, agentMcp: true,
};

export interface DemoRequest {
  method: string;
  path: string;
  params: Record<string, string>;
  body: Record<string, unknown>;
}

type Answer = { status: number; data?: unknown };
const ok = (data: unknown): Answer => ({ status: 200, data });
const DONE: Answer = { status: 204 };
const MISSING: Answer = { status: 404, data: { code: 'not_found', message: '' } };

let kept: { day: string; state: DemoAgents } | null = null;

/** What the visitor changes lasts until the page is loaded again, and never leaves the browser. */
function stateOf(day: string): DemoAgents {
  if (kept?.day !== day) kept = { day, state: demoAgents(day) };
  return kept.state;
}

export function forgetDemoAgents(): void {
  kept = null;
}

export function answerDemoAgents(request: DemoRequest, day: string): Answer | null {
  const [root, part, ...rest] = request.path.split('/').filter(Boolean).map(decodeURIComponent);
  if (root === 'routines') return routines({ state: stateOf(day), day, request, rest: part ? [part, ...rest] : [] });
  if (root !== 'agents' || !part) return null;
  const state = stateOf(day);
  const context: Context = { state, day, request, rest };
  switch (part) {
    case 'overview': return ok(overviewOf(state));
    case 'settings': return settings(context);
    case 'mcp': return assistantLink(context);
    case 'flows': return flows(context);
    case 'runs': return runs(context);
    case 'requests': return requests(context);
    case 'templates': return templates(context);
    case 'memory': return memory(context);
    case 'suggestions': return suggestions(context);
    case 'notices': return listOrAnswer(state, 'notices', rest[0]);
    case 'improvements': return improvements(context);
    case 'webhook-targets': return webhookTargets(context);
    case 'portals': return portals(context);
    default: return MISSING;
  }
}

interface Context {
  state: DemoAgents;
  day: string;
  request: DemoRequest;
  rest: string[];
}

const text = (value: unknown): string => (typeof value === 'string' ? value : '');

function replace<TItem extends { id: string }>(list: readonly TItem[], next: TItem): TItem[] {
  return list.some(({ id }) => id === next.id) ? list.map((item) => (item.id === next.id ? next : item)) : [...list, next];
}

function overviewOf(state: DemoAgents): AgentOverview {
  return {
    questions: state.runs.filter(({ question }) => question).map(summaryOfRun),
    counts: {
      flows: state.flows.length, runsToday: state.runs.length, memoryToConfirm: state.memory.filter(({ status }) => status === 'proposed').length,
      suggestions: state.suggestions.filter(({ status }) => status === 'proposed').length,
    },
  };
}

function listOrAnswer(state: DemoAgents, part: 'notices' | 'improvements', id: string | undefined): Answer {
  if (!id) return ok(state[part]);
  if (part === 'notices') state.notices = state.notices.filter((notice) => notice.id !== id);
  else state.improvements = state.improvements.filter((improvement) => improvement.id !== id);
  return DONE;
}

function settings({ state, request }: Context): Answer {
  if (request.method === 'put') state.settings = { ...state.settings, ...request.body };
  return ok(state.settings);
}

/** Off until the visitor turns it on, as in a real workspace. */
function assistantLink({ state, request }: Context): Answer {
  if (request.method === 'put') state.assistantAllowed = request.body.allowed === true;
  const allowed = state.assistantAllowed;
  return ok({ available: allowed, url: allowed ? 'https://api.example.com/mcp' : null, canAct: allowed, allowed, canManage: true, reasonCode: allowed ? null : 'org_off' } satisfies AgentAssistantLink);
}

const summaryOf = ({ id, name, goal, status, autonomy, stepKinds, version, createdBy, owner, canEdit, trigger, stats, routineId, builtin, usesAi, updatedAt }: AgentFlowDetail): AgentFlowSummary =>
  ({ id, name, goal, status, autonomy, stepKinds, version, createdBy, owner, canEdit, trigger, stats, routineId, builtin, usesAi, updatedAt });

const summaryOfRun = ({ id, flowId, flowName, subject, status, startedAt, endedAt, deadline, tokens, question, assignee }: AgentRunDetail): AgentRunSummary =>
  ({ id, flowId, flowName, subject, status, startedAt, endedAt, deadline, tokens, question, assignee });

const TRIAL: AgentTestResult = {
  cases: [
    { label: `${sampleVilla.name} · un soggiorno passato`, outcome: 'ok', detail: 'Chiede ad Anna (TEST), 55 €' }, { label: `${sampleVilla.name} · un altro soggiorno`, outcome: 'ok', detail: 'Chiede a Marco (TEST), 55 €' },
    { label: `${sampleVilla.name} · una domenica`, outcome: 'ask', detail: 'Marco (TEST) chiede 70 €' },
  ],
  summary: { ok: 2, ask: 1, fail: 0 },
};

/** The version that starts to work: a new one, or one that is already there. */
function withVersion(flow: AgentFlowDetail, number: number, reason: string, day: string): AgentFlowDetail {
  const known = flow.versions.some((version) => version.number === number);
  const versions = known ? flow.versions : [{ number, active: true, reason, author: 'Demo User', createdAt: `${day}T10:00:00Z`, canRestore: false }, ...flow.versions];
  const next = { ...flow, version: number, versions: versions.map((version) => ({ ...version, active: version.number === number, canRestore: version.number !== number })) };
  const whole = flow.routineId ? demoAgents(day).flows.find(({ id }) => id === flow.id)?.steps : undefined;
  if (!whole) return next;
  // The first version was the routine alone: going back to it leaves the agents out.
  const steps = number === 1 ? whole.filter(({ kind }) => kind === 'routine') : whole;
  return { ...next, steps, stepKinds: steps.map(({ kind, title }) => ({ kind, label: title })) };
}

const lastVersion = (flow: AgentFlowDetail) => Math.max(...flow.versions.map(({ number }) => number));

const hookOf = (flowId: string) => `https://api.example.com/api/webhooks/agents/${flowId}`;

function flows({ state, day, request: { method, body }, rest: [id, action] }: Context): Answer {
  if (!id) return ok(state.flows.map(summaryOf));
  const flow = state.flows.find((candidate) => candidate.id === id);
  if (!flow) return MISSING;
  const save = (next: AgentFlowDetail) => {
    state.flows = replace(state.flows, next);
    return ok(next);
  };
  if (method === 'delete' && !action) {
    state.flows = state.flows.filter((candidate) => candidate.id !== id);
    return DONE;
  }
  if (method === 'patch') return save({ ...flow, ...body, limits: 'maxAmount' in body ? { ...flow.limits, maxAmount: body.maxAmount as number | null } : flow.limits });
  switch (action) {
    case undefined: return ok({ ...flow, notice: state.notices.find(({ flowId }) => flowId === id) ?? null });
    case 'activate': return save({ ...flow, status: 'active' });
    case 'pause': return save({ ...flow, status: 'paused' });
    case 'restore': return save(withVersion(flow, Number(body.version), '', day));
    case 'duplicate': return save({ ...flow, id: `${id}-copy-${state.flows.length}`, name: `${flow.name} (copia)`, status: 'draft' });
    case 'test': return ok(TRIAL);
    case 'webhook': return ok({ url: hookOf(id), hasKey: state.webhookKeys.includes(id), lastArrivalAt: state.webhookKeys.includes(id) ? `${day}T06:40:00Z` : null });
    case 'webhook-key': {
      state.webhookKeys = state.webhookKeys.filter((known) => known !== id);
      if (method === 'delete') return DONE;
      state.webhookKeys.push(id);
      return ok({ url: hookOf(id), key: 'TEST-chiave-di-prova' });
    }
    case 'run': {
      const run: AgentRunDetail = {
        id: `demo-run-${state.runs.length + 1}`, flowId: id, flowName: flow.name, goal: flow.goal, subject: body.subjectType === 'property' ? HOME : { ...STAY, id: text(body.subjectId) || STAY.id }, status: 'done', startedAt: `${day}T10:00:00Z`,
        endedAt: `${day}T10:01:00Z`, deadline: `${addDays(day, 1)}T10:00:00Z`, tokens: 0, ...demoRunActions('done'), question: null, assignee: null, checks: [], version: flow.version,
        steps: flow.steps.map(({ kind, title, detail, agentName }, index) => ({ number: index + 1, kind, title, detail, actor: agentName, outcome: 'ok', at: `${day}T10:00:00Z`, proof: [] })),
      };
      state.runs = [run, ...state.runs];
      return ok(summaryOfRun(run));
    }
    default: return MISSING;
  }
}

/** A routine is written, tried and turned on with its own tools also from here: it is a flow of one step. The other addresses keep their fixed examples. */
function routines({ state, day, request: { method, body }, rest: [id, action] }: Context): Answer | null {
  const routine = state.routines.find((candidate) => candidate.id === id);
  if (method === 'get') return id ? null : ok(state.routines);
  if (method === 'delete' && routine) {
    state.routines = state.routines.filter((candidate) => candidate.id !== id);
    state.flows = state.flows.filter((flow) => flow.routineId !== id || flow.stepKinds.length > 1);
    return DONE;
  }
  if (method === 'put' && routine && (!action || action === 'active' || action === 'test-mode')) return ok(saveRoutine(state, day, routine, body));
  if (method !== 'post' || id) return null;
  return ok(saveRoutine(state, day, {
    id: `demo-routine-${state.routines.length + 1}`, orgId: 'demo', name: '', eventType: 'CheckinOccurred', eventConfig: '{}', conditionJson: '{}', actionsJson: '[]', testMode: false, active: true,
  }, body));
}

function saveRoutine(state: DemoAgents, day: string, before: Routine, { eventConfig, condition, actions, ...change }: Record<string, unknown>): Routine {
  const routine: Routine = {
    ...before, ...change, ...(eventConfig ? { eventConfig: JSON.stringify(eventConfig) } : {}), ...(condition ? { conditionJson: JSON.stringify(condition) } : {}),
    ...(actions ? { actionsJson: JSON.stringify(actions) } : {}),
  };
  state.routines = replace(state.routines, routine);
  const alone = state.flows.find((flow) => flow.routineId === routine.id && flow.stepKinds.length === 1);
  const known = state.flows.some((flow) => flow.routineId === routine.id);
  if (alone || !known) {
    const status = !routine.active ? 'paused' as const : routine.testMode ? 'testing' as const : 'active' as const;
    state.flows = replace(state.flows, demoFlow(day, {
      id: alone?.id ?? `demo-flow-${routine.id}`, name: routine.name, goal: routine.agentObjective ?? routine.name, status, usesAi: false, routineId: routine.id, routine,
      steps: [{ key: 'routine', kind: 'routine', title: routine.name, detail: null, agentName: null, tools: [], status: 'idle' }],
    }));
  }
  return routine;
}

const NEXT_STATUS = { answer: 'done', cancel: 'cancelled', 'take-over': 'handedOver', resume: 'running' } as const;

function closeRun(state: DemoAgents, run: AgentRunDetail, status: AgentRunDetail['status'], title: string, day: string, detail: string | null = null): AgentRunDetail {
  const next: AgentRunDetail = {
    ...run, status, question: null, endedAt: status === 'done' || status === 'cancelled' ? `${day}T10:00:00Z` : null, assignee: status === 'handedOver' ? { name: 'Demo User', isMe: true } : null, ...demoRunActions(status),
    steps: [...run.steps, { number: run.steps.length + 1, kind: 'confirm', actor: 'Demo User', title, detail, outcome: 'ok', at: `${day}T10:00:00Z`, proof: [] }],
  };
  state.runs = replace(state.runs, next);
  return next;
}

function runs({ state, day, request: { params, body }, rest: [id, action] }: Context): Answer {
  if (!id) {
    const same = (wanted: string | undefined, value: string | undefined) => !wanted || wanted === value;
    return ok(state.runs.filter((run) => same(params.flowId, run.flowId) && same(params.status, run.status) && same(params.subjectId, run.subject?.id)).map(summaryOfRun));
  }
  const run = state.runs.find((candidate) => candidate.id === id);
  if (!run) return MISSING;
  if (!action) return ok(run);
  const status = NEXT_STATUS[action as keyof typeof NEXT_STATUS];
  if (!status) return MISSING;
  const chosen = run.question?.options.find(({ key }) => key === body.option)?.label;
  return ok(closeRun(state, run, status, action === 'answer' ? `Hai risposto: ${chosen ?? ''}` : action === 'cancel' ? 'Incarico annullato' : action === 'take-over' ? 'Ci pensi tu' : 'Riprendo il lavoro', day, action === 'answer' && body.option === 'reject' && body.reason ? `Che cosa non andava: ${text(body.reason)}` : null));
}

function newFlow(state: DemoAgents, day: string, words: string, name?: string): AgentFlowDetail {
  const ready = DEMO_TEMPLATES.find((template) => template.name === name);
  if (ready) return demoFlow(day, { id: `demo-flow-new-${state.flows.length}`, name: ready.name, goal: ready.description, status: 'draft', trigger: ready.trigger, usesAi: ready.usesAi, steps: ready.steps });
  return demoFlow(day, {
    id: `demo-flow-new-${state.flows.length}`, name: 'Casa pronta per gli ospiti', goal: words, status: 'draft', trigger: { kind: 'event', label: "Alla partenza dell'ospite" },
    steps: [
      { key: 'request', kind: 'agent', title: 'Pulizie', detail: 'Trova chi pulisce e quando', agentName: 'Pulizie', tools: ['supplier.request'], status: 'idle' },
      { key: 'quality', kind: 'check', title: 'Qualità', detail: 'Controlla le foto', agentName: 'Qualità', tools: ['cleaning.read_proof'], status: 'idle' },
    ],
  });
}

function firstAnswer(state: DemoAgents, id: string, words: string, flowId: string): AgentRequestState {
  const empty: AgentRequestState = { id, status: 'asking', messages: [{ from: 'you', text: words }], question: null, proposal: null, match: null, gap: null, test: null, result: null };
  const known = state.flows.find((flow) => flow.id === flowId);
  if (known) return { ...empty, status: 'match', match: { flowId, name: known.name, before: known.goal, after: words } };
  if (/domenica/i.test(words)) {
    return { ...empty, status: 'match', match: { flowId: CLEANING_ID, name: 'Pulizie tra i soggiorni', before: 'Contatta prima Anna (TEST), poi Marco (TEST)', after: 'La domenica contatta prima Marco (TEST)' } };
  }
  if (/porta|serratura/i.test(words)) {
    return { ...empty, status: 'notPossible', gap: { title: 'Non posso aprire la serratura', detail: `La serratura di ${sampleVilla.name} non è collegata.`, alternative: 'Manda il codice a mano' } };
  }
  return {
    ...empty,
    question: {
      id: `${id}-question`, text: 'Chi contatto per prima?', kind: 'choice', allowText: true,
      options: [{ key: 'anna', label: 'Anna (TEST), poi Marco (TEST)' }, { key: 'first', label: 'Chi risponde prima' }, { key: 'ask', label: 'Te lo chiedo ogni volta' }],
    },
  };
}

function proposal(state: DemoAgents, day: string, request: AgentRequestState): AgentRequestState {
  const flow = newFlow(state, day, "Ogni casa pulita e controllata un'ora prima dell'arrivo");
  return {
    ...request, status: 'proposal', question: null, messages: [...request.messages, { from: 'casazen', text: 'A ogni partenza trovo chi pulisce e controllo che la casa sia pronta.' }],
    proposal: {
      name: flow.name, goal: flow.goal, definition: flow.definition, steps: flow.steps.map(({ kind, title, detail }) => ({ kind, title, detail })),
      facts: [{ label: 'Case', value: 'Tutte' }, { label: 'Spesa massima', value: '60 €' }, { label: 'Ti chiede', value: 'Se nessuno può o se costa di più' }],
    },
  };
}

function confirm(state: DemoAgents, day: string, request: AgentRequestState, { choice, autonomy }: AgentRequestConfirm): AgentRequestState {
  if (request.status === 'done') return request;
  if (choice === 'cancel') return { ...request, status: 'done', question: null, result: null };
  if (choice === 'separate') return proposal(state, day, { ...request, match: null });
  // Only the cleanings have past stays to be tried on.
  const untried = DEMO_TEMPLATES.some(({ key, name }) => name === request.proposal?.name && key !== 'cleanings-between-stays');
  if (!request.test) return { ...request, status: 'ready', test: untried ? { cases: [], summary: { ok: 0, ask: 0, fail: 0 } } : TRIAL };
  const known = choice === 'modify' ? state.flows.find((flow) => flow.id === request.match?.flowId) : undefined;
  const flow: AgentFlowDetail = known
    ? withVersion({ ...known, autonomy: autonomy ?? known.autonomy }, lastVersion(known) + 1, request.match?.after ?? '', day)
    : { ...newFlow(state, day, request.proposal?.goal ?? '', request.proposal?.name), autonomy: autonomy ?? 'withinLimits', status: autonomy === 'testOnly' ? 'testing' : 'active' };
  state.flows = replace(state.flows, flow);
  return {
    ...request, status: 'done', messages: [...request.messages, { from: 'casazen', text: 'Parte alla prossima partenza.' }], result: { kind: 'flow', flowId: flow.id, label: `«${flow.name}» è attivo` },
  };
}

function templates({ state, day, request: { method }, rest: [key] }: Context): Answer {
  if (!key && method === 'get') return ok(demoTemplates());
  const template = DEMO_TEMPLATES.find((candidate) => candidate.key === key);
  if (!template) return { status: 404, data: { code: 'agent_template_not_found', message: '' } };
  const flow = newFlow(state, day, template.description, template.name);
  const same = state.flows.some(({ name, status }) => name === template.name && status === 'active');
  const request: AgentRequestState = {
    id: `demo-request-${Object.keys(state.requests).length + 1}`, status: 'proposal', question: null, match: null, gap: null, test: null, result: null,
    messages: [
      { from: 'you', text: `Usa il flusso pronto «${template.name}»` }, { from: 'casazen', text: template.description },
      ...(same ? [{ from: 'casazen' as const, text: `Hai già «${template.name}», acceso, che fa lo stesso lavoro nello stesso momento. Se attivi anche questo il lavoro si fa due volte: prima metti in pausa quello.` }] : []),
    ],
    proposal: {
      name: flow.name, goal: flow.goal, definition: flow.definition, steps: flow.steps.map(({ kind, title, detail }) => ({ kind, title, detail })),
      facts: [{ label: 'Case', value: 'Tutte' }, ...(flow.trigger ? [{ label: 'Quando parte', value: flow.trigger.label }] : [])],
    },
  };
  state.requests[request.id] = request;
  return ok(request);
}

function requests({ state, day, request: { method, body }, rest: [id, action] }: Context): Answer {
  const save = (next: AgentRequestState) => {
    state.requests[next.id] = next;
    return ok(next);
  };
  if (!id) return save(firstAnswer(state, `demo-request-${Object.keys(state.requests).length + 1}`, text(body.text), text(body.flowId)));
  const request = state.requests[id];
  if (!request) return MISSING;
  if (method === 'get') return ok(request);
  if (action === 'confirm') return save(confirm(state, day, request, body as unknown as AgentRequestConfirm));
  if (body.questionId !== request.question?.id) return { status: 409, data: { code: 'agent_request_question_changed', message: '' } };
  return save(proposal(state, day, request));
}

function memory({ state, day, request: { method, body, params }, rest: [id, action] }: Context): Answer {
  const save = (item: AgentMemoryItem) => {
    state.memory = replace(state.memory, item);
    return ok(item);
  };
  if (!id && method === 'get') return ok(state.memory.filter(({ status, scope }) => (!params.status || params.status === status) && (!params.scope || params.scope === scope)));
  if (!id) {
    return save({
      id: `demo-memory-${state.memory.length + 1}`, scope: text(body.scope), text: text(body.text), subject: body.subjectType === 'property' ? { type: 'property', id: sampleVilla.id, label: sampleVilla.name } : null,
      source: 'operator', status: 'active', createdAt: `${day}T10:00:00Z`, expiresAt: text(body.expiresAt) || null, conflictsWith: [], byReader: true,
    });
  }
  const item = state.memory.find((candidate) => candidate.id === id);
  if (!item) return MISSING;
  if (method !== 'delete' && action !== 'reject') return save({ ...item, ...(action ? {} : { text: text(body.text) || item.text }), status: 'active' });
  state.memory = state.memory.filter((candidate) => candidate.id !== id);
  return DONE;
}

function suggestions({ state, day, request: { body }, rest: [id, action] }: Context): Answer {
  if (!id) return ok(state.suggestions);
  const suggestion = state.suggestions.find((candidate) => candidate.id === id);
  if (!suggestion) return MISSING;
  if (action === 'accept') {
    const request = proposal(state, day, firstAnswer(state, `demo-request-${Object.keys(state.requests).length + 1}`, suggestion.title, ''));
    state.requests[request.id] = request;
    return ok(request);
  }
  state.suggestions = replace(state.suggestions, { ...suggestion, status: action === 'snooze' ? 'snoozed' : body.forever ? 'dismissed' : 'proposed' });
  return DONE;
}

function improvements({ state, day, rest: [id, action] }: Context): Answer {
  const improvement = state.improvements.find((candidate) => candidate.id === id);
  if (action !== 'accept') return listOrAnswer(state, 'improvements', id);
  const flow = state.flows.find((candidate) => candidate.id === improvement?.flowId);
  if (!improvement || !flow) return MISSING;
  const version = lastVersion(flow) + 1;
  state.flows = replace(state.flows, withVersion(flow, version, 'Miglioramento accettato', day));
  listOrAnswer(state, 'improvements', id);
  return ok({ version });
}

function webhookTargets({ state, day, request: { method, body }, rest: [id, action] }: Context): Answer {
  const list = state.settings.webhookTargets;
  const save = (webhookTargetList: AgentWebhookTarget[]) => { state.settings = { ...state.settings, webhookTargets: webhookTargetList }; };
  if (!id && method === 'get') return ok(list);
  if (!id) {
    const target: AgentWebhookTarget = { id: `demo-target-${list.length + 1}`, host: text(body.host).replace(/^https:\/\//, '').replace(/\/.*$/, ''), confirmedAt: null, includesGuests: false, guestsConfirmedAt: null };
    save([...list, target]);
    return ok(target);
  }
  if (method === 'delete') {
    save(list.filter((target) => target.id !== id));
    return DONE;
  }
  const target = list.find((candidate) => candidate.id === id);
  if (!target) return MISSING;
  if (action === 'secret') return ok({ secret: 'TEST-segreto-di-prova' });
  const now = `${day}T10:00:00Z`;
  const confirmed = { ...target, confirmedAt: target.confirmedAt ?? now, ...(body.includesGuests ? { includesGuests: true, guestsConfirmedAt: now } : {}) };
  save(replace(list, confirmed));
  return ok(confirmed);
}

const PAGE = `<svg xmlns="http://www.w3.org/2000/svg" width="700" height="900" font-family="sans-serif"><rect width="700" height="900" fill="#fff"/><rect width="700" height="90" fill="#17324d"/>
<text x="40" y="56" font-size="28" fill="#fff">Accesso di prova (TEST)</text><text x="40" y="180" font-size="24">Nome utente</text><rect x="40" y="200" width="620" height="64" fill="none" stroke="#5c6f82" stroke-width="2"/>
<text x="40" y="330" font-size="24">Password</text><rect x="40" y="350" width="620" height="64" fill="none" stroke="#5c6f82" stroke-width="2"/><rect x="40" y="470" width="620" height="72" fill="#0066cc"/>
<text x="290" y="516" font-size="26" fill="#fff">Entra</text><text x="40" y="840" font-size="20" fill="#5c6f82">DOCUMENTO DI TEST: non scrivere dati veri</text></svg>`;

function portals({ state, day, request: { method, body }, rest: [id, action, last] }: Context): Answer {
  const save = (portal: AgentPortal) => {
    state.portals = replace(state.portals, portal);
    return ok(portal);
  };
  const connected = (portal: AgentPortal): AgentPortal => {
    const site = DEMO_SITES.sites.find(({ key }) => key === portal.portalKey);
    return { ...portal, status: 'connected', lastErrorCode: null, lastErrorText: null, report: site ? demoPortal(day, site, { id: portal.id }).report : portal.report };
  };
  if (!id && method === 'get') return ok(state.portals);
  if (!id) {
    const site = DEMO_SITES.sites.find(({ key }) => key === body.portalKey);
    // The first reading finds it still at work, the next one connected: as with a real site.
    return site ? save(demoPortal(day, site, { id: `40000000-0000-4000-8000-0000000000${10 + state.portals.length}`, status: site.access[0] === 'assisted' ? 'draft' : 'testing', report: null })) : MISSING;
  }
  if (id === 'sites') return ok(DEMO_SITES);
  if (id === 'credential-request') {
    return ok({
      office: 'Ufficio di prova (TEST)', to: 'ufficio@example.com', from: 'casa@example.com', houses: 1, subject: 'Credenziali per i gestionali (TEST)',
      body: 'Buongiorno,\nchiedo le credenziali per inviare i dati della mia casa con un gestionale.\nDOCUMENTO DI TEST', sent: body.send === true,
    });
  }
  const portal = state.portals.find((candidate) => candidate.id === id);
  if (!portal) return MISSING;
  switch (action) {
    case undefined:
      if (method === 'delete') {
        state.portals = state.portals.filter((candidate) => candidate.id !== id);
        return DONE;
      }
      if (method === 'patch') {
        const allowed = Array.isArray(body.allowedOperations) ? body.allowedOperations : null;
        return save({ ...portal, ...(body.password ? { status: 'testing' as const, hasCredentials: true } : {}), ...(allowed ? { operations: portal.operations.map((one) => ({ ...one, allowed: allowed.includes(one.key) })) } : {}) });
      }
      return portal.status === 'testing' ? save(connected(portal)) : ok(portal);
    case 'accesses': return ok(state.accesses[id] ?? []);
    case 'receipts': return ok(new Blob(['DOCUMENTO DI TEST'], { type: 'text/plain' }));
    case 'revoke': return save({ ...portal, status: 'revoked', hasCredentials: false });
    case 'spid-consent': return save(method === 'delete' ? { ...portal, accessKind: 'assisted', hasCredentials: false, spidProvider: null } : { ...connected(portal), accessKind: 'spidAutomatic', hasCredentials: true, spidProvider: 'demo-provider' });
    case 'assisted-session': return assistedSession(state, day, portal, method, last, body);
    default: return save(connected(portal));
  }
}

function assistedSession(state: DemoAgents, day: string, portal: AgentPortal, method: string, last: string | undefined, body: Record<string, unknown>): Answer {
  const page = () => ok({ state: state.pages[portal.id] ?? 'open', expiresAt: new Date(Date.now() + 10 * 60_000).toISOString(), host: 'accesso.example.com' });
  if (last === 'frame') return ok(new Blob([PAGE], { type: 'image/svg+xml' }));
  if (last === 'input') {
    // Nobody types a real name here: a press on «Entra» is enough.
    if (body.kind === 'key' || (body.kind === 'pointer' && Number(body.y) > 0.5)) enter(state, day, portal);
    return DONE;
  }
  if (method === 'delete') return DONE;
  if (method === 'post') state.pages[portal.id] = 'open';
  return page();
}

function enter(state: DemoAgents, day: string, portal: AgentPortal): void {
  state.pages[portal.id] = 'signedIn';
  state.portals = replace(state.portals, { ...portal, status: 'connected', lastErrorCode: null, lastErrorText: null, nextNeededAt: `${addDays(day, 35)}T00:00:00Z` });
  const waiting = state.runs.find(({ question }) => portal.id === ASSISTED_ID && question?.input?.kind === 'portalAccess');
  if (waiting) closeRun(state, waiting, 'done', 'Invii del mese fatti', day);
}
