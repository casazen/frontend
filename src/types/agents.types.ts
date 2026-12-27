import type { CalendarChangeRequest } from './calendar-changes.types';
import type { Routine } from './routine.types';

export type AgentFlowStatus = 'draft' | 'testing' | 'active' | 'paused' | 'needsAttention';
export type AgentAutonomy = 'ask' | 'withinLimits' | 'testOnly';
export type AgentStepKind = 'routine' | 'script' | 'webhook' | 'agent' | 'check' | 'confirm' | 'builtin' | 'browser';
export type AgentRunStatus = 'running' | 'waiting' | 'waitingPerson' | 'done' | 'failed' | 'handedOver' | 'cancelled';
export type AgentStepOutcome = 'ok' | 'retried' | 'rejected' | 'needsConfirmation' | 'failed' | 'skipped';
export type AgentTriggerKind = 'event' | 'schedule' | 'request' | 'webhook';

export interface AgentPerson {
  id: string;
  name: string;
}

export interface AgentLocalizedText {
  it: string;
  en: string;
}

export interface AgentStepDefinition {
  key: string;
  kind: AgentStepKind;
  after?: string[];
  when?: string;
  skills?: string[];
  tools?: string[];
  routine?: string;
  script?: string;
  target?: string;
  message?: string;
  input?: string[];
  onReject?: { to: string; max: number };
  name?: AgentLocalizedText;
  agentName?: string;
}

/** When a flow starts by itself; from another program, `fields` are the only data it reads of the call. */
export interface AgentFlowTrigger {
  kind: AgentTriggerKind;
  event?: string | null;
  offsetHours?: number | null;
  days?: number[];
  time?: string | null;
  fields?: string[];
}

export interface AgentFlowDefinition {
  schema: number;
  goal: { text: string; checks?: string[]; deadline?: { before: string; minutes: number } | null };
  triggers?: AgentFlowTrigger[];
  steps: AgentStepDefinition[];
  loop?: { kind: string; maxAiDecisions?: number; maxRevisions?: number; onTransientError?: string; onFailure?: string } | null;
  limits?: { maxSteps: number; maxTokens: number; maxAmount?: number | null; currency?: string } | null;
  ask?: string[];
}

export interface AgentFlowStats {
  done30d: number;
  total30d: number;
  askedYou30d: number;
  running: number;
  /** The AI tokens of a finished case, on average in the last 30 days; null before the first one. */
  tokensPerCase?: number | null;
  tokensThisMonth?: number;
}

export interface AgentFlowSummary {
  id: string;
  name: string;
  goal: string;
  status: AgentFlowStatus;
  autonomy: AgentAutonomy;
  stepKinds: { kind: AgentStepKind; label: string }[];
  version: number;
  createdBy: AgentPerson | null;
  owner: AgentPerson | null;
  canEdit: boolean;
  trigger: { kind: AgentTriggerKind; label: string } | null;
  stats: AgentFlowStats;
  routineId: string | null;
  builtin: string | null;
  usesAi: boolean;
  updatedAt: string;
}

export interface AgentFlowStep {
  key: string;
  kind: AgentStepKind;
  title: string;
  detail: string | null;
  agentName: string | null;
  tools: string[];
  status: 'idle' | 'running' | 'waiting';
}

export interface AgentFlowVersion {
  number: number;
  active: boolean;
  reason: string | null;
  author: string | null;
  createdAt: string;
  canRestore: boolean;
}

export interface AgentFlowScript {
  stepKey: string;
  explanation: string;
  reads: string[];
  changes: string[];
}

export interface AgentFlowWebhook {
  stepKey: string;
  host: string;
  confirmed: boolean;
  includesGuests: boolean;
}

export interface AgentIncomingWebhook {
  url: string;
  hasKey: boolean;
  lastArrivalAt: string | null;
}

/** The key is in this answer only: no other one ever carries it. */
export interface AgentIncomingWebhookKey {
  url: string;
  key: string;
}

export interface AgentNotice {
  id: string;
  flowId: string;
  flowName: string;
  text: string;
  items: { title: string; detail: string }[];
  fromVersion: number;
  toVersion: number;
  status: 'applied' | 'waitingCredit' | 'available' | 'kept' | 'stopped';
  createdAt: string;
  /** Who had the flow before, for one that passed to another person; `null` when the name is no longer known. */
  previousOwner: AgentPerson | null;
}

export interface AgentImprovementScore {
  version: number;
  right: number;
  total: number;
}

/** A better version of a flow, already tried on the past cases: it works only after a yes. */
export interface AgentImprovement {
  id: string;
  flowId: string;
  flowName: string;
  title: string;
  text: string;
  before: AgentImprovementScore;
  after: AgentImprovementScore;
  changes: { title: string; before: string; after: string }[];
  cases: { label: string; before: AgentImprovementEnd; after: AgentImprovementEnd }[];
  canDecide: boolean;
  createdAt: string;
  /** The same work with less AI: the average tokens of a case, before and after. */
  saving?: { before: number; after: number; recognized: number; cases: number } | null;
}

interface AgentImprovementEnd {
  right: boolean;
  text: string;
}

export interface AgentFlowDetail extends AgentFlowSummary {
  definition: AgentFlowDefinition;
  steps: AgentFlowStep[];
  limits: { maxAmount: number | null; currency: string; maxSteps: number; maxTokens: number };
  asks: string[];
  propertyIds: string[] | null;
  versions: AgentFlowVersion[];
  scripts: AgentFlowScript[];
  webhooks: AgentFlowWebhook[];
  routine: Routine | null;
  notice: AgentNotice | null;
}

export interface AgentQuestionOption {
  key: string;
  label: string;
  primary?: boolean;
}

export type AgentPortalQuestionKind = 'portalAccess' | 'portalCode' | 'portalPassword';

export type AgentQuestionInput =
  | { kind: 'amount'; value: number; currency?: string }
  /** The access itself never travels in the answer: it is given to the connection, and the job goes on alone. */
  | { kind: AgentPortalQuestionKind; value: { connectionId: string } }
  /** A proposal of prices, in the body the calendar already takes: it says what would change before anybody agrees. */
  | { kind: 'calendarChange'; value: CalendarChangeRequest }
  /** Prices worked out by CasaZen, night by night: every one is already in the question. */
  | { kind: 'priceProposal'; value: AgentPriceProposal }
  /** The agent asks something that is not a yes or a no: the answer goes on only with the words of the person. */
  | { kind: 'text'; value?: string | null };

export type AgentPriceReason = 'highSeason' | 'lowSeason' | 'holiday' | 'asked' | 'backToHousePrice' | 'writtenByHand' | 'same';

export interface AgentPriceProposal {
  houses: {
    propertyId: string;
    name: string;
    currency: string;
    /** One price for every channel: some receive it by themselves, the others are updated by hand. */
    channels: { name: string; receivesPrice: boolean; way: 'direct' | 'channelManager' | 'calendarOnly' }[];
    /** Nights in a row with the same prices; `to` is the last night. */
    changes: { from: string; to: string; nights: number; before: number; after: number; why: AgentPriceReason }[];
  }[];
}

export interface AgentQuestion {
  id: string;
  code: string;
  title: string;
  detail: string | null;
  deadline: string | null;
  options: AgentQuestionOption[];
  input: AgentQuestionInput | null;
  /** Whether the reader may answer: it needs the right to do by hand what the question is about, in that home. A server that does not say it leaves it to the right to work with the agents. */
  canAnswer?: boolean;
}

export interface AgentAssignee {
  name: string | null;
  isMe: boolean;
}

export interface AgentRunSummary {
  id: string;
  flowId: string;
  flowName: string;
  subject: { type: string; id: string; label: string } | null;
  status: AgentRunStatus;
  startedAt: string;
  endedAt: string | null;
  deadline: string | null;
  tokens: number;
  question: AgentQuestion | null;
  assignee: AgentAssignee | null;
}

export interface AgentRunStep {
  number: number;
  kind: AgentStepKind;
  actor: string | null;
  title: string;
  detail: string | null;
  outcome: AgentStepOutcome;
  at: string;
  proof: { kind: string; url: string }[];
}

export interface AgentRunDetail extends AgentRunSummary {
  goal: string;
  checks: { code: string; label: string; ok: boolean | null }[];
  steps: AgentRunStep[];
  version: number;
  canResume: boolean;
  canCancel: boolean;
}

export interface AgentOverview {
  questions: AgentRunSummary[];
  counts: { flows: number; runsToday: number; memoryToConfirm: number; suggestions: number };
}

export interface AgentWebhookTarget {
  id: string;
  host: string;
  confirmedAt: string | null;
  includesGuests: boolean;
  /** The yes to the data of the guests, on top of the one to the address: without it they are taken out of what leaves. */
  guestsConfirmedAt: string | null;
}

/** The secret is in this answer only: no other one ever carries it. */
export interface AgentWebhookSecret {
  secret: string;
}

export interface AgentOrgSettings {
  defaultAutonomy: AgentAutonomy;
  defaultMaxAmount: number;
  memoryEnabled: boolean;
  improvementsEnabled: boolean;
  suggestionsEnabled: boolean;
}

export interface AgentSettings extends AgentOrgSettings {
  credit: { used: number; included: number; agents: number; updates: number };
  webhookTargets: AgentWebhookTarget[];
}

/** Why the address is not there: not switched on by CasaZen, not set up yet, not allowed by the administrator. */
export type AgentAssistantReason = 'off' | 'not_configured' | 'org_off';

export interface AgentAssistantLink {
  available: boolean;
  url: string | null;
  canAct: boolean;
  allowed: boolean;
  canManage: boolean;
  reasonCode: AgentAssistantReason | null;
}

export interface AgentTestResult {
  cases: { label: string; outcome: 'ok' | 'ask' | 'fail'; detail: string | null }[];
  summary: { ok: number; ask: number; fail: number };
}

export interface AgentFlowFilters {
  status?: AgentFlowStatus;
  kind?: AgentStepKind;
  q?: string;
}

export interface AgentRunFilters {
  flowId?: string;
  status?: AgentRunStatus;
  subjectId?: string;
}

export interface CreateAgentFlow {
  name: string;
  goal: string;
  definition: AgentFlowDefinition;
  autonomy: AgentAutonomy;
  propertyIds: string[] | null;
}

export interface UpdateAgentFlow {
  name?: string;
  autonomy?: AgentAutonomy;
  maxAmount?: number | null;
  propertyIds?: string[] | null;
  ownerId?: string;
}

export interface CreateAgentFlowVersion {
  definition: AgentFlowDefinition;
  reason: string;
  baseVersion: number;
}

export interface AgentRunAnswer {
  waitId: string;
  option: string;
  value?: number | string;
  /** Only next to a no: CasaZen learns from it what to propose. */
  reason?: string;
}

/** A flow CasaZen already knows how to do: the list has only the ones this person can switch on. */
export interface AgentTemplate {
  key: string;
  name: string;
  description: string;
  kinds: AgentStepKind[];
  usesAi: boolean;
}

export type AgentRequestStatus = 'asking' | 'proposal' | 'match' | 'conflict' | 'notPossible' | 'testing' | 'ready' | 'done';
export type AgentRequestQuestionKind = 'choice' | 'text' | 'amount' | 'date' | 'property' | 'person' | 'file';

export interface AgentRequestState {
  id: string;
  status: AgentRequestStatus;
  messages: { from: 'you' | 'casazen'; text: string }[];
  question: {
    /** Another one for every question, even with the same words: an answer is taken only for the question it was given to. */
    id: string;
    text: string;
    kind: AgentRequestQuestionKind;
    options: { key: string; label: string; detail?: string | null }[];
    allowText: boolean;
  } | null;
  proposal: {
    name: string;
    goal: string;
    steps: { kind: AgentStepKind; title: string; detail: string | null }[];
    facts: { label: string; value: string }[];
    definition: AgentFlowDefinition;
  } | null;
  match: { flowId: string; name: string; before: string; after: string } | null;
  gap: { title: string; detail: string; alternative: string | null } | null;
  test: AgentTestResult | null;
  result: { kind: 'flow' | 'action' | 'navigation'; flowId?: string; url?: string; label: string } | null;
}

export interface AgentRequestInput {
  text: string;
  flowId?: string;
  context?: Record<string, string>;
}

export interface AgentRequestConfirm {
  choice: 'create' | 'modify' | 'separate' | 'cancel';
  autonomy?: AgentAutonomy;
}

export interface AgentMemoryItem {
  id: string;
  scope: string;
  subject: { type: string; id: string; label: string } | null;
  text: string;
  source: string;
  status: 'proposed' | 'active';
  createdAt: string;
  expiresAt: string | null;
  conflictsWith: string[];
  /** Who said it, when it is not only in the words of `source`. */
  authorName?: string | null;
  byReader?: boolean;
  /** The information already has its place in Impostazioni: it is changed there, not remembered twice. */
  setting?: { code: string; current: string | null; url: string } | null;
}

export interface AgentMemoryFilters {
  status?: AgentMemoryItem['status'];
  scope?: string;
  q?: string;
}

export interface AgentMemoryInput {
  scope: string;
  subjectType?: string;
  subjectId?: string;
  text: string;
  expiresAt?: string | null;
}

export interface AgentSuggestion {
  id: string;
  signature: string;
  title: string;
  detail: string;
  count: number;
  windowDays: number;
  kind: 'toaster' | 'popup' | 'inline';
  when: string;
  what: string;
  status: string;
}

export type AgentPortalAccessKind = 'password' | 'otpApp' | 'otpEmail' | 'otpSms' | 'assisted' | 'spidAutomatic';
export type AgentPortalStatus = 'draft' | 'testing' | 'connected' | 'blocked' | 'revoked';

export interface AgentPortalOperation {
  key: string;
  name: string;
  kind: 'read' | 'submit';
  period: 'none' | 'month' | 'quarter' | 'year';
  dueDay: number | null;
  inputs: string[];
  allowed: boolean;
}

export interface AgentPortalSite {
  key: string;
  name: string;
  /** Who gives the access: «Regione Lombardia». */
  office: string;
  country: string;
  /** ISTAT codes of the regions; empty for the whole country. */
  regions: string[];
  access: AgentPortalAccessKind[];
  operations: AgentPortalOperation[];
  verified: boolean;
  usable: boolean;
  canAskOffice: boolean;
}

export interface AgentPortalConsentText {
  version: string;
  text: string;
}

export interface AgentPortalSites {
  sites: AgentPortalSite[];
  spidProviders: { key: string; name: string; automatic: boolean }[];
  consents: { codes: AgentPortalConsentText; spid: AgentPortalConsentText };
  ready: boolean;
  spidReady: boolean;
}

export interface AgentPortalReport {
  at: string;
  found: { id: string; name: string }[];
  missing: { id: string; name: string }[];
  unknown: number;
  checks: { operation: string; name: string; period: string | null; ok: boolean; reason: string | null }[];
}

export interface AgentPortal {
  id: string;
  portalKey: string;
  portalName: string;
  label: string;
  propertyIds: string[] | null;
  accessKind: AgentPortalAccessKind;
  status: AgentPortalStatus;
  sessionExpiresAt: string | null;
  consentTextVersion: string | null;
  consentAt: string | null;
  lastCheckAt: string | null;
  lastErrorCode: string | null;
  lastErrorText: string | null;
  nextNeededAt: string | null;
  hasCredentials: boolean;
  hasOtpSecret: boolean;
  holder: AgentPerson | null;
  delegate: AgentPerson | null;
  spidProvider: string | null;
  /** Where a code can be sent for CasaZen to read it alone. */
  codeEmail: string | null;
  codePhone: string | null;
  codeExpiresAt: string | null;
  assistedExpiresAt: string | null;
  operations: AgentPortalOperation[];
  report: AgentPortalReport | null;
}

export interface AgentPortalAccess {
  id: string;
  kind: 'login' | 'code' | 'read' | 'download' | 'submit' | 'consent' | 'revoke';
  outcome: 'ok' | 'rejected' | 'failed' | 'needsPerson';
  reasonCode: string | null;
  text: string;
  at: string;
  runId: string | null;
  by: AgentPerson | null;
}

/** What is typed goes one way: no answer ever carries user names, passwords or keys back. */
export interface AgentPortalInput {
  portalKey?: string;
  label?: string;
  propertyIds?: string[];
  accessKind?: AgentPortalAccessKind;
  username?: string;
  password?: string;
  otpSecret?: string;
  allowedOperations?: string[];
  delegateUserId?: string;
  consentTextVersion?: string;
}

export interface AgentSpidConsentInput {
  consentTextVersion: string;
  isMine: boolean;
  provider: string;
  username: string;
  password: string;
}

export interface AgentPortalLetter {
  office: string;
  to: string | null;
  from: string;
  houses: number;
  subject: string;
  body: string;
  sent: boolean;
}

export interface AgentPortalPage {
  state: 'open' | 'signedIn' | 'ended';
  expiresAt: string | null;
  host: string | null;
}

/** One gesture on the picture of the page: a point is a fraction of its size. */
export type AgentPortalGesture =
  | { kind: 'pointer'; x: number; y: number }
  | { kind: 'scroll'; y: number }
  | { kind: 'type' | 'key'; value: string };
