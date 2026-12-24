import type { UserReference } from './settings-audit.types';

export const STAY_STEP_KEYS = ['payment', 'checkin', 'identity', 'alloggiati', 'accessCode', 'arrival', 'cleaning', 'departure'] as const;
export type StayStepKey = (typeof STAY_STEP_KEYS)[number];

export type StayStepState = 'Done' | 'YourTurn' | 'GuestTurn' | 'InProgress' | 'Waiting' | 'Blocked' | 'Scheduled' | 'NotRequired';
export type StayActor = 'Host' | 'Guest' | 'System' | 'Supplier';

export const STAY_TASK_TYPES = ['identity', 'extraRequest', 'checkin', 'alloggiati', 'payment', 'accessCode', 'cleaning', 'conflict'] as const;
export type StayTaskType = (typeof STAY_TASK_TYPES)[number];

export interface StayJourneyStep {
  key: StayStepKey;
  label: string;
  state: StayStepState;
  actor: StayActor | null;
  dueAt: string | null;
  text: string;
  /** The text as short as a chip, when the step has one. */
  shortText?: string | null;
  task: StayTaskType | null;
}

export interface StayJourney {
  bookingId: string;
  arrivalBlocked: boolean;
  blockedReason: 'identity' | 'checkin' | 'payment' | null;
  blockedThresholdHours: number;
  nextAction: { step: StayStepKey; actor: StayActor; dueAt: string | null; text: string } | null;
  pendingDecisions: number;
  steps: StayJourneyStep[];
}

export interface StayTask {
  id: string;
  type: StayTaskType;
  bookingId: string;
  bookingCode: string;
  guestName: string;
  propertyId: string;
  propertyName: string;
  propertyShortCode: string | null;
  arrival: string;
  dueAt: string | null;
  actor: 'Host' | 'Guest' | 'Supplier';
  arrivalBlocked: boolean;
  text: string;
  refId: string | null;
  canDecide: boolean;
}

export type StayTaskWho = 'me' | 'guest' | 'all';

export interface StayTaskList {
  from: string;
  to: string;
  counts: { all: number; me: number; guest: number; byType: Partial<Record<StayTaskType, number>> };
  days: { day: string; tasks: StayTask[] }[];
}

export interface StayTaskQuery {
  from?: string;
  to?: string;
  who?: StayTaskWho;
  type?: StayTaskType[];
  propertyId?: string;
}

export interface StayGuestReminders {
  sevenDaysBefore: boolean;
  twoDaysBefore: boolean;
  arrivalDayAt10: boolean;
}

export interface StayJourneySettings {
  blockedThresholdHours: number;
  allowedThresholds: number[];
  steps: { key: StayStepKey; enabled: boolean; optional: boolean; module: string | null; available: boolean }[];
  guestReminders: StayGuestReminders;
  updatedAt: string | null;
  updatedBy?: UserReference | null;
}

export interface StayJourneySettingsUpdate {
  blockedThresholdHours: number;
  disabledSteps: StayStepKey[];
  guestReminders: StayGuestReminders;
}
