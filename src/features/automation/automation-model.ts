import { normalizeText } from '@/components/shared/command-palette/search';
import { CONDITION_VERSION, parseActions } from '@/lib/routine-model';
import type {
  CreateRoutineDto, Routine, RoutineActionType, RoutineConditionRule, RoutineDraft, RoutineEventType, RoutineSimulationResult,
} from '@/types';

export const AUTOMATION_KINDS = ['cleaning', 'replies', 'alloggiati', 'custom'] as const;
export type AutomationKind = (typeof AUTOMATION_KINDS)[number];

/** The kinds CasaZen carries out with fixed rules: no AI module, no credit. */
export const isWithoutAi = (kind: AutomationKind): boolean => kind === 'alloggiati';

export const CUSTOM_EVENTS: readonly RoutineEventType[] = [
  'BeforeCheckin', 'AfterCheckin', 'BeforeCheckout', 'AfterCheckout', 'BookingConfirmed', 'BookingCanceled', 'CheckinOccurred', 'CheckoutOccurred',
];
const TIMED_EVENTS: readonly RoutineEventType[] = ['BeforeCheckin', 'AfterCheckin', 'BeforeCheckout', 'AfterCheckout'];
export const CUSTOM_ACTIONS = ['MessageToGuest', 'NotifyTeam', 'NotifyOwner', 'CreateActivity', 'RequestReview', 'CreateCleaningRequest'] as const;
type CustomAction = (typeof CUSTOM_ACTIONS)[number];

export const isTimed = (event: RoutineEventType | ''): boolean => event !== '' && TIMED_EVENTS.includes(event);

export interface CustomSteps {
  event: RoutineEventType | '';
  days: string;
  minNights: string;
  minGuests: string;
  directOnly: boolean;
  action: CustomAction | '';
  templateId: string;
  task: string;
}

export const EMPTY_STEPS: CustomSteps = { event: '', days: '1', minNights: '', minGuests: '', directOnly: false, action: '', templateId: '', task: '' };

const TASK_LENGTH = 200;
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
    action,
    task: action === 'CreateActivity' ? text.trim().slice(0, TASK_LENGTH) : '',
  };
}

const whole = (value: string): number | null => (/^\d{1,3}$/.test(value.trim()) ? Number(value) : null);
const isOptionalMinimum = (value: string) => value.trim() === '' || (whole(value) ?? 0) >= 1;

export function stepsComplete(steps: CustomSteps): boolean {
  if (!steps.event || !steps.action) return false;
  if (isTimed(steps.event) && (whole(steps.days) ?? MAX_DAYS + 1) > MAX_DAYS) return false;
  if (!isOptionalMinimum(steps.minNights) || !isOptionalMinimum(steps.minGuests)) return false;
  if (steps.action === 'MessageToGuest') return steps.templateId !== '';
  return steps.action !== 'CreateActivity' || steps.task.trim() !== '';
}

/** Always a trial and switched off: nothing of a routine that is being tried may act. */
export function customRoutine(steps: CustomSteps, text: string): CreateRoutineDto {
  if (!steps.event || !steps.action) throw new Error('The routine has no event or no action');
  const rules: RoutineConditionRule[] = [];
  const nights = whole(steps.minNights);
  const guests = whole(steps.minGuests);
  if (nights && nights > 1) rules.push({ fieldId: 'stayDuration', operator: 'greaterThan', value: nights - 1 });
  if (guests && guests > 1) rules.push({ fieldId: 'guestCount', operator: 'greaterThan', value: guests - 1 });
  if (steps.directOnly) rules.push({ fieldId: 'channel', operator: 'equals', value: 'Direct' });
  const config = steps.action === 'MessageToGuest' ? { channel: 'email', templateId: steps.templateId }
    : steps.action === 'CreateActivity' ? { text: steps.task.trim() } : {};
  return {
    name: text.trim().slice(0, NAME_LENGTH),
    agentObjective: text.trim(),
    eventType: steps.event,
    eventConfig: isTimed(steps.event) ? { days: whole(steps.days) ?? 0, hours: 0 } : {},
    condition: rules.length ? { version: CONDITION_VERSION, groups: [{ operator: 'AND', rules }] } : {},
    actions: [{ type: steps.action, config }],
    testMode: true,
    active: false,
  };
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

/** The cleaning routine the organization has, a working one first: the wizard goes on with it instead of making a second one. */
export function cleaningRoutineOf(routines: readonly Routine[] | undefined): Routine | undefined {
  const cleaning = (Array.isArray(routines) ? routines : []).filter((routine) => orders(routine, 'CreateCleaningRequest'));
  return cleaning.find(isLive) ?? cleaning[0];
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

const AUTOMATE = /\b(automatizz\w*|automate|fai fare|falla fare|fallo fare|falle fare|fai da sol[ao]|delega\w*|let (?:the )?ai|let casazen)\b/;
const TOPICS: readonly (readonly [AutomationKind, RegExp])[] = [
  ['cleaning', /\b(puli\w*|clean\w*)\b/],
  ['replies', /\b(rispo\w*|messagg\w*|repl(?:y|ies)|answer\w*|messages?)\b/],
  ['alloggiati', /\b(questura|alloggiati|schedin[ae]|polizia|police)\b/],
];

export function automationTopics(text: string): AutomationKind[] {
  const value = normalizeText(text);
  return TOPICS.filter(([, words]) => words.test(value)).map(([kind]) => kind);
}

/** What a sentence asks to hand over: the ready-made automations it names, or `custom` for anything else. Null when it asks for something else. */
export function automationIntent(text: string): AutomationKind[] | null {
  const value = normalizeText(text);
  if (!AUTOMATE.test(value)) return null;
  const topics = automationTopics(text);
  if (topics.length > 0) return topics;
  const rest = value.replace(AUTOMATE, '').replace(/\b(all|alla|con|to|with|ai|casazen|qualcosa|something|un|una|lavoro|a|job)\b/g, '').trim();
  return rest.length > 2 ? ['custom'] : [];
}
