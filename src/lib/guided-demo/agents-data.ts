import { addDays, formatStayDate } from '@/lib/stay-dates';
import type {
  AgentFlowDetail, AgentImprovement, AgentMemoryItem, AgentNotice, AgentPortal, AgentPortalAccess, AgentPortalSite, AgentPortalSites, AgentQuestion, AgentRequestState, AgentRunDetail, AgentRunStep,
  AgentSettings, AgentStepKind, AgentSuggestion, AgentTriggerKind,
} from '@/types/agents.types';
import type { Routine } from '@/types';
import { isOpenRun } from '@/features/agents/agents-model';
import { PAYMENT_REQUEST_ID } from './agents-templates';
import { SAMPLE_BOOKING_ID, sampleVilla } from './scenario';

/** Everything here is invented: people and sites carry «(TEST)», the addresses are of `example.com`. */
export interface DemoAgents {
  flows: AgentFlowDetail[];
  runs: AgentRunDetail[];
  routines: Routine[];
  settings: AgentSettings;
  assistantAllowed: boolean;
  memory: AgentMemoryItem[];
  suggestions: AgentSuggestion[];
  notices: AgentNotice[];
  improvements: AgentImprovement[];
  portals: AgentPortal[];
  accesses: Record<string, AgentPortalAccess[]>;
  /** The flows another program may start: the ones with a key. */
  webhookKeys: string[];
  requests: Record<string, AgentRequestState>;
  pages: Record<string, 'open' | 'signedIn'>;
}

export const DEMO_ROUTINE_ID = 'demo-cleaning';
export const DEMO_ROUTINE_NAME = 'Pulizie alla partenza';
export const CLEANING_ID = 'demo-flow-cleaning';
export const DELIVERY_ID = 'demo-flow-delivery';
export const ASSISTED_ID = '40000000-0000-4000-8000-000000000002';
const YOU = { id: 'demo', name: 'Demo User' };
const ANNA = { id: 'demo-anna', name: 'Anna (TEST)' };
export const HOME = { type: 'property', id: sampleVilla.id, label: sampleVilla.name };
export const STAY = { type: 'booking', id: SAMPLE_BOOKING_ID, label: `${sampleVilla.name} · Piet Jansen` };
const ISTAT_NAME = 'Invii ISTAT del mese';
const ISTAT_GOAL = "L'ISTAT dell'ultimo mese chiuso ha la sua prova per ogni casa, oppure una persona lo segue con i numeri pronti.";
const LIMITS = { maxAmount: 60, currency: 'EUR', maxSteps: 12, maxTokens: 60_000 };

const step = (key: string, kind: AgentStepKind, title: string, detail: string | null = null, more: Partial<AgentFlowDetail['steps'][number]> = {}) =>
  ({ key, kind, title, detail, agentName: null, tools: [], status: 'idle' as const, ...more });

type DemoTriggers = AgentFlowDetail['definition']['triggers'];

/** The start the page of the flow says in words, as the server keeps it: from here the app knows on what the flow can be started by hand. */
const TRIGGERS: Partial<Record<AgentTriggerKind, DemoTriggers>> = {
  event: [{ kind: 'event', event: 'checkoutOccurred' }],
  schedule: [{ kind: 'schedule', days: [5], time: '09:00' }],
  webhook: [{ kind: 'webhook', fields: ['consegna', 'pezzi'] }],
};

export function demoFlow(day: string, { id, name, goal, steps, ...more }: Pick<AgentFlowDetail, 'id' | 'name' | 'goal' | 'steps'> & Partial<AgentFlowDetail>): AgentFlowDetail {
  return {
    id, name, goal, steps, status: 'active', autonomy: 'withinLimits', version: 1, createdBy: YOU, owner: YOU, canEdit: true, trigger: null, stats: { done30d: 0, total30d: 0, askedYou30d: 0, running: 0 },
    routineId: null, builtin: null, usesAi: true, updatedAt: `${addDays(day, -3)}T10:00:00Z`, stepKinds: steps.map(({ kind, title }) => ({ kind, label: title })),
    definition: {
      schema: 2, goal: { text: goal }, triggers: (more.trigger && TRIGGERS[more.trigger.kind]) ?? [],
      steps: steps.map(({ key, kind }, index) => ({ key, kind, ...(kind === 'routine' && more.routineId ? { routine: more.routineId } : {}), ...(index > 0 ? { after: [steps[index - 1].key] } : {}) })),
    },
    limits: LIMITS, asks: [], propertyIds: null, versions: [{ number: 1, active: true, reason: null, author: YOU.name, createdAt: `${addDays(day, -30)}T10:00:00Z`, canRestore: false }],
    scripts: [], webhooks: [], routine: null, notice: null, ...more,
  };
}

export function demoRoutines(): Routine[] {
  return [{
    id: DEMO_ROUTINE_ID, orgId: 'demo', name: DEMO_ROUTINE_NAME, active: true, testMode: false, eventType: 'CheckinOccurred', eventConfig: '{}', actionsJson: '[{"type":"CreateCleaningRequest"}]',
    conditionJson: JSON.stringify({ version: '1', groups: [{ operator: 'AND', rules: [{ fieldId: 'propertyId', operator: 'in', value: [sampleVilla.id] }] }] }),
  }];
}

function flows(day: string): AgentFlowDetail[] {
  const at = (days: number) => `${addDays(day, days)}T10:00:00Z`;
  return [
    demoFlow(day, {
      id: CLEANING_ID, name: 'Pulizie tra i soggiorni', goal: "Ogni casa pulita e controllata un'ora prima dell'arrivo", version: 2, routineId: DEMO_ROUTINE_ID, trigger: { kind: 'event', label: "Alla partenza dell'ospite" },
      stats: { done30d: 18, total30d: 20, askedYou30d: 2, running: 1, tokensPerCase: 7000, tokensThisMonth: 84000 }, asks: ['amount.over_limit', "Nessuno disponibile a 3 ore dall'arrivo", 'proof.insufficient'],
      steps: [
        step('request', 'routine', 'Pulizie alla partenza', 'Crea la richiesta di pulizia'),
        step('assign', 'agent', 'Pulizie', 'Trova chi pulisce e quando', { agentName: 'Pulizie', tools: ['cleaning.find_window', 'supplier.request', 'supplier.remind'], status: 'waiting' }),
        step('quality', 'check', 'Qualità', 'Controlla foto e problemi', { agentName: 'Qualità', tools: ['cleaning.read_proof'] }),
      ],
      versions: [
        { number: 2, active: true, reason: 'Limite a 60 €', author: YOU.name, createdAt: at(-20), canRestore: false },
        { number: 1, active: false, reason: 'Solo la routine «Pulizie alla partenza»', author: YOU.name, createdAt: at(-40), canRestore: true },
      ],
    }),
    demoFlow(day, {
      id: 'demo-flow-linen', name: 'Biancheria della settimana', goal: 'Biancheria ordinata ogni venerdì, giusta per gli arrivi', createdBy: ANNA, owner: ANNA, usesAi: false, version: 2,
      trigger: { kind: 'schedule', label: 'Ogni venerdì alle 9' }, stats: { done30d: 4, total30d: 4, askedYou30d: 0, running: 0 },
      steps: [
        step('count', 'script', 'Conta arrivi e letti', 'Prepara la lista della biancheria'), step('yes', 'confirm', 'Il tuo sì', 'Controlli le quantità'),
        step('send', 'webhook', 'Avvisa la lavanderia', 'Manda la lista'),
      ],
      scripts: [{
        stepKey: 'count', explanation: 'Legge: Gli arrivi dei prossimi 7 giorni\nConta: I letti da preparare in ogni casa\nRestituisce: La lista per la lavanderia', reads: ['Prenotazioni', 'case'], changes: [],
      }],
      webhooks: [{ stepKey: 'send', host: 'lavanderia.example.com', confirmed: true, includesGuests: false }],
      versions: [
        { number: 2, active: true, reason: 'Aggiornato da CasaZen', author: null, createdAt: at(0), canRestore: false }, { number: 1, active: false, reason: null, author: ANNA.name, createdAt: at(-30), canRestore: true },
      ],
    }),
    demoFlow(day, {
      id: DELIVERY_ID, name: 'Biancheria consegnata', goal: 'Ogni consegna controllata prima degli arrivi', usesAi: false, trigger: { kind: 'webhook', label: 'Quando lo chiede un altro servizio' },
      stats: { done30d: 4, total30d: 4, askedYou30d: 1, running: 0 },
      steps: [step('read', 'script', 'Controlla la consegna', 'Confronta i pezzi arrivati con gli arrivi'), step('yes', 'confirm', 'Il tuo sì', 'Se manca qualcosa')],
      scripts: [{ stepKey: 'read', explanation: 'Legge: I pezzi consegnati\nConfronta: I letti da preparare\nRestituisce: Che cosa manca', reads: ['Prenotazioni', 'case'], changes: [] }],
    }),
    demoFlow(day, {
      id: 'demo-flow-prices', name: 'Prezzi del fine settimana', goal: 'Prezzi giusti per il fine settimana', autonomy: 'ask', trigger: { kind: 'schedule', label: 'Ogni mercoledì alle 9' },
      stats: { done30d: 3, total30d: 4, askedYou30d: 4, running: 1, tokensPerCase: 5400, tokensThisMonth: 21600 }, steps: [step('prices', 'agent', 'Prezzi', 'Propone i prezzi', { agentName: 'Prezzi', tools: ['pricing.propose', 'pricing.apply'], status: 'waiting' })],
    }),
    demoFlow(day, {
      id: 'demo-flow-istat', name: ISTAT_NAME, goal: ISTAT_GOAL, usesAi: false, trigger: { kind: 'schedule', label: 'Il 5 di ogni mese' }, stats: { done30d: 1, total30d: 1, askedYou30d: 1, running: 1 },
      asks: ['Prima di ogni invio alla Regione'], steps: [step('routes', 'script', 'Scegli la strada per ogni casa'), step('send', 'builtin', 'Invia, controlla la ricevuta o passa a te', null, { status: 'waiting' })],
      scripts: [{ stepKey: 'routes', explanation: "Conta le case che possono inviare da sole l'ISTAT dell'ultimo mese chiuso e quelle che hanno bisogno di te.", reads: ['Prenotazioni', 'case'], changes: [] }],
    }),
    demoFlow(day, {
      id: 'demo-flow-night', name: 'Una notte in più', goal: "Una notte in più venduta quando l'ospite la chiede", status: 'testing', autonomy: 'testOnly', trigger: { kind: 'event', label: "Quando l'ospite lo chiede" },
      stats: { done30d: 2, total30d: 2, askedYou30d: 0, running: 0 }, steps: [step('offer', 'agent', 'Offerte', 'Prepara il prezzo', { agentName: 'Offerte', tools: ['booking.extend'] })],
    }),
    demoFlow(day, {
      id: 'demo-flow-reviews', name: 'Risposte alle recensioni', goal: 'Prepara la risposta a ogni recensione', status: 'paused', trigger: { kind: 'event', label: 'Quando arriva una recensione' },
      steps: [step('answer', 'agent', 'Ospiti', 'Prepara la risposta', { agentName: 'Ospiti' }), step('yes', 'confirm', 'Il tuo sì')],
    }),
  ];
}

/** What can still be done with a job, as the server says it to who may change its flow. */
export function demoRunActions(status: AgentRunDetail['status']): Pick<AgentRunDetail, 'canCancel' | 'canResume'> {
  return { canCancel: isOpenRun(status), canResume: status === 'handedOver' || status === 'failed' };
}

const numeric = (date: string) => formatStayDate(date, 'it', { day: '2-digit', month: '2-digit', year: 'numeric' });
const closedMonth = (day: string) => formatStayDate(addDays(`${day.slice(0, 7)}-01`, -1), 'it', { month: 'long', year: 'numeric' });
const YES_NO = (yes: string, no: string): AgentQuestion['options'] => [{ key: 'approve', label: yes, primary: true }, { key: 'reject', label: no }];

function runs(day: string): AgentRunDetail[] {
  const today = (time: string) => `${day}T${time}:00Z`;
  const story = (number: number, at: string, kind: AgentStepKind, actor: string | null, title: string, more: Partial<AgentRunStep> = {}): AgentRunStep =>
    ({ number, kind, actor, title, detail: null, outcome: 'ok', at: today(at), proof: [], ...more });
  const run = (id: string, flowId: string, flowName: string, goal: string, more: Partial<AgentRunDetail>): AgentRunDetail =>
    ({
      id, flowId, flowName, goal, subject: STAY, status: 'waitingPerson', startedAt: today('06:00'), endedAt: null, deadline: `${addDays(day, 2)}T14:00:00Z`, tokens: 8200, question: null, assignee: null, checks: [], steps: [], version: 1,
      ...more, ...demoRunActions(more.status ?? 'waitingPerson'),
    });
  return [
    run('demo-run-price', CLEANING_ID, 'Pulizie tra i soggiorni', "Ogni casa pulita e controllata un'ora prima dell'arrivo", {
      version: 2,
      question: {
        id: 'demo-wait-price', code: 'amount.over_limit', title: 'Marco (TEST) chiede 70 €. Il tuo limite è 60 €', detail: 'Senza risposta contatto la persona successiva.', deadline: `${addDays(day, 1)}T17:00:00Z`,
        options: YES_NO('Accetta 70 €', 'Rifiuta'), input: { kind: 'amount', value: 70, currency: 'EUR' },
      },
      checks: [{ code: 'accepted', label: 'Qualcuno ha accettato', ok: null }, { code: 'done', label: 'Pulizia finita', ok: null }, { code: 'proof', label: 'Foto controllate', ok: null }],
      steps: [
        story(1, '06:00', 'routine', 'Pulizie alla partenza', 'Pulizia da fare tra le 11:00 e le 15:00', { proof: [{ kind: 'booking', url: `/app/short-rent/bookings/${SAMPLE_BOOKING_ID}` }] }),
        story(2, '06:01', 'agent', 'Pulizie', 'Richiesta mandata ad Anna (TEST)'), story(3, '06:40', 'agent', null, 'Anna (TEST) ha rifiutato', { outcome: 'rejected' }),
        story(4, '06:41', 'agent', 'Pulizie', 'Richiesta mandata a Marco (TEST)', { detail: 'Perché Marco: è il secondo nella tua lista.' }),
        story(5, '07:05', 'confirm', null, 'Marco (TEST) chiede 70 €. Aspetto la tua risposta', { outcome: 'needsConfirmation' }),
      ],
    }),
    run('demo-run-prices', 'demo-flow-prices', 'Prezzi del fine settimana', 'Prezzi giusti per il fine settimana', {
      subject: HOME,
      question: {
        id: 'demo-wait-prices', code: 'pricing.apply', title: `Cambio il prezzo di 3 notti, dal ${numeric(addDays(day, 10))} al ${numeric(addDays(day, 17))}, da 180 € a 210 € – 230 €?`, deadline: `${addDays(day, 2)}T08:00:00Z`,
        detail: `Case: ${sampleVilla.name}. Arriva da solo su: Il tuo sito. Da aggiornare a mano: Calendario collegato (TEST).`, options: YES_NO('Accetta', 'Rifiuta'),
        input: { kind: 'priceProposal', value: { houses: [{
          propertyId: sampleVilla.id, name: sampleVilla.name, currency: 'EUR',
          channels: [{ name: 'Il tuo sito', receivesPrice: true, way: 'direct' }, { name: 'Calendario collegato (TEST)', receivesPrice: false, way: 'calendarOnly' }],
          changes: [
            { from: addDays(day, 10), to: addDays(day, 11), nights: 2, before: 180, after: 210, why: 'highSeason' },
            { from: addDays(day, 17), to: addDays(day, 17), nights: 1, before: 180, after: 230, why: 'holiday' },
          ],
        }] } },
      },
      steps: [
        story(1, '08:00', 'agent', 'Prezzi', '3 notti cambierebbero da 180 € a 210 € – 230 €', { proof: [{ kind: 'calendar', url: `/app/short-rent/properties/${sampleVilla.id}/pricing` }] }),
        story(2, '08:01', 'confirm', null, 'Ho preparato i prezzi. Aspetto il tuo sì', { outcome: 'needsConfirmation' }),
      ],
    }),
    run('demo-run-istat', 'demo-flow-istat', ISTAT_NAME, ISTAT_GOAL, {
      subject: null, tokens: 0,
      question: {
        id: 'demo-wait-istat', code: 'istat.send_direct', title: `Invio alla Regione l'ISTAT di ${closedMonth(day)}?`, detail: `Case: ${sampleVilla.name}. Arrivi 6, partenze 6, presenze 21.`, deadline: `${addDays(day, 2)}T08:00:00Z`,
        options: YES_NO('Accetta', 'Rifiuta'), input: null,
      },
      steps: [
        story(1, '07:00', 'script', null, "L'ISTAT può partire con il collegamento diretto", { detail: `${sampleVilla.name} è in provincia di Como, dove il collegamento con la Regione è attivo. Nelle altre zone i dati li manda una persona.` }),
        story(2, '07:01', 'confirm', null, 'Il mese è pronto. Aspetto il tuo sì', { outcome: 'needsConfirmation' }),
      ],
    }),
    run('demo-run-payment', CLEANING_ID, 'Pulizie tra i soggiorni', "Ogni casa pulita e controllata un'ora prima dell'arrivo", {
      subject: HOME, status: 'done', version: 2, startedAt: `${addDays(day, -1)}T06:00:00Z`, endedAt: `${addDays(day, -1)}T11:45:00Z`,
      checks: [{ code: 'accepted', label: 'Qualcuno ha accettato', ok: true }, { code: 'done', label: 'Pulizia finita', ok: true }, { code: 'proof', label: 'Foto controllate', ok: true }],
      steps: ([
        ['06:01', 'agent', 'Pulizie', 'Richiesta mandata a Marco (TEST)', null], ['11:41', 'check', 'Qualità', 'Controllo superato', '5 foto su 5, lista completa, finita in orario.'],
        ['11:45', 'agent', 'Pulizie', 'Ha preparato il pagamento', '70,00 € a Marco (TEST). Paghi tu, quando vuoi.'],
      ] as const).map(([time, kind, actor, title, detail], index) => ({
        number: index + 1, kind, actor, title, detail, outcome: 'ok', at: `${addDays(day, -1)}T${time}:00Z`, proof: index === 2 ? [{ kind: 'payment', url: `/app/short-rent/interventions/${PAYMENT_REQUEST_ID}` }] : [],
      })),
    }),
    run('demo-run-done', 'demo-flow-linen', 'Biancheria della settimana', 'Biancheria ordinata ogni venerdì, giusta per gli arrivi', {
      subject: HOME, status: 'done', endedAt: today('07:20'), tokens: 0,
      steps: [
        story(1, '07:00', 'script', null, 'Contati 2 arrivi e 5 letti', { proof: [{ kind: 'list', url: `/app/short-rent/bookings?chip=all&f_property=${sampleVilla.id}` }] }),
        story(2, '07:10', 'confirm', YOU.name, 'Quantità confermate'), story(3, '07:20', 'webhook', null, 'Lista mandata alla lavanderia'),
      ],
    }),
  ];
}

const memory = (id: string, day: string, scope: string, text: string, more: Partial<AgentMemoryItem> = {}): AgentMemoryItem => ({
  id, scope, text, subject: null, source: 'operator', status: 'active', createdAt: `${addDays(day, -12)}T09:00:00Z`, expiresAt: null, conflictsWith: [], byReader: true, ...more,
});

const READ = { key: 'month', name: 'Dati del mese', kind: 'read' as const, period: 'month' as const, dueDay: null, inputs: [], allowed: true };
const SEND = { key: 'send', name: 'Invio del mese', kind: 'submit' as const, period: 'month' as const, dueDay: 10, inputs: [], allowed: true };
const SITE = { office: 'Ufficio di prova (TEST)', country: 'IT', regions: [], verified: true, usable: true, canAskOffice: false } as const satisfies Partial<AgentPortalSite>;
export const DEMO_SITES: AgentPortalSites = {
  sites: [
    { ...SITE, regions: [], key: 'demo-receipts', name: 'Sito delle ricevute (TEST)', access: ['password'], operations: [READ], canAskOffice: true },
    { ...SITE, regions: [], key: 'demo-presences', name: 'Presenze turistiche (TEST)', access: ['assisted', 'spidAutomatic'], operations: [READ, SEND] },
    { ...SITE, regions: [], key: 'demo-bills', name: 'Sito delle bollette (TEST)', access: ['password'], operations: [{ ...READ, key: 'bills', name: 'Bollette del mese' }] },
  ],
  spidProviders: [{ key: 'demo-provider', name: 'Gestore SPID (TEST)', automatic: true }],
  consents: {
    codes: { version: 'demo-1', text: 'Autorizzo CasaZen a usare la password e i codici di questo sito solo per i lavori che ho scelto. DOCUMENTO DI TEST' },
    spid: { version: 'demo-1', text: 'Lo SPID è mio e autorizzo CasaZen a usarlo per questo sito. DOCUMENTO DI TEST' },
  },
  ready: true,
  spidReady: true,
};

export function demoPortal(day: string, site: AgentPortalSite, more: Partial<AgentPortal> & Pick<AgentPortal, 'id'>): AgentPortal {
  return {
    portalKey: site.key, portalName: site.name, label: site.name, propertyIds: [sampleVilla.id], accessKind: site.access[0], status: 'connected', sessionExpiresAt: null, consentTextVersion: null, consentAt: null,
    lastCheckAt: `${day}T07:00:00Z`, lastErrorCode: null, lastErrorText: null, nextNeededAt: null, hasCredentials: true, hasOtpSecret: false, holder: YOU, delegate: null, spidProvider: null, codeEmail: null, codePhone: null,
    codeExpiresAt: null, assistedExpiresAt: null, operations: site.operations,
    report: {
      at: `${day}T07:00:00Z`, found: [{ id: sampleVilla.id, name: sampleVilla.name }], missing: [], unknown: 0,
      checks: [{ operation: site.operations[0].key, name: site.operations[0].name, period: addDays(`${day.slice(0, 7)}-01`, -1).slice(0, 7), ok: true, reason: null }],
    },
    ...more,
  };
}

export function demoAgents(day: string): DemoAgents {
  const suggestion: AgentSuggestion = {
    id: 'demo-suggestion-late', signature: 'message.late-arrival', title: 'Scrivi spesso a chi arriva tardi', detail: 'Lo hai fatto 5 volte in 30 giorni, sempre con lo stesso messaggio.', count: 5, windowDays: 30,
    kind: 'toaster', when: "L'ospite arriva dopo le 20", what: 'Mando le istruzioni per entrare da solo', status: 'proposed',
  };
  const refused = { right: false, text: 'Contatta prima Anna (TEST), che rifiuta' };
  const found = { right: true, text: 'Contatta prima Marco (TEST), che accetta: 55 €' };
  const receipts = '40000000-0000-4000-8000-000000000001';
  return {
    flows: flows(day),
    runs: runs(day),
    routines: demoRoutines(),
    settings: {
      defaultAutonomy: 'withinLimits', defaultMaxAmount: 60, memoryEnabled: true, improvementsEnabled: true, suggestionsEnabled: true,
      credit: { used: 640_000, included: 2_000_000, agents: 510_000, updates: 130_000 }, webhookTargets: [{ id: 'demo-target', host: 'lavanderia.example.com', confirmedAt: `${addDays(day, -20)}T10:00:00Z`, includesGuests: false, guestsConfirmedAt: null }],
    },
    memory: [
      memory('demo-memory-marco', day, 'Supplier', 'Marco non lavora il lunedì', { subject: { type: 'supplier', id: 'demo-marco', label: 'Marco (TEST)' }, source: 'observed', status: 'proposed', byReader: false }),
      memory('demo-memory-boiler', day, 'Property', 'La caldaia si riavvia dal pulsante in cucina', { subject: HOME }),
      memory('demo-memory-sofa', day, 'Property', 'Il divano letto va aperto se gli ospiti sono più di due', { subject: HOME }),
      memory('demo-memory-cot', day, 'GuestRequests', 'La culla: 6 volte in due mesi', { source: 'system', byReader: false }),
      memory('demo-memory-solved', day, 'Solutions', '«Pulizie tra i soggiorni»: ho corretto un errore così: «Chiedere la foto del bagno prima di chiudere il lavoro»', {
        subject: { type: 'flow', id: CLEANING_ID, label: 'Pulizie tra i soggiorni' }, source: 'Con la versione 2 le cose non sono peggiorate', byReader: false,
      }),
    ],
    suggestions: [suggestion, { ...suggestion, id: 'demo-suggestion-reviews', title: 'Rispondi tu alle recensioni', status: 'dismissed' }],
    notices: [{
      id: 'demo-notice', flowId: 'demo-flow-linen', flowName: 'Biancheria della settimana', text: 'Ho aggiunto quello che è appena arrivato in CasaZen.', status: 'applied', fromVersion: 1, toVersion: 2,
      items: [{ title: 'La lista ha anche gli asciugamani', detail: 'Prima contava solo i letti' }], createdAt: `${day}T05:00:00Z`, previousOwner: null,
    }],
    improvements: [{
      id: 'demo-improvement', flowId: CLEANING_ID, flowName: 'Pulizie tra i soggiorni', title: 'Pulizie: posso fare meglio', text: 'Anna (TEST) ha rifiutato 5 domeniche su 6. Posso contattare prima Marco (TEST).',
      before: { version: 2, right: 14, total: 20 }, after: { version: 3, right: 18, total: 20 },
      changes: [{ title: 'Pulizie', before: 'Contatta prima Anna (TEST), poi Marco (TEST)', after: 'La domenica contatta prima Marco (TEST)' }],
      cases: [-5, -12, -19].map((days) => ({ label: `${sampleVilla.name} · ${formatStayDate(addDays(day, days), 'it', { day: 'numeric', month: 'long' })}`, before: refused, after: found })), canDecide: true, createdAt: `${day}T02:00:00Z`,
    }, {
      id: 'demo-less-ai', flowId: 'demo-flow-prices', flowName: 'Prezzi del fine settimana', title: 'Prezzi: stesso lavoro, meno AI',
      text: "In 6 casi l'AI ha sempre iniziato leggendo le stesse informazioni. Posso leggerle prima io, così l'AI parte già con tutto. Le decisioni restano all'AI.",
      before: { version: 1, right: 6, total: 6 }, after: { version: 2, right: 6, total: 6 },
      changes: [{ title: 'Chi fa il lavoro: Prezzi', before: "L'AI, in ogni caso", after: "CasaZen legge le informazioni, l'AI decide" }],
      cases: [], canDecide: true, createdAt: `${day}T02:00:00Z`, saving: { before: 5400, after: 2100, recognized: 6, cases: 6 },
    }],
    portals: [
      demoPortal(day, DEMO_SITES.sites[0], { id: receipts }),
      demoPortal(day, DEMO_SITES.sites[1], { id: ASSISTED_ID, hasCredentials: false, nextNeededAt: `${addDays(day, 5)}T00:00:00Z` }),
    ],
    accesses: { [receipts]: [
      { id: 'demo-access-1', kind: 'read', outcome: 'ok', reasonCode: null, text: 'Lette le ricevute del mese', at: `${day}T07:00:00Z`, runId: null, by: null },
      { id: 'demo-access-2', kind: 'consent', outcome: 'ok', reasonCode: null, text: 'Autorizzazione data', at: `${addDays(day, -15)}T09:00:00Z`, runId: null, by: YOU },
    ] },
    assistantAllowed: false,
    webhookKeys: [DELIVERY_ID],
    requests: {},
    pages: {},
  };
}
