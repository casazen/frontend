import type { AgentImprovement, AgentMemoryItem, AgentNotice, AgentRequestState, AgentSuggestion } from '../types/agents.types';
import { ANNA as COLLEAGUE, CLEANING_FLOW, LINEN_FLOW } from './agents-fixtures';

/** The answers of CasaZen in «Affida un lavoro», the memory and the suggestions, with the words of the boards. */
const EMPTY = { status: 'asking', messages: [], question: null, proposal: null, match: null, gap: null, test: null, result: null } as const satisfies Omit<AgentRequestState, 'id'>;

export const REQUEST_ID = 'request-1';
export const CLEANING_WORDS = 'Fai trovare sempre pronta la casa agli ospiti';

const requestOf = (changes: Partial<AgentRequestState>, text = CLEANING_WORDS): AgentRequestState => ({
  id: REQUEST_ID, ...EMPTY, ...changes, messages: changes.messages ?? [{ from: 'you', text }],
});

export const ASKS_WHO = requestOf({
  question: {
    id: 'question-who', text: 'Chi contatto per prima?', kind: 'choice', allowText: true,
    options: [{ key: 'anna', label: 'Anna, poi Marco' }, { key: 'first', label: 'Chi risponde prima' }, { key: 'ask', label: 'Te lo chiedo ogni volta' }],
  },
});

/** What the owner of a flow reads when somebody who may not change it asks for a change. */
export const ASKED_BY_COLLEAGUE = requestOf({
  messages: [{ from: 'casazen', text: 'Anna (TEST) ti chiede di cambiare «Pulizie tra i soggiorni»: «La domenica contatta prima Marco»' }],
  question: { id: 'question-colleague', text: 'Vuoi che prepari la modifica?', kind: 'choice', allowText: false, options: [{ key: 'yes', label: 'Sì, preparala' }, { key: 'no', label: "No, lascia com'è" }] },
});

export const PROPOSES_CLEANING = requestOf({
  status: 'proposal',
  messages: [
    { from: 'you', text: CLEANING_WORDS },
    { from: 'casazen', text: 'A ogni partenza trovo chi pulisce e controllo che la casa sia pronta.' },
  ],
  proposal: {
    name: 'Pulizie tra i soggiorni', goal: "Ogni casa pulita e controllata un'ora prima dell'arrivo",
    steps: [
      { kind: 'routine', title: 'Pulizia al check-out', detail: 'Crea la richiesta' }, { kind: 'agent', title: 'Pulizie', detail: 'Trova chi pulisce e quando' },
      { kind: 'check', title: 'Qualità', detail: 'Controlla le foto' }, { kind: 'routine', title: 'Avviso di ritardo', detail: "Scrive all'ospite" },
    ],
    facts: [{ label: 'Case', value: 'Tutte' }, { label: 'Spesa massima', value: '60 €' }, { label: 'Ti chiede', value: 'Se nessuno può, se costa di più, se le foto non bastano' }],
    definition: { schema: 2, goal: { text: '' }, steps: [], limits: { maxAmount: 60, currency: 'EUR' } },
  },
});

const PAST = ['Casa Trastevere', 'Casa Navigli', 'Casa Brera', 'Casa Centro', 'Casa Mare'].flatMap((home) => [`${home} (TEST) · 20 dicembre`, `${home} (TEST) · 6 dicembre`]);
export const TRIED: AgentRequestState = {
  ...PROPOSES_CLEANING, status: 'ready',
  test: {
    cases: PAST.map((label, index) => (index < 8 ? { label, outcome: 'ok', detail: 'Chiede ad Anna, 55 €' } : index === 8 ? { label, outcome: 'ask', detail: 'Marco chiede 70 €' } : { label, outcome: 'fail', detail: 'Nessuno libero la mattina di Capodanno' })),
    summary: { ok: 8, ask: 1, fail: 1 },
  },
};
export const ACTIVATED: AgentRequestState = {
  ...TRIED, status: 'done', messages: [...TRIED.messages, { from: 'casazen', text: 'Parte alla prossima partenza, il 27 dicembre.' }],
  result: { kind: 'flow', flowId: CLEANING_FLOW.id, label: '«Pulizie tra i soggiorni» è attivo' },
};
export const MATCHES = requestOf({
  status: 'match',
  match: { flowId: CLEANING_FLOW.id, name: CLEANING_FLOW.name, before: 'Contatta prima Anna, poi Marco', after: 'La domenica contatta prima Marco' },
}, 'La domenica chiama prima Marco');
export const ALREADY_DONE = requestOf({ status: 'match', match: { ...MATCHES.match!, after: '' } }, 'Fai pulire le case dopo ogni partenza');
export const CANNOT = requestOf({
  status: 'notPossible',
  gap: { title: 'Non posso aprire la serratura', detail: 'La serratura di Casa Navigli (TEST) non è collegata.', alternative: 'Manda il codice a mano' },
}, 'Apri la porta quando arriva il tecnico');
export const CONFLICTS = requestOf({
  status: 'conflict',
  messages: [{ from: 'you', text: 'Rispondi agli ospiti la sera' }, { from: 'casazen', text: 'Due flussi risponderebbero allo stesso messaggio.' }],
  question: {
    id: 'question-evening', text: 'Chi risponde la sera?', kind: 'choice', allowText: false,
    options: [{ key: 'new', label: 'Il flusso nuovo', detail: 'Dalle 20 alle 8, tutti gli ospiti' }, { key: 'old', label: 'Una notte in più', detail: 'Solo chi chiede di restare' }],
  },
});

const memory = (id: string, scope: string, text: string, changes: Partial<AgentMemoryItem> = {}): AgentMemoryItem => ({
  id, scope, text, subject: null, source: 'operator', status: 'active', createdAt: '2026-12-10T09:00:00Z', expiresAt: null, conflictsWith: [], byReader: true, ...changes,
});
const TRASTEVERE = { type: 'property', id: 'property-1', label: 'Casa Trastevere (TEST)' };
const NAVIGLI = { type: 'property', id: 'property-2', label: 'Casa Navigli (TEST)' };
const ANNA = { type: 'supplier', id: 'supplier-anna', label: 'Anna (TEST)' };

export const MEMORY: AgentMemoryItem[] = [
  memory('memory-time', 'Property', 'La pulizia dura due ore e mezza', {
    subject: NAVIGLI, source: 'observed', status: 'proposed', byReader: false, setting: { code: 'cleaning.duration', current: 'due ore', url: '/app/settings/properties/property-2/cleaning' },
  }),
  memory('memory-marco', 'Supplier', 'Marco non lavora il lunedì', { subject: { ...ANNA, id: 'supplier-marco', label: 'Marco (TEST)' }, source: 'observed', status: 'proposed', byReader: false }),
  memory('memory-sofa', 'Property', 'Il divano letto va aperto se gli ospiti sono più di due', { subject: TRASTEVERE }),
  memory('memory-boiler', 'Property', 'La caldaia si riavvia dal pulsante in cucina', { subject: NAVIGLI }),
  memory('memory-keys', 'Property', 'Le chiavi di riserva sono nella cassetta blu', { subject: TRASTEVERE, source: 'observed', byReader: false }),
  memory('memory-anna', 'Supplier', 'Anna accetta la domenica solo dopo le 11', { subject: ANNA }),
  memory('memory-linen', 'Supplier', 'La lavanderia consegna il venerdì', { subject: { ...ANNA, id: 'supplier-linen', label: 'Lavanderia (TEST)' }, byReader: false, authorName: 'Anna (TEST)' }),
  memory('memory-cot', 'GuestRequests', 'La culla: 6 volte in due mesi', { source: 'system', byReader: false }),
  memory('memory-receipt', 'Solutions', 'Se la ricevuta di Alloggiati Web tarda, riprovare dopo le 10', { source: 'system', byReader: false }),
  memory('memory-price', 'Solutions', 'Se il calendario non risponde, aspettare cinque minuti', { source: 'system', byReader: false }),
];

const SUGGESTION: AgentSuggestion = {
  id: 'suggestion-late', signature: 'message.late-arrival', title: 'Scrivi spesso a chi arriva tardi', detail: 'Lo hai fatto 5 volte in 30 giorni, sempre con lo stesso messaggio.', count: 5, windowDays: 30, kind: 'toaster',
  when: "L'ospite arriva dopo le 20", what: 'Mando le istruzioni per entrare da solo', status: 'proposed',
};
export const TOASTER = SUGGESTION;
export const POPUP: AgentSuggestion = { ...SUGGESTION, id: 'suggestion-popup', kind: 'popup', title: 'Ogni venerdì prepari la biancheria', detail: 'Lo hai fatto 4 venerdì di fila, sempre dagli arrivi della settimana. Posso farlo io e chiederti solo il sì.' };
export const INLINE: AgentSuggestion = {
  ...SUGGESTION, id: 'suggestion-inline', kind: 'inline', title: 'Assegni Marco per la quarta domenica', detail: 'Vuoi che la domenica lo scelga sempre io?', when: 'Una pulizia di domenica', what: 'Scelgo Marco (TEST)',
};
export const SUGGESTIONS: AgentSuggestion[] = [
  TOASTER,
  POPUP,
  { ...SUGGESTION, id: 'suggestion-snoozed', title: 'Alzi i prezzi prima dei ponti', status: 'snoozed' },
  { ...SUGGESTION, id: 'suggestion-dismissed', title: 'Rispondi tu alle recensioni', status: 'dismissed' },
];

export const UPDATED: AgentNotice = {
  id: 'notice-updated', flowId: CLEANING_FLOW.id, flowName: CLEANING_FLOW.name, text: 'Ho aggiunto quello che è appena arrivato in CasaZen.', status: 'applied', fromVersion: 3, toVersion: 4, createdAt: '2026-12-23T10:00:00Z',
  items: [{ title: 'Adesso puoi seguire chi pulisce dalla mappa', detail: 'Vedi quando arriva e quando finisce' }, { title: 'Le foto si controllano da sole', detail: 'Ti chiedo solo se manca qualcosa' }], previousOwner: null,
};
export const WAITS_CREDIT: AgentNotice = { ...UPDATED, id: 'notice-credit', flowName: 'Prezzi del fine settimana', flowId: 'flow-prices', status: 'waitingCredit', text: 'Il flusso è fermo perché le tariffe sono cambiate.', items: [] };
export const PASSED: AgentNotice[] = [CLEANING_FLOW, LINEN_FLOW].map((flow) => ({ ...UPDATED, id: `notice-${flow.id}`, flowId: flow.id, flowName: flow.name, fromVersion: flow.version, toVersion: flow.version, text: '', items: [], previousOwner: COLLEAGUE }));

const REFUSED = { right: false, text: 'Contatta prima Anna, che rifiuta: la casa resta senza nessuno' };
const FOUND = { right: true, text: 'Contatta prima Marco, che accetta: 55 €' };
export const IMPROVEMENT: AgentImprovement = {
  id: 'improvement-cleaning', flowId: CLEANING_FLOW.id, flowName: CLEANING_FLOW.name, title: 'Pulizie: posso fare meglio', text: 'Anna ha rifiutato 5 domeniche su 6. Posso contattare prima Marco.',
  before: { version: 2, right: 14, total: 20 }, after: { version: 3, right: 18, total: 20 },
  changes: [{ title: 'Pulizie', before: 'Contatta prima Anna, poi Marco', after: 'La domenica contatta prima Marco, gli altri giorni prima Anna' }],
  cases: [
    { label: 'Casa Trastevere (TEST) · domenica 13 dicembre', before: REFUSED, after: FOUND },
    { label: 'Casa Navigli (TEST) · domenica 6 dicembre', before: REFUSED, after: FOUND },
    { label: 'Casa Brera (TEST) · venerdì 4 dicembre', before: { right: true, text: 'Contatta prima Anna, che accetta: 55 €' }, after: { right: true, text: 'Contatta prima Anna, che accetta: 55 €' } },
    { label: 'Casa Mare (TEST) · domenica 29 novembre', before: REFUSED, after: { right: false, text: 'Marco chiede 70 €: serve la tua risposta' } },
  ],
  canDecide: true, createdAt: '2026-12-26T02:00:00Z',
};
export const LESS_AI: AgentImprovement = {
  ...IMPROVEMENT, id: 'improvement-less-ai', title: 'Pulizie: stesso lavoro, meno AI',
  text: "In 10 casi ho fatto sempre le stesse azioni. Quando un caso è uguale ai precedenti posso farle senza chiedere all'AI: sarebbe bastato in 8 casi su 10.",
  changes: [{ title: 'Chi fa il lavoro: Pulizie', before: "L'AI, in ogni caso", after: "CasaZen nei casi uguali ai precedenti, l'AI negli altri" }],
  saving: { before: 7000, after: 1400, recognized: 8, cases: 10 },
};
export const NEW_VERSION: AgentNotice = {
  ...UPDATED, id: 'notice-available', status: 'available', text: 'La versione nuova può fare di più: la accendi tu.', items: [{ title: 'Può scrivere anche al fornitore di riserva', detail: 'Prima chiedeva a te' }],
};
export const WENT_BACK: AgentNotice = { ...UPDATED, id: 'notice-back', fromVersion: 4, toVersion: 3, text: 'Con la versione 4 dovevi occuparti tu di più casi. Ho rimesso la versione 3.', items: [] };
export const STOPPED: AgentNotice = { ...UPDATED, id: 'notice-stopped', status: 'stopped', text: 'Un passaggio non esiste più. Apri il flusso e modificalo.', items: [] };
export const KEPT: AgentNotice = { ...UPDATED, id: 'notice-kept', status: 'kept', fromVersion: 4, toVersion: 4, text: 'La versione nuova non superava le prove: il flusso lavora come prima.', items: [] };
