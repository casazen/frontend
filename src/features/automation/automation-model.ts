import { normalizeText } from '@/components/shared/command-palette/search';
import { MAX_ACTIVITY_TEXT_LENGTH, CONDITION_VERSION, parseActions } from '@/lib/routine-model';
import type {
  CreateRoutineDto, ProposedAction, ProposedRoutine, Routine, RoutineActionType, RoutineCondition, RoutineConditionRule, RoutineDraft, RoutineEventType, RoutineProposal, RoutineSimulationResult, RoutineTurn,
} from '@/types';
import type { HostAutomationKind, WorkKind, WorkLogSummary } from '@/types/host-automation.types';

export const AUTOMATION_KINDS = ['cleaning', 'replies', 'requests', 'balances', 'guestDocuments', 'ownerDocuments', 'alloggiati', 'custom'] as const;
export type AutomationKind = (typeof AUTOMATION_KINDS)[number];

const WITHOUT_AI: readonly AutomationKind[] = ['balances', 'guestDocuments', 'ownerDocuments', 'alloggiati'];

/** The kinds the server carries out with a setting of its own, not with a routine. */
export const HOST_KIND_OF = {
  requests: 'BookingRequests', balances: 'Balances', guestDocuments: 'GuestDocuments', ownerDocuments: 'OwnerDocuments',
} as const satisfies Partial<Record<AutomationKind, HostAutomationKind>>;
export type HostKind = keyof typeof HOST_KIND_OF;
export const isHostKind = (kind: AutomationKind): kind is HostKind => kind in HOST_KIND_OF;

const WORK_OF: Readonly<Partial<Record<AutomationKind, WorkKind>>> = {
  cleaning: 'Cleaning', replies: 'Reply', requests: 'BookingRequest', balances: 'Balance', guestDocuments: 'GuestDocuments', ownerDocuments: 'OwnerDocument',
  alloggiati: 'PoliceReport',
};

/** How many times this work was done in the last month; undefined when the server does not say, and then nothing is shown. */
export function timesLastMonth(kind: AutomationKind, log: WorkLogSummary | undefined): number | undefined {
  const count = log?.lastMonth?.find((entry) => entry.kind === WORK_OF[kind])?.count;
  return count && count > 0 ? count : undefined;
}

/** The kinds CasaZen carries out with fixed rules: no AI module, no credit. */
export const isWithoutAi = (kind: AutomationKind): boolean => WITHOUT_AI.includes(kind);

export const CUSTOM_EVENTS: readonly RoutineEventType[] = [
  'BeforeCheckin', 'AfterCheckin', 'BeforeCheckout', 'AfterCheckout', 'BookingNew', 'BookingConfirmed', 'BookingModified', 'BookingCanceled', 'CheckinOccurred', 'CheckoutOccurred',
  'OnlineCheckinCompleted', 'IdVerificationCompleted', 'AlloggiatiReceiptArrived', 'GuestMessageReceived', 'ReviewReceived', 'PaymentSucceeded', 'PaymentFailed', 'ActivityCompleted',
];
const TIMED_EVENTS: readonly RoutineEventType[] = ['BeforeCheckin', 'AfterCheckin', 'BeforeCheckout', 'AfterCheckout'];
export const CUSTOM_ACTIONS = ['MessageToGuest', 'NotifyTeam', 'NotifyStaff', 'NotifyOwner', 'CreateActivity', 'RequestReview', 'CreateCleaningRequest', 'SendAccessCode', 'AddTag'] as const;
export type CustomAction = (typeof CUSTOM_ACTIONS)[number];

const NEW_ACTIONS: readonly string[] = ['NotifyStaff', 'SendAccessCode', 'AddTag'];
export const actionTextKey = (action: string): string => `${NEW_ACTIONS.includes(action) ? 'automationMore' : 'automation'}.custom.does.${action}`;

export const isTimed = (event: RoutineEventType | ''): boolean => event !== '' && TIMED_EVENTS.includes(event);

export interface CustomSteps {
  event: RoutineEventType | '';
  days: string;
  minNights: string;
  minGuests: string;
  directOnly: boolean;
  action: CustomAction | '';
  /** `NEW_MESSAGE` when the text is written here, in `body`. */
  templateId: string;
  body: string;
  task: string;
  /** Days to wait after an event that has no days of its own. */
  wait: string;
  tag: string;
}

export const NEW_MESSAGE = 'new';
export const MESSAGE_LENGTH = 2000;

export const EMPTY_STEPS: CustomSteps = { event: '', days: '1', minNights: '', minGuests: '', directOnly: false, action: '', templateId: '', body: '', task: '', wait: '', tag: '' };

const NAME_LENGTH = 80;
const MAX_DAYS = 60;

export function stepsOf(draft: RoutineDraft, text: string): CustomSteps {
  const action = CUSTOM_ACTIONS.find((candidate) => candidate === draft.action) ?? '';
  return {
    ...EMPTY_STEPS,
    event: draft.eventType && CUSTOM_EVENTS.includes(draft.eventType) ? draft.eventType : '',
    days: draft.days === null ? EMPTY_STEPS.days : String(draft.days),
    minNights: draft.minNights === null ? '' : String(draft.minNights),
    minGuests: draft.minGuests === null ? '' : String(draft.minGuests),
    directOnly: draft.directOnly,
    wait: draft.waitDays ? String(draft.waitDays) : '',
    action,
    task: action === 'CreateActivity' ? text.trim().slice(0, MAX_ACTIVITY_TEXT_LENGTH) : '',
  };
}

const whole = (value: string): number | null => (/^\d{1,3}$/.test(value.trim()) ? Number(value) : null);
const isOptionalMinimum = (value: string) => value.trim() === '' || (whole(value) ?? 0) >= 1;

export function stepsComplete(steps: CustomSteps): boolean {
  if (!steps.event || !steps.action) return false;
  if (isTimed(steps.event) && (whole(steps.days) ?? MAX_DAYS + 1) > MAX_DAYS) return false;
  if (!isOptionalMinimum(steps.minNights) || !isOptionalMinimum(steps.minGuests)) return false;
  if (!isTimed(steps.event) && steps.wait.trim() !== '' && !((whole(steps.wait) ?? 0) >= 1 && (whole(steps.wait) ?? 0) <= MAX_DAYS)) return false;
  if (steps.action === 'MessageToGuest') return steps.templateId === NEW_MESSAGE ? steps.body.trim() !== '' : steps.templateId !== '';
  if (steps.action === 'AddTag') return steps.tag.trim() !== '';
  const task = steps.task.trim();
  return steps.action !== 'CreateActivity' || (task !== '' && task.length <= MAX_ACTIVITY_TEXT_LENGTH);
}

const allOf = (rules: RoutineConditionRule[]): RoutineCondition | Record<string, never> => (rules.length ? { version: CONDITION_VERSION, groups: [{ operator: 'AND', rules }] } : {});

/** Always a trial and switched off: nothing of a routine that is being tried may act. */
export function customRoutine(steps: CustomSteps, text: string, newTemplateId?: string): CreateRoutineDto {
  if (!steps.event || !steps.action) throw new Error('The routine has no event or no action');
  const rules: RoutineConditionRule[] = [];
  const nights = whole(steps.minNights);
  const guests = whole(steps.minGuests);
  if (nights && nights > 1) rules.push({ fieldId: 'stayDuration', operator: 'greaterThan', value: nights - 1 });
  if (guests && guests > 1) rules.push({ fieldId: 'guestCount', operator: 'greaterThan', value: guests - 1 });
  if (steps.directOnly) rules.push({ fieldId: 'channel', operator: 'equals', value: 'Direct' });
  const config = steps.action === 'MessageToGuest' ? { channel: 'email', templateId: steps.templateId === NEW_MESSAGE ? newTemplateId : steps.templateId }
    : steps.action === 'CreateActivity' ? { text: steps.task.trim() } : steps.action === 'AddTag' ? { tag: steps.tag.trim() } : {};
  const wait = isTimed(steps.event) ? null : whole(steps.wait);
  return {
    name: text.trim().slice(0, NAME_LENGTH),
    agentObjective: text.trim(),
    eventType: steps.event,
    eventConfig: isTimed(steps.event) ? { days: whole(steps.days) ?? 0, hours: 0 } : {},
    condition: allOf(rules),
    actions: [...(wait ? [{ type: 'Wait' as const, config: { days: wait, hours: 0 } }] : []), { type: steps.action, config }],
    testMode: true,
    active: false,
  };
}

const given = (values: Record<string, string | number | readonly string[] | null | undefined>) =>
  Object.fromEntries(Object.entries(values).filter(([, value]) => value !== null && value !== undefined));

const configOf = (action: ProposedAction, templateId: string | undefined) =>
  action.type === 'MessageToGuest' ? { channel: 'email', ...given({ templateId }) }
    : given({ text: action.text, dueInDays: action.dueInDays, days: action.days, hours: action.hours, tag: action.tag, kinds: action.kinds, maxExtraNights: action.maxExtraNights, maxPriceDrop: action.maxPriceDrop });

/**
 * The routine as the person read it. Without an objective, on purpose: with one the AI judges the steps again at every booking, and what was approved could not happen.
 * `templateIds` are the saved messages, in the order of the steps that write to the guest.
 */
export function proposedRoutine(proposal: ProposedRoutine, templateIds: readonly string[]): CreateRoutineDto {
  const rules: RoutineConditionRule[] = [];
  if (proposal.propertyId) rules.push({ fieldId: 'propertyId', operator: 'in', value: [proposal.propertyId] });
  if (proposal.channels.length) rules.push({ fieldId: 'channel', operator: 'in', value: proposal.channels });
  if (proposal.minNights && proposal.minNights > 1) rules.push({ fieldId: 'stayDuration', operator: 'greaterThan', value: proposal.minNights - 1 });
  if (proposal.maxNights) rules.push({ fieldId: 'stayDuration', operator: 'lessThan', value: proposal.maxNights + 1 });
  if (proposal.minGuests && proposal.minGuests > 1) rules.push({ fieldId: 'guestCount', operator: 'greaterThan', value: proposal.minGuests - 1 });
  if (proposal.maxGuests) rules.push({ fieldId: 'guestCount', operator: 'lessThan', value: proposal.maxGuests + 1 });
  let message = 0;
  return {
    name: proposal.name,
    eventType: proposal.eventType,
    eventConfig: isTimed(proposal.eventType) ? { days: proposal.days ?? 0, hours: proposal.hours ?? 0 } : {},
    condition: allOf(rules),
    actions: proposal.actions.map((action) => ({ type: action.type, config: configOf(action, action.type === 'MessageToGuest' ? templateIds[message++] : undefined) })),
    testMode: true,
    active: false,
  };
}

export const changesStay = (actions: readonly { type: string }[]): boolean => actions.some((action) => action.type === 'ApplyStayChange');

export const messagesOf = (proposal: ProposedRoutine): ProposedAction[] => proposal.actions.filter((action) => action.type === 'MessageToGuest');

const MAX_TURNS = 12;
export const TURN_LENGTH = 500;

/** What CasaZen said, for the next turn: with the text of the messages as the person left it, so that a change to the rest does not lose it. */
export function saidBy(answer: RoutineProposal, bodies: readonly string[]): string {
  const words = answer.routine ? [answer.routine.summary, ...bodies] : [answer.message, ...answer.options];
  return words.filter(Boolean).join('\n').slice(0, TURN_LENGTH);
}

/** The request comes first and stays: a long conversation loses its middle, never what it is about. */
export function turnsToSend(turns: readonly RoutineTurn[]): RoutineTurn[] {
  const spoken = turns.filter((turn) => turn.text.trim() !== '').map(({ from, text }) => ({ from, text: text.slice(0, TURN_LENGTH) }));
  return spoken.length <= MAX_TURNS ? spoken : [spoken[0], ...spoken.slice(1 - MAX_TURNS)];
}

export function cleaningRoutine(name: string, objective: string): CreateRoutineDto {
  return {
    name, agentObjective: objective.trim(), eventType: 'CheckinOccurred', eventConfig: {}, condition: {},
    actions: [{ type: 'CreateCleaningRequest', config: {} }], testMode: true, active: false,
  };
}

const orders = (routine: Routine, type: RoutineActionType) => parseActions(routine.actionsJson).some((action) => action.type === type);

export function isLive(routine: Routine): boolean {
  return routine.active && !routine.testMode;
}

export function hasLiveCleaning(routines: readonly Routine[] | undefined): boolean {
  return Array.isArray(routines) && routines.some((routine) => isLive(routine) && orders(routine, 'CreateCleaningRequest'));
}

/** The routine the wizard can switch on instead of making a second one: only one that does exactly what the wizard says, and nothing more. */
export function cleaningRoutineOf(routines: readonly Routine[] | undefined): Routine | undefined {
  return (Array.isArray(routines) ? routines : []).find((routine) => !isLive(routine) && routine.eventType === 'CheckinOccurred'
    && orders(routine, 'CreateCleaningRequest') && parseActions(routine.actionsJson).length === 1
    && ['', '{}'].includes((routine.conditionJson ?? '').trim()));
}

export type TrialOutcome = { would: true; cleaner?: string | null } | { would: false; stopped: boolean; code?: string | null };

export function trialOutcome(result: RoutineSimulationResult): TrialOutcome {
  const blocked = result.actions.find((action) => action.wouldBlock);
  if (result.code) return { would: false, stopped: true, code: result.code };
  if (!result.conditionsMatched) return { would: false, stopped: false };
  if (blocked) return { would: false, stopped: true, code: blocked.code };
  if (!result.wouldExecute || result.actions.length === 0) return { would: false, stopped: true };
  return { would: true, cleaner: result.actions.find((action) => action.cleaning)?.cleaning?.name };
}

const AUTOMATE = /\b(automatizz(?:a|are|ami|ala|alo|ale|ali|iamo|o)|automate|fai fare|falla fare|fallo fare|falle fare|fai da sol[ao]|delega(?:re)?(?= .*\b(?:all ai|a casazen)\b)|let (?:the )?ai|let casazen)\b/;
const SWITCHES_OFF = /\b(disattiv\w*|spegn\w*|ferma\w*|sospend\w*|pausa|turn off|disable|stop|pause)\b/;
// A person answers for these: no routine is offered for them, and the sentence is read as any other question.
const NEVER_HANDED_OVER = /\b(fattur\w*|invoic\w*|tass[ae]|impost[ae]|tax(?:es)?|fiscal\w*|f24|cedolare|istat|identita|identity|privacy|gdpr|cancell\w*|elimin\w*|eras\w*|delet\w*)\b/;
const HAS_A_CONDITION = /\b(\d+|prima|dopo|giorn[oi]|quando|se|solo|benvenuto|before|after|days?|when|if|only|welcome)\b/;
// A guest's or an owner's paper is only asked for again: what it says is read by a person.
const DOCUMENTS = /\b(document\w*|passaport\w*|polizz[ae]|passports?|polic(?:y|ies))\b/;
const OF_THE_OWNER = /\b(proprietari\w*|owners?|polizz[ae]|polic(?:y|ies)|scad\w*|expir\w*)\b/;
const TOPICS: readonly (readonly [AutomationKind, RegExp])[] = [
  ['cleaning', /\b(puli\w*|clean\w*)\b/],
  ['replies', /\b(rispo\w*|messagg\w*|repl(?:y|ies)|answer\w*|messages?)\b/],
  ['requests', /\b(richiest[ae] di prenotazione|richieste|prenotazioni in attesa|booking requests?|requests)\b/],
  ['balances', /\b(sald[oi]|pagament[oi] mancant[ei]|da pagare|acconti|balances?|unpaid|outstanding)\b/],
  ['alloggiati', /\b(questura|alloggiati|schedin[ae]|polizia|police)\b/],
];

export function canBeHandedOver(text: string): boolean {
  const value = normalizeText(text);
  return !SWITCHES_OFF.test(value) && !NEVER_HANDED_OVER.test(value);
}

export function automationTopics(text: string): AutomationKind[] {
  const value = normalizeText(text);
  if (!canBeHandedOver(text)) return [];
  const named = TOPICS.filter(([, words]) => words.test(value)).map(([kind]) => kind);
  return DOCUMENTS.test(value) ? [...named, OF_THE_OWNER.test(value) ? 'ownerDocuments' : 'guestDocuments'] : named;
}

const AUTOMATICALLY = /\b(automatizz\w*|automat(?:e|ing)|in automatico|automaticamente|automatically|on (?:its|their) own)\b/;
const TOO_MUCH_WORK = /\btropp[aeio]\b.*\b(?:attivita|cose|lavoro|lavori|compiti)\b|\btoo (?:many|much)\b.*\b(?:tasks?|things|work|jobs?)\b/;
const ASKS_ABOUT = /^(?:come|dove|perche|cosa|che cosa|quando|quali|quale|chi|how|where|why|what|when|which|who|is|are|does|do)\b/;

/** With the conversation, whatever asks CasaZen to do something by itself is read by it, and it also says what cannot be done. */
function conversationIntent(text: string): AutomationKind[] | null {
  const value = normalizeText(text);
  if (SWITCHES_OFF.test(value) || ASKS_ABOUT.test(value)) return null;
  if (TOO_MUCH_WORK.test(value)) return ['custom'];
  if (!AUTOMATE.test(value) && !AUTOMATICALLY.test(value)) return null;
  const topics = canBeHandedOver(text) ? automationTopics(text) : [];
  if (topics.length > 0 && !HAS_A_CONDITION.test(value)) return topics;
  return value.split(' ').length > 1 ? ['custom'] : [];
}

/** What a sentence asks to hand over: the ready-made automations it names, or `custom` for anything else. Null when it asks for something else. */
export function automationIntent(text: string, conversation = false): AutomationKind[] | null {
  if (conversation) return conversationIntent(text);
  const value = normalizeText(text);
  if (!AUTOMATE.test(value) || !canBeHandedOver(text)) return null;
  const topics = automationTopics(text);
  // «A welcome message 2 days before» is a routine of its own as much as the ready-made replies: the person says which.
  if (topics.length > 0) return HAS_A_CONDITION.test(value) && !topics.includes('alloggiati') ? [...topics, 'custom'] : topics;
  const rest = value.replace(AUTOMATE, '').replace(/\b(all|alla|con|to|with|ai|casazen|qualcosa|something|un|una|lavoro|a|job)\b/g, '').trim();
  return rest.length > 2 ? ['custom'] : [];
}
