import type { StayStepState } from './stay-journey.types';

export const CHECKIN_QUEUE_FILTERS = ['toVerify', 'awaitingGuest', 'ready', 'closed'] as const;
export type CheckinQueueFilter = (typeof CHECKIN_QUEUE_FILTERS)[number];

export interface CheckinQueueStep {
  key: 'checkin' | 'identity' | 'alloggiati' | 'accessCode';
  label: string;
  state: StayStepState;
  text: string;
}

export interface CheckinQueueItem {
  bookingId: string;
  bookingCode: string;
  guestName: string;
  guestsExpected: number;
  guestsCompleted: number;
  propertyId: string;
  propertyName: string;
  propertyShortCode: string | null;
  arrival: string;
  departure: string;
  arrivalAt: string | null;
  decideBy: string | null;
  arrivalBlocked: boolean;
  steps: CheckinQueueStep[];
  nextReminderAt: string | null;
  lastReminderAt: string | null;
  timezone?: string;
  caseKind?: 'Verification' | 'ManualApproval' | 'PhotoRequested' | null;
  caseReason?: { code: string; text: string } | null;
}

export interface CheckinQueue {
  counts: Record<CheckinQueueFilter, number>;
  items: CheckinQueueItem[];
  page: number;
  pageSize: number;
  totalCount: number;
}
