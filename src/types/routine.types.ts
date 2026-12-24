
export type RoutineEventType =
  | 'BookingNew'
  | 'BookingConfirmed'
  | 'BookingModified'
  | 'BookingCanceled'
  | 'BeforeCheckin'
  | 'AfterCheckin'
  | 'BeforeCheckout'
  | 'AfterCheckout'
  | 'CheckinOccurred'
  | 'CheckoutOccurred'
  | 'OnlineCheckinCompleted'
  | 'IdVerificationCompleted'
  | 'AlloggiatiReceiptArrived'
  | 'GuestMessageReceived'
  | 'ReviewReceived'
  | 'PaymentSucceeded'
  | 'PaymentFailed'
  | 'ActivityCompleted'
  | 'StayChangeRequested'
  | 'SupplierJobAgreed'
  | 'SupplierJobDeclined'
  | 'SupplierQuoteReceived'
  | 'CleaningOverdue'
  | 'ExtraRequested'
  | 'LateCheckoutConfirmed'
  | 'WeeklyRecurrence';

export type RoutineActionType =
  | 'MessageToGuest'
  | 'NotifyOwner'
  | 'NotifyStaff'
  | 'NotifyTeam'
  | 'CreateActivity'
  | 'SendAccessCode'
  | 'RequestReview'
  | 'AddTag'
  | 'Wait'
  | 'CreateCleaningRequest'
  | 'ApplyStayChange';

export type StayChangeKind = 'Extend' | 'Shorten' | 'Move' | 'Guests';

export interface RoutineEventConfig {
  days?: number;
  hours?: number;
}

export type RoutineActionConfig = Record<string, unknown>;

export interface RoutineAction {
  type: RoutineActionType;
  config?: RoutineActionConfig;
}

export type RoutineConditionField = 'propertyId' | 'channel' | 'stayDuration' | 'guestCount' | 'bookingLeadTime';

export type RoutineConditionOperator = 'equals' | 'notEquals' | 'in' | 'notIn' | 'greaterThan' | 'lessThan' | 'between';

type RoutineConditionValue = string | number | string[] | number[];

export interface RoutineConditionRule {
  fieldId: RoutineConditionField;
  operator: RoutineConditionOperator;
  value: RoutineConditionValue;
}

interface RoutineConditionGroup {
  operator: 'AND' | 'OR';
  rules: RoutineConditionRule[];
}

export interface RoutineCondition {
  version: string;
  groups: RoutineConditionGroup[];
}

export interface Routine {
  agentObjective?: string | null;
  id: string;
  orgId: string;
  name: string;
  eventType: RoutineEventType;
  eventConfig: string;
  conditionJson: string;
  actionsJson: string;
  testMode: boolean;
  active: boolean;
}

/** The steps read in the words of the host; null for what they do not say. */
export interface RoutineDraft {
  eventType: RoutineEventType | null;
  days: number | null;
  waitDays?: number | null;
  action: RoutineActionType | null;
  minNights: number | null;
  minGuests: number | null;
  directOnly: boolean;
}

export type RoutineProposalOutcome = 'Proposal' | 'Question' | 'Impossible' | 'Recurring' | 'Unclear';
export type RecurringWorkAutomation = 'Cleaning' | 'Replies' | 'Alloggiati' | 'GuestDocuments' | 'OwnerDocuments';

export interface RoutineTurn {
  from: 'host' | 'casazen';
  text: string;
}

export interface ProposedAction {
  type: RoutineActionType;
  text: string | null;
  dueInDays: number | null;
  days: number | null;
  hours: number | null;
  tag: string | null;
  body: string | null;
  language: string | null;
  kinds?: StayChangeKind[] | null;
  maxExtraNights?: number | null;
  maxPriceDrop?: number | null;
}

export interface ProposedRoutine {
  name: string;
  summary: string;
  eventType: RoutineEventType;
  days: number | null;
  hours: number | null;
  propertyId: string | null;
  propertyName: string | null;
  channels: string[];
  minNights: number | null;
  maxNights: number | null;
  minGuests: number | null;
  maxGuests: number | null;
  actions: ProposedAction[];
  /** What the host asked for and the routine does not do. */
  notCovered: string | null;
  /** How many days the online check-in link of the message lasts, when it may expire before the arrival. */
  checkInLinkDays: number | null;
}

export interface RecurringWork {
  activityType: string;
  count: number;
  automation: RecurringWorkAutomation | null;
}

export interface RoutineProposal {
  outcome: RoutineProposalOutcome;
  message: string | null;
  reason: string | null;
  options: string[];
  routine: ProposedRoutine | null;
  recurring: RecurringWork[];
}

export interface CreateRoutineDto {
  agentObjective?: string | null;
  name: string;
  eventType: RoutineEventType;
  eventConfig?: RoutineEventConfig;
  condition?: RoutineCondition | Record<string, never>;
  actions: RoutineAction[];
  testMode?: boolean;
  active?: boolean;
}

export interface UpdateRoutineDto {
  agentObjective?: string | null;
  name?: string;
  eventType?: RoutineEventType;
  eventConfig?: RoutineEventConfig;
  condition?: RoutineCondition | Record<string, never>;
  actions?: RoutineAction[];
  testMode?: boolean;
  active?: boolean;
}

export interface RoutineExecution {
  id: string;
  orgId: string;
  routineId: string;
  eventId: string;
  startedAt: string;
  completedAt?: string | null;
  outcome: string;
  resumeAt?: string | null;
  resultJson: string;
}

export type RoutineActionOutcome = 'done' | 'simulated' | 'blocked' | 'skipped' | 'failed' | 'waiting';

export interface RoutineExecutionActionResult {
  index: number;
  type: RoutineActionType;
  outcome: RoutineActionOutcome;
  code?: string;
}

export interface RoutineExecutionResult {
  actions: RoutineExecutionActionResult[];
  code?: string;
}

export interface RoutineSimulatedCleaning {
  kind: 'Supplier';
  name: string | null;
  trustedSupplier: boolean;
  scheduledStartUtc: string;
  timeZone: string;
  durationMinutes: number;
  priceCents: number | null;
  currency: string;
  supplierMustAccept: boolean;
  backupSuppliers: boolean;
  mustAcceptCode?: string | null;
}

interface RoutineSimulatedAction {
  index: number;
  type: RoutineActionType;
  config?: RoutineActionConfig;
  wouldBlock: boolean;
  code?: string | null;
  cleaning?: RoutineSimulatedCleaning | null;
}

export interface RoutineSimulationResult {
  routineId: string;
  routineName: string;
  conditionsMatched: boolean;
  wouldExecute: boolean;
  actions: RoutineSimulatedAction[];
  code?: string | null;
  testMode?: boolean;
  active?: boolean;
}

export interface RoutineActionCatalogItem {
  type: RoutineActionType;
  available: boolean;
  code: string | null;
}

export interface RoutineLibraryTemplate {
  agentObjective: string;
  name: string;
  description: string;
  eventType: RoutineEventType;
  eventConfig?: RoutineEventConfig;
  condition?: RoutineCondition;
  actions: RoutineAction[];
}
