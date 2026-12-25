import type { Routine } from '../types/routine.types';
import type {
  AgentFlowDetail,
  AgentFlowSummary,
  AgentOverview,
  AgentRunDetail,
  AgentRunSummary,
  AgentSettings,
  AgentStepKind,
} from '../types/agents.types';

/** The data of the boards «Agenti AI», in the shapes of the API: shared by the component tests and by the demo suite. */
export const AGENTS_NOW = '2026-12-26T09:30:00Z';
export const ME = { id: 'auth0|demo-e2e', name: 'Demo User' };
export const ANNA = { id: 'auth0|anna-test', name: 'Anna (TEST)' };

export const ARRIVAL_ROUTINE: Routine = {
  id: '00000000-0000-4000-8000-000000000702', orgId: 'demo-org', name: "Istruzioni per l'arrivo", agentObjective: null,
  eventType: 'BeforeCheckin', eventConfig: '{"days":2,"hours":0}', conditionJson: '{}',
  actionsJson: '[{"type":"MessageToGuest","config":{"channel":"email","templateId":"demo-arrival"}}]', active: true, testMode: false,
};
export const CLEANING_ROUTINE: Routine = {
  ...ARRIVAL_ROUTINE, id: '00000000-0000-4000-8000-000000000701', name: 'Pulizia al check-out', eventType: 'AfterCheckout', eventConfig: '{"days":0,"hours":0}',
  actionsJson: '[{"type":"CreateCleaningRequest","config":{}}]',
};
export const REVIEW_ROUTINE: Routine = {
  ...ARRIVAL_ROUTINE, id: '00000000-0000-4000-8000-000000000703', name: 'Richiesta di recensione', eventType: 'AfterCheckout', eventConfig: '{"days":1,"hours":0}',
  actionsJson: '[{"type":"RequestReview","config":{}}]', active: false,
};
export const LATE_ROUTINE: Routine = {
  ...ARRIVAL_ROUTINE, id: '00000000-0000-4000-8000-000000000704', name: 'Avviso di ritardo', eventType: 'CleaningOverdue', eventConfig: '{}',
};
export const ROUTINES = [CLEANING_ROUTINE, ARRIVAL_ROUTINE, REVIEW_ROUTINE, LATE_ROUTINE];

const kinds = (...list: AgentStepKind[]) => list.map((kind) => ({ kind, label: kind }));
const stats = (done30d: number, total30d: number, askedYou30d = 0, running = 0) => ({ done30d, total30d, askedYou30d, running });

const SUMMARY = {
  goal: '', status: 'active', autonomy: 'withinLimits', version: 1, createdBy: ME, owner: ME, canEdit: true, stats: stats(0, 0), routineId: null, builtin: null,
  usesAi: true, updatedAt: '2026-12-23T10:00:00Z',
} as const satisfies Partial<AgentFlowSummary>;

export const CLEANING_FLOW: AgentFlowSummary = {
  ...SUMMARY, id: 'flow-cleaning', name: 'Pulizie tra i soggiorni', goal: "Ogni casa pulita e controllata un'ora prima dell'arrivo", version: 4,
  stepKinds: kinds('routine', 'agent', 'check'), trigger: { kind: 'event', label: "Alla partenza dell'ospite" }, stats: stats(18, 20, 2, 1), routineId: CLEANING_ROUTINE.id,
};
export const ARRIVAL_FLOW: AgentFlowSummary = {
  ...SUMMARY, id: 'flow-arrival', name: ARRIVAL_ROUTINE.name, goal: "Manda le istruzioni prima dell'arrivo", stepKinds: kinds('routine'),
  trigger: { kind: 'event', label: "2 giorni prima dell'arrivo" }, stats: stats(24, 24), routineId: ARRIVAL_ROUTINE.id, usesAi: false,
};
export const LINEN_FLOW: AgentFlowSummary = {
  ...SUMMARY, id: 'flow-linen', name: 'Biancheria della settimana', goal: 'Biancheria ordinata ogni venerdì, giusta per gli arrivi', createdBy: ANNA, owner: ANNA, canEdit: false,
  stepKinds: kinds('script', 'confirm', 'webhook'), trigger: { kind: 'schedule', label: 'Ogni venerdì alle 9' }, stats: stats(3, 3), usesAi: false,
};
export const NIGHT_FLOW: AgentFlowSummary = {
  ...SUMMARY, id: 'flow-night', name: 'Una notte in più', goal: "Una notte in più venduta quando l'ospite la chiede", stepKinds: kinds('routine', 'agent'),
  trigger: { kind: 'event', label: "Quando l'ospite lo chiede" }, stats: stats(4, 5),
};
export const PRICES_FLOW: AgentFlowSummary = {
  ...SUMMARY, id: 'flow-prices', name: 'Prezzi del fine settimana', goal: 'Prezzi giusti per il fine settimana', status: 'testing', autonomy: 'testOnly', stepKinds: kinds('agent'),
  trigger: { kind: 'schedule', label: 'Ogni mercoledì alle 9' }, stats: stats(2, 2),
};
export const REVIEW_FLOW: AgentFlowSummary = {
  ...SUMMARY, id: 'flow-review', name: REVIEW_ROUTINE.name, goal: 'Chiede una recensione dopo la partenza', status: 'paused', stepKinds: kinds('routine'),
  trigger: { kind: 'event', label: 'Il giorno dopo la partenza' }, routineId: REVIEW_ROUTINE.id, usesAi: false, updatedAt: '2026-12-02T10:00:00Z',
};
export const RECEIPTS_FLOW: AgentFlowSummary = {
  ...SUMMARY, id: 'flow-receipts', name: 'Ricevute di Alloggiati Web', goal: 'Ogni mattina cerco le ricevute e le salvo in archivio.', createdBy: null, owner: null,
  stepKinds: kinds('builtin'), trigger: { kind: 'schedule', label: 'Ogni mattina' }, stats: stats(28, 28), builtin: 'alloggiati', usesAi: false,
};

export const FLOWS: AgentFlowSummary[] = [CLEANING_FLOW, ARRIVAL_FLOW, LINEN_FLOW, NIGHT_FLOW, PRICES_FLOW, REVIEW_FLOW, RECEIPTS_FLOW];

const DETAIL = {
  limits: { maxAmount: 60, currency: 'EUR', maxSteps: 12, maxTokens: 60_000 }, asks: [], propertyIds: null, versions: [], scripts: [], webhooks: [], routine: null, notice: null,
} satisfies Partial<AgentFlowDetail>;
const step = (key: string, kind: AgentStepKind, title: string, detail: string | null, more: Partial<AgentFlowDetail['steps'][number]> = {}): AgentFlowDetail['steps'][number] => ({
  key, kind, title, detail, agentName: null, tools: [], status: 'idle', ...more,
});
const definition = (text: string, triggers: AgentFlowDetail['definition']['triggers'] = []): AgentFlowDetail['definition'] => ({ schema: 2, goal: { text }, triggers, steps: [] });

const DETAILS: Record<string, Partial<AgentFlowDetail>> = {
  [CLEANING_FLOW.id]: {
    steps: [
      step('request', 'routine', 'Pulizia al check-out', 'Crea la richiesta di pulizia'),
      step('assign', 'agent', 'Pulizie', 'Trova chi pulisce e quando', { agentName: 'Pulizie', tools: ['cleaning.find_window', 'supplier.request', 'supplier.remind'], status: 'waiting' }),
      step('quality', 'check', 'Qualità', 'Controlla foto e problemi', { agentName: 'Qualità', tools: ['cleaning.read_proof'] }),
      step('late', 'routine', 'Avviso di ritardo', "Scrive all'ospite se serve"),
    ],
    definition: {
      ...definition("Ogni casa pulita e controllata un'ora prima dell'arrivo", [{ kind: 'event', event: 'checkoutOccurred' }]),
      steps: [
        { key: 'request', kind: 'routine', routine: CLEANING_ROUTINE.id }, { key: 'assign', kind: 'agent', after: ['request'] },
        { key: 'quality', kind: 'check', after: ['assign'] }, { key: 'late', kind: 'routine', routine: LATE_ROUTINE.id, after: ['quality'] },
      ],
    },
    asks: ['amount.over_limit', "Nessuno disponibile a 3 ore dall'arrivo", 'proof.insufficient'],
    routine: CLEANING_ROUTINE,
    versions: [
      { number: 4, active: true, reason: 'Aggiornato dal Builder', author: 'Builder', createdAt: '2026-12-23T10:00:00Z', canRestore: false },
      { number: 3, active: false, reason: 'La domenica contatta prima Marco', author: ME.name, createdAt: '2026-12-20T10:00:00Z', canRestore: true },
      { number: 2, active: false, reason: 'Limite a 60 €', author: ME.name, createdAt: '2026-12-04T10:00:00Z', canRestore: true },
      { number: 1, active: false, reason: 'Solo la routine «Pulizia al check-out»', author: ME.name, createdAt: '2026-11-20T10:00:00Z', canRestore: true },
    ],
  },
  [ARRIVAL_FLOW.id]: { steps: [step('routine', 'routine', ARRIVAL_ROUTINE.name, null)], routine: ARRIVAL_ROUTINE },
  [REVIEW_FLOW.id]: { steps: [step('routine', 'routine', REVIEW_ROUTINE.name, null)], routine: REVIEW_ROUTINE },
  [LINEN_FLOW.id]: {
    definition: definition(LINEN_FLOW.goal, [{ kind: 'schedule', days: [5], time: '09:00' }]),
    steps: [
      step('count', 'script', 'Conta arrivi e letti', 'Prepara la lista della biancheria'),
      step('yes', 'confirm', 'Il tuo sì', 'Controlli le quantità'),
      step('send', 'webhook', 'Avvisa la lavanderia', 'Manda la lista'),
    ],
    scripts: [{
      stepKey: 'count', explanation: 'Legge: Gli arrivi dei prossimi 7 giorni\nConta: I letti da preparare in ogni casa\nRestituisce: La lista per la lavanderia',
      reads: ['Prenotazioni', 'case'], changes: [],
    }],
    webhooks: [{ stepKey: 'send', host: 'lavanderia.example.com', confirmed: true, includesGuests: false }],
    versions: [{ number: 1, active: true, reason: null, author: 'Builder', createdAt: '2026-12-04T10:00:00Z', canRestore: false }],
  },
  [NIGHT_FLOW.id]: { definition: definition(NIGHT_FLOW.goal, [{ kind: 'event', event: 'stayChangeRequested' }]), steps: [step('routine', 'routine', 'Richiesta di notte in più', null), step('offer', 'agent', 'Offerte', 'Prepara il prezzo', { tools: ['booking.extend'] })] },
  [PRICES_FLOW.id]: { definition: definition(PRICES_FLOW.goal, [{ kind: 'schedule', days: [3], time: '09:00' }]), steps: [step('prices', 'agent', 'Prezzi', 'Propone i prezzi', { tools: ['price.propose'] })] },
  [RECEIPTS_FLOW.id]: { steps: [step('receipts', 'builtin', RECEIPTS_FLOW.name, null)] },
};

export function flowDetail(flow: AgentFlowSummary, changes: Partial<AgentFlowDetail> = {}): AgentFlowDetail {
  return { ...flow, ...DETAIL, steps: [], definition: definition(flow.goal), ...DETAILS[flow.id], ...changes };
}

export const PRICE_RUN: AgentRunSummary & { question: NonNullable<AgentRunSummary['question']> } = {
  id: 'run-price', flowId: CLEANING_FLOW.id, flowName: CLEANING_FLOW.name, subject: { type: 'booking', id: 'booking-1', label: 'Casa Trastevere (TEST) · 27 dicembre' },
  status: 'waitingPerson', startedAt: '2026-12-26T08:00:00Z', endedAt: null, deadline: '2026-12-27T14:00:00Z', tokens: 8200, assignee: null,
  question: {
    id: 'wait-price', code: 'amount.over_limit', title: 'Marco chiede 70 € per domenica. Il tuo limite è 60 €', detail: 'Senza risposta contatto la persona successiva.',
    deadline: '2026-12-26T17:00:00Z', options: [{ key: 'approve', label: 'Accetta 70 €', primary: true }, { key: 'reject', label: 'Rifiuta' }], input: { kind: 'amount', value: 70, currency: 'EUR' },
  },
};
export const NOBODY_RUN: AgentRunSummary & { question: NonNullable<AgentRunSummary['question']> } = {
  id: 'run-nobody', flowId: CLEANING_FLOW.id, flowName: CLEANING_FLOW.name, subject: { type: 'booking', id: 'booking-2', label: 'Casa Navigli (TEST)' },
  status: 'waitingPerson', startedAt: '2026-12-26T07:00:00Z', endedAt: null, deadline: '2026-12-27T13:00:00Z', tokens: 9100, assignee: null,
  question: {
    id: 'wait-nobody', code: 'supplier.none_available', title: 'Nessuno ha accettato la pulizia di domenica.', detail: "L'ospite arriva alle 16:00.", deadline: '2026-12-26T19:00:00Z',
    options: [{ key: 'choose', label: 'Scegli una persona', primary: true }, { key: 'retry', label: 'Riprova domani mattina' }], input: null,
  },
};
const CLOSED = { subject: { type: 'booking', id: 'booking-3', label: 'Casa Brera (TEST) · 22 dicembre' }, deadline: null, question: null, assignee: null, tokens: 0 };
export const RUNS: AgentRunSummary[] = [
  PRICE_RUN,
  NOBODY_RUN,
  { ...CLOSED, id: 'run-arrival-1', flowId: ARRIVAL_FLOW.id, flowName: ARRIVAL_FLOW.name, subject: { type: 'booking', id: 'booking-1', label: 'Casa Trastevere (TEST)' }, status: 'done', startedAt: '2026-12-26T08:00:00Z', endedAt: '2026-12-26T08:00:05Z' },
  { ...CLOSED, id: 'run-arrival-2', flowId: ARRIVAL_FLOW.id, flowName: ARRIVAL_FLOW.name, subject: { type: 'booking', id: 'booking-2', label: 'Casa Navigli (TEST)' }, status: 'done', startedAt: '2026-12-25T08:00:00Z', endedAt: '2026-12-25T08:00:05Z' },
  { ...CLOSED, id: 'run-arrival-3', flowId: ARRIVAL_FLOW.id, flowName: ARRIVAL_FLOW.name, subject: { type: 'booking', id: 'booking-3', label: 'Casa Brera (TEST)' }, status: 'cancelled', startedAt: '2026-12-22T08:00:00Z', endedAt: '2026-12-22T08:00:05Z' },
  { ...CLOSED, id: 'run-taken', flowId: NIGHT_FLOW.id, flowName: NIGHT_FLOW.name, status: 'handedOver', startedAt: '2026-12-24T08:00:00Z', endedAt: null, assignee: { name: ME.name, isMe: true } },
];

const story = (number: number, at: string, kind: AgentStepKind, actor: string | null, title: string, more: Partial<AgentRunDetail['steps'][number]> = {}): AgentRunDetail['steps'][number] => ({
  number, kind, actor, title, detail: null, outcome: 'ok', at: `2026-12-26T${at}:00Z`, proof: [], ...more,
});
const CHECKS: AgentRunDetail['checks'] = [
  { code: 'accepted', label: 'Qualcuno ha accettato', ok: null }, { code: 'done', label: 'Pulizia finita', ok: null },
  { code: 'proof', label: 'Foto controllate', ok: null }, { code: 'ready', label: 'Pronta entro le 15:00', ok: null },
];

const RUN_DETAILS: Record<string, Partial<AgentRunDetail>> = {
  [PRICE_RUN.id]: {
    checks: CHECKS, version: 4,
    steps: [
      story(1, '08:00', 'routine', 'Pulizia al check-out', 'Pulizia da fare domenica tra le 11:00 e le 15:00'),
      story(2, '08:01', 'agent', 'Pulizie', 'Richiesta mandata ad Anna'),
      story(3, '09:12', 'agent', null, 'Anna ha rifiutato', { outcome: 'rejected' }),
      story(4, '09:13', 'agent', 'Pulizie', 'Richiesta mandata a Marco', { detail: 'Perché Marco: è il secondo nella tua lista e di solito accetta la domenica.' }),
      story(5, '09:20', 'confirm', null, 'Marco chiede 70 €. Aspetto la tua risposta', { outcome: 'needsConfirmation' }),
    ],
  },
  [NOBODY_RUN.id]: {
    checks: CHECKS, version: 4,
    steps: [
      story(1, '07:01', 'agent', 'Anna', 'Ha rifiutato', { outcome: 'rejected' }),
      story(2, '07:30', 'agent', null, 'Sollecito a Marco', { outcome: 'retried' }),
      story(3, '08:00', 'agent', null, 'Secondo sollecito a Marco', { outcome: 'retried' }),
      story(4, '08:30', 'agent', 'Marco', 'Non ha risposto', { outcome: 'failed' }),
    ],
  },
};

export function runDetail(run: AgentRunSummary, changes: Partial<AgentRunDetail> = {}): AgentRunDetail {
  const status = changes.status ?? run.status;
  const open = status === 'running' || status === 'waiting' || status === 'waitingPerson';
  return {
    ...run, goal: FLOWS.find((flow) => flow.id === run.flowId)?.goal ?? '', checks: [], steps: [], version: 1, canCancel: open, canResume: status === 'handedOver', ...RUN_DETAILS[run.id], ...changes,
  };
}

export const OVERVIEW: AgentOverview = { questions: [PRICE_RUN, NOBODY_RUN], counts: { flows: FLOWS.length, runsToday: 4, memoryToConfirm: 2, suggestions: 1 } };

export const SETTINGS: AgentSettings = {
  defaultAutonomy: 'withinLimits', defaultMaxAmount: 60, memoryEnabled: true, improvementsEnabled: true, suggestionsEnabled: true,
  credit: { used: 640_000, included: 2_000_000, agents: 510_000, updates: 130_000 },
  webhookTargets: [{ id: 'target-1', host: 'lavanderia.example.com', confirmedAt: '2026-12-04T10:00:00Z', includesGuests: false, guestsConfirmedAt: null }],
};
export const NO_CREDIT: AgentSettings['credit'] = { used: 2_000_000, included: 2_000_000, agents: 1_800_000, updates: 200_000 };
