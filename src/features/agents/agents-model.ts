import type { StatusTone } from '@/lib/status-dictionary';
import { addDays, formatRomeDateTime, romeDateOf, todayInRome } from '@/lib/stay-dates';
import type {
  AgentAutonomy,
  AgentFlowDefinition,
  AgentFlowDetail,
  AgentFlowStatus,
  AgentFlowSummary,
  AgentQuestion,
  AgentRunDetail,
  AgentRunStatus,
  AgentRunStep,
  AgentRunSummary,
  AgentSettings,
  AgentStepKind,
  AgentWebhookTarget,
} from '@/types/agents.types';

export interface AgentText {
  key: string;
  values?: Record<string, string | number>;
}

export const FLOW_STATUS_TONE: Record<AgentFlowStatus, StatusTone> = {
  active: 'success',
  testing: 'info',
  paused: 'neutral',
  draft: 'neutral',
  needsAttention: 'warning',
};

export const RUN_STATUS_TONE: Record<AgentRunStatus, StatusTone> = {
  running: 'info',
  waiting: 'neutral',
  waitingPerson: 'warning',
  done: 'success',
  failed: 'danger',
  handedOver: 'warning',
  cancelled: 'neutral',
};

const OPEN_RUN: ReadonlySet<AgentRunStatus> = new Set(['running', 'waiting', 'waitingPerson']);

export type AskingRun = AgentRunSummary & { question: AgentQuestion };

export const isAsking = (run: AgentRunSummary): run is AskingRun => run.question !== null;

/** The server refuses the answer of who could not do by hand what is asked: the buttons are for who it would listen to. */
export function mayAnswer(question: Pick<AgentQuestion, 'canAnswer'> | null | undefined, canWrite: boolean): boolean {
  return canWrite && question?.canAnswer !== false;
}

export const isOpenRun = (status: AgentRunStatus): boolean => OPEN_RUN.has(status);

export type RunnableCase = 'booking' | 'property';

const SUPPLIER_JOB_EVENTS: ReadonlySet<string> = new Set(['activityCompleted', 'supplierJobAgreed', 'supplierJobDeclined', 'supplierQuoteReceived']);

/** What the person chooses to start the flow by hand, with the rule the server follows for the trials. `null` when it works on something that cannot be chosen here. */
export function caseOf({ triggers = [] }: Pick<AgentFlowDefinition, 'triggers'>): RunnableCase | null {
  if (triggers.some(({ event }) => event && SUPPLIER_JOB_EVENTS.has(event))) return null;
  const fields = triggers.filter(({ kind }) => kind === 'webhook').flatMap((webhook) => webhook.fields ?? []);
  if (triggers.some(({ kind, event }) => kind === 'request' || (kind === 'event' && event !== 'weeklyRecurrence')) || fields.includes('bookingId')) return 'booking';
  if (fields.includes('propertyId')) return 'property';
  return triggers.length === 0 ? 'booking' : null;
}

export type AgentChipKind = AgentStepKind | 'agents';

export interface AgentChip {
  kind: AgentChipKind;
  count: number;
}

const CHIP_ORDER: readonly AgentChipKind[] = ['routine', 'script', 'agents', 'webhook', 'browser', 'builtin', 'confirm'];

/** A check is done by an agent too. A confirmation is said only when there is nothing else: it is not what the flow does. */
export function flowChips(stepKinds: AgentFlowSummary['stepKinds']): AgentChip[] {
  const counts = new Map<AgentChipKind, number>();
  for (const { kind } of stepKinds) {
    const chip = kind === 'agent' || kind === 'check' ? 'agents' : kind;
    counts.set(chip, (counts.get(chip) ?? 0) + 1);
  }
  if (counts.size > 1) counts.delete('confirm');
  return CHIP_ORDER.flatMap((kind) => (counts.has(kind) ? [{ kind, count: counts.get(kind) ?? 0 }] : []));
}

export function hasAgents(stepKinds: AgentFlowSummary['stepKinds']): boolean {
  return stepKinds.some(({ kind }) => kind === 'agent' || kind === 'check' || kind === 'browser');
}

/** A flow that is still the routine it was: its steps, its log and its editor are the ones of the routines. */
export function isRoutineOnly(flow: Pick<AgentFlowSummary, 'stepKinds' | 'routineId'>): boolean {
  return flow.routineId !== null && flow.stepKinds.length === 1 && flow.stepKinds[0].kind === 'routine';
}

/** The versions keep the routine the flow was born from: the oldest one that can come back is that routine alone. */
export function routineVersionOf(flow: Pick<AgentFlowDetail, 'versions' | 'routineId' | 'stepKinds'>): number | null {
  if (flow.routineId === null || isRoutineOnly(flow)) return null;
  const first = flow.versions.reduce<AgentFlowDetail['versions'][number] | null>((oldest, version) => (!oldest || version.number < oldest.number ? version : oldest), null);
  return first && !first.active && first.canRestore ? first.number : null;
}

export type FlowFilter = 'all' | 'active' | 'testing' | 'paused' | 'needsAttention' | 'draft';
export const FLOW_FILTERS: readonly FlowFilter[] = ['all', 'active', 'testing', 'paused', 'needsAttention', 'draft'];

export type FlowPart = 'routine' | 'agents' | 'script' | 'webhook' | 'withoutAi';
export const FLOW_PARTS: readonly FlowPart[] = ['routine', 'agents', 'script', 'webhook', 'withoutAi'];
export type FlowAuthor = 'me' | 'others' | 'casazen';
export const FLOW_AUTHORS: readonly FlowAuthor[] = ['me', 'others', 'casazen'];

export interface FlowListFilters {
  text: string;
  status: FlowFilter;
  part: FlowPart | null;
  author: FlowAuthor | null;
}

export const NO_FLOW_FILTERS: FlowListFilters = { text: '', status: 'all', part: null, author: null };

export function flowAuthor(flow: Pick<AgentFlowSummary, 'builtin' | 'createdBy'>, userId: string | null | undefined): FlowAuthor {
  if (flow.builtin !== null || !flow.createdBy) return 'casazen';
  return flow.createdBy.id === userId ? 'me' : 'others';
}

const plain = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

function hasPart(flow: AgentFlowSummary, part: FlowPart): boolean {
  if (part === 'withoutAi') return !flow.usesAi;
  return flowChips(flow.stepKinds).some((chip) => chip.kind === part);
}

export function filterFlows(flows: readonly AgentFlowSummary[], filters: FlowListFilters, userId: string | null | undefined): AgentFlowSummary[] {
  const needle = plain(filters.text);
  return flows.filter((flow) =>
    (filters.status === 'all' || flow.status === filters.status)
    && (filters.part === null || hasPart(flow, filters.part))
    && (filters.author === null || flowAuthor(flow, userId) === filters.author)
    && (needle === '' || plain(`${flow.name} ${flow.goal} ${flow.trigger?.label ?? ''}`).includes(needle)));
}

export type RunFilter = 'all' | 'you' | 'open' | 'closed';
export const RUN_FILTERS: readonly RunFilter[] = ['all', 'you', 'open', 'closed'];

/** CasaZen often stops a job that nobody has taken yet: until then it waits for who manages the flow. */
export function isLeftToYou({ status, assignee }: Pick<AgentRunSummary, 'status' | 'assignee'>, managesFlow: boolean): boolean {
  return status === 'handedOver' && (assignee?.isMe ?? managesFlow);
}

export function matchesRunFilter(run: Pick<AgentRunSummary, 'status' | 'assignee'>, filter: RunFilter, managesFlow: boolean): boolean {
  const { status } = run;
  const leftToYou = isLeftToYou(run, managesFlow);
  if (filter === 'all') return true;
  if (filter === 'you') return status === 'waitingPerson' || leftToYou;
  if (filter === 'open') return isOpenRun(status) && status !== 'waitingPerson';
  return !isOpenRun(status) && !leftToYou;
}

export function matchesRunText(run: { flowName: string; subject: { label: string } | null }, text: string): boolean {
  const needle = plain(text);
  return needle === '' || plain(`${run.subject?.label ?? ''} ${run.flowName}`).includes(needle);
}

// Italian writes four digits without the point, but next to longer numbers they are read better with it.
export const tokenCount = (tokens: number, locale: string) => tokens.toLocaleString(locale, { useGrouping: 'always' });

export function flowProgress(flow: Pick<AgentFlowSummary, 'status' | 'stats' | 'updatedAt'>, locale: string): AgentText | null {
  if (flow.status === 'testing') return { key: 'agents.list.nothingReal' };
  if (flow.status === 'paused') {
    const date = formatRomeDateTime(flow.updatedAt, locale, { day: 'numeric', month: 'long' });
    return date ? { key: 'agents.list.stoppedSince', values: { date } } : null;
  }
  if (flow.stats.total30d > 0) return { key: 'agents.list.succeeded', values: { done: flow.stats.done30d, total: flow.stats.total30d } };
  return flow.status === 'draft' ? null : { key: 'agents.list.nothingYet' };
}

export function deadlineText(deadline: string | null | undefined, locale: string, now: Date = new Date()): AgentText | null {
  const day = romeDateOf(deadline);
  if (!deadline || !day) return null;
  const time = formatRomeDateTime(deadline, locale, { hour: '2-digit', minute: '2-digit' });
  const today = todayInRome(now);
  if (day === today) return { key: 'agents.deadline.today', values: { time } };
  if (day === addDays(today, 1)) return { key: 'agents.deadline.tomorrow', values: { time } };
  return { key: 'agents.deadline.date', values: { time, date: formatRomeDateTime(deadline, locale, { day: 'numeric', month: 'long' }) } };
}

export function momentText(instant: string, locale: string, now: Date = new Date()): AgentText {
  const day = romeDateOf(instant);
  const time = formatRomeDateTime(instant, locale, { hour: 'numeric', minute: '2-digit' });
  const today = todayInRome(now);
  if (day === today) return { key: 'agents.moment.today', values: { time } };
  if (day === addDays(today, -1)) return { key: 'agents.moment.yesterday', values: { time } };
  return { key: 'agents.moment.date', values: { time, date: formatRomeDateTime(instant, locale, { day: 'numeric', month: 'long' }) } };
}

/** In the story of a job the steps of today only say the time. */
export function storyTime(instant: string, locale: string, now: Date = new Date()): AgentText | string {
  const text = momentText(instant, locale, now);
  return text.key === 'agents.moment.today' ? String(text.values?.time ?? '') : text;
}

const PERSON_CODES = /^(?:person\.|supplier\.none|deadline\.|limit\.|loop\.)/;

/** CasaZen ran out of ways and stops: the question opens on who was asked and what they said, not on a yes or a no. */
export function needsPerson(question: Pick<AgentQuestion, 'code'> | null): boolean {
  return question !== null && PERSON_CODES.test(question.code);
}

/** The same limit of the server. */
export const MAX_TEXT_ANSWER = 1_000;

const ANSWERED_IN_RUN: ReadonlySet<string> = new Set(['text', 'calendarChange', 'priceProposal']);

/** A yes given from a list would be given without having seen the prices, or without the words the job waits for. */
export function isAnsweredInRun(question: Pick<AgentQuestion, 'input'>): boolean {
  return question.input !== null && ANSWERED_IN_RUN.has(question.input.kind);
}

const WORDS_TO_SEND: ReadonlySet<string> = new Set(['guests.reply', 'guide.save_section', 'guide.section_filled', 'properties.update_description']);
const SHORT_DETAIL = 160;

/** Words that go to somebody, or too many to be read in a line of the list: the yes is given in the page of the job, where they are whole. */
export function isReadInRun({ code, detail }: Pick<AgentQuestion, 'code' | 'detail'>): boolean {
  return WORDS_TO_SEND.has(code) || (detail !== null && (detail.length > SHORT_DETAIL || detail.trim().includes('\n')));
}

const LIMITED_BY_STRATEGY: ReadonlySet<string> = new Set(['pricing.apply', 'calendar.apply_rules', 'calendar.apply_rules_fill_gaps', 'pricing.set_stay_discounts']);

export function touchesRevenueLimits({ code }: Pick<AgentQuestion, 'code'>): boolean {
  return LIMITED_BY_STRATEGY.has(code);
}

export interface AttemptRow {
  key: number;
  who: string;
  answer: string | null;
  at: string;
}

const UNANSWERED: ReadonlySet<AgentRunStep['outcome']> = new Set(['rejected', 'failed']);

export function attemptsOf(run: Pick<AgentRunDetail, 'steps'>): { rows: AttemptRow[]; reminders: number } {
  return {
    rows: run.steps.filter((step) => UNANSWERED.has(step.outcome)).map((step) => ({
      key: step.number,
      who: step.actor ?? step.title,
      answer: step.actor ? step.title : null,
      at: step.at,
    })),
    reminders: run.steps.filter((step) => step.outcome === 'retried').length,
  };
}

/** The options in the order of the boards: the one that goes on is the last, on the right. */
export function orderedOptions(options: AgentQuestion['options']): AgentQuestion['options'] {
  return [...options.filter((option) => !option.primary), ...options.filter((option) => option.primary)];
}

const AMOUNT = /^\d{1,7}(?:[.,]\d{1,2})?$/;

export function parseAmount(text: string): number | null {
  const value = text.replace(/[€\s]/g, '');
  return AMOUNT.test(value) ? Number(value.replace(',', '.')) : null;
}

export function amountInput(value: number, locale: string): string {
  return new Intl.NumberFormat(locale, { useGrouping: false, maximumFractionDigits: 2 }).format(value);
}

/** The money as it is said after «Importo in»: «euro», «franchi svizzeri». */
export function currencyName(currency: string, locale: string): string {
  return new Intl.NumberFormat(locale, { style: 'currency', currency, currencyDisplay: 'name', maximumFractionDigits: 0 }).formatToParts(2).find(({ type }) => type === 'currency')?.value ?? currency;
}

export function euros(value: number, currency: string, locale: string): string {
  return new Intl.NumberFormat(locale, { style: 'currency', currency: currency || 'EUR', minimumFractionDigits: Number.isInteger(value) ? 0 : 2 }).format(value);
}

/** Who does each kind of work the tools of the flow can do: the prefix of a tool says the action, the autonomy says who. */
const TOOL_ACTIONS: readonly (readonly [string, RegExp])[] = [
  ['contact', /^supplier\.(?:request|offer)/],
  ['remind', /^supplier\.remind/],
  ['guests', /^(?:guest\.(?:message|send|propose)|messages?\.)/],
  ['prices', /^(?:price|pricing)\./],
  ['stayRules', /^calendar\.(?:apply|propose)_rules$/],
  ['campaigns', /^marketing\.prepare_/],
  ['bookings', /^(?:booking|stay)\.(?:change|update|extend|propose)/],
];

export type Freedom = 'alone' | 'asks' | 'test' | 'always';

export interface AutonomyRow {
  action: string;
  freedom: Freedom;
  amount?: string;
}

export function autonomyRows(flow: Pick<AgentFlowDetail, 'autonomy' | 'steps' | 'limits'>, locale: string): AutonomyRow[] {
  const tools = flow.steps.flatMap((step) => step.tools);
  const freedom: Freedom = flow.autonomy === 'withinLimits' ? 'alone' : flow.autonomy === 'testOnly' ? 'test' : 'asks';
  const rows: AutonomyRow[] = TOOL_ACTIONS.filter(([, tool]) => tools.some((name) => tool.test(name))).map(([action]) => ({ action, freedom }));
  if (rows.length === 0) rows.push({ action: 'any', freedom });
  if (flow.autonomy === 'withinLimits' && flow.limits.maxAmount !== null) {
    rows.push({ action: 'above', freedom: 'asks', amount: euros(flow.limits.maxAmount, flow.limits.currency, locale) });
  }
  return [...rows, { action: 'pay', freedom: 'always' }];
}

const ASK_KEYS: Readonly<Record<string, string>> = {
  'amount.over_limit': 'agents.asks.amount',
  'deadline.at_risk': 'agents.asks.deadline',
  'supplier.none_available': 'agents.asks.nobody',
  'proof.insufficient': 'agents.asks.proof',
  'check.failed': 'agents.asks.proof',
  'limit.revisions': 'agents.asks.proof',
  'tool.needs_confirmation': 'agents.asks.confirmation',
  'confirm.step': 'agents.asks.confirmation',
  'ai.asks_person': 'agents.asks.unsure',
};

/** The server sends the codes CasaZen knows, or the words the Builder wrote for this flow. */
export function askText(ask: string, limits: AgentFlowDetail['limits'], locale: string): AgentText | string {
  if (ask === 'amount.over_limit' && limits.maxAmount !== null) {
    return { key: 'agents.asks.amountOver', values: { amount: euros(limits.maxAmount, limits.currency, locale) } };
  }
  if (Object.hasOwn(ASK_KEYS, ask)) return { key: ASK_KEYS[ask] };
  return /\s/.test(ask) ? ask : { key: 'agents.asks.other' };
}

const LABELLED_LINE = /^([^:.]{2,30}):\s*(\S.*)$/;

/** The explanation of a script, one part for each «Legge: …» line; words with no such lines stay whole. */
export function scriptParts(explanation: string): { title: string; text: string }[] {
  const lines = explanation.split('\n').map((line) => line.trim()).filter(Boolean);
  const parts = lines.map((line) => LABELLED_LINE.exec(line));
  return parts.length > 0 && parts.every(Boolean) ? parts.map((part) => ({ title: part![1], text: part![2] })) : [];
}

export function isOutOfCredit(credit: AgentSettings['credit'] | undefined): boolean {
  return credit !== undefined && credit.included > 0 && credit.used >= credit.included;
}

export const AUTONOMIES: readonly AgentAutonomy[] = ['ask', 'withinLimits', 'testOnly'];

const HOST = /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]$/;

/** The host of an address typed by hand, with or without `https://`; `null` for anything that is not a public name. */
export function webhookHost(text: string): string | null {
  const value = text.trim().toLowerCase();
  if (value.startsWith('http://')) return null;
  const host = value.replace(/^https:\/\//, '').replace(/[/?#].*$/, '');
  return HOST.test(host) ? host : null;
}

/** The data of the guests leave only after a second yes, on top of the one to the address. */
export function guestsYes(target: AgentWebhookTarget | undefined): string | null {
  return target?.includesGuests ? target.guestsConfirmedAt : null;
}

/** What a flow reads of a call that comes from another program; `null` for a flow that does not start that way. */
export function webhookFields(definition: AgentFlowDetail['definition']): readonly string[] | null {
  const trigger = definition.triggers?.find(({ kind }) => kind === 'webhook');
  return trigger ? trigger.fields ?? [] : null;
}

export function monthName(locale: string, now: Date = new Date()): string {
  return formatRomeDateTime(now.toISOString(), locale, { month: 'long' });
}
