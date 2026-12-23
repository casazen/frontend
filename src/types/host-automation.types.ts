export const HOST_AUTOMATION_KINDS = ['Balances', 'GuestDocuments', 'OwnerDocuments', 'BookingRequests'] as const;
export type HostAutomationKind = (typeof HOST_AUTOMATION_KINDS)[number];
export type HostAutomationMode = 'Automatic' | 'Prepare' | 'Trial';
export type RequestCondition = 'AllChecks' | 'FreeDates' | 'Any';

export interface HostAutomationSettings {
  enabled: boolean;
  mode: HostAutomationMode;
  daysBefore: number;
  condition: RequestCondition;
  /** Empty: every property of the organization. */
  propertyIds: string[];
  /** Empty: every owner. */
  ownerIds: string[];
}

export interface HostAutomation extends HostAutomationSettings {
  kind: HostAutomationKind;
  available: boolean;
}

export type HostAutomationOutcome = 'Running' | 'Sent' | 'Prepared' | 'Accepted' | 'LeftToHost' | 'Skipped' | 'Failed' | 'Trial';

export interface HostAutomationCase {
  subjectId: string;
  subject: string;
  propertyName: string | null;
  arrival: string | null;
  departure: string | null;
  would: boolean;
  /** The day it would have acted, in the time zone of the property. */
  on: string | null;
  code: string;
  amount: number | null;
  currency: string | null;
  rating: number | null;
}

export interface HostAutomationRunResult {
  outcome: HostAutomationOutcome;
  code: string;
}

export interface HostAutomationProposal {
  runId: string;
  kind: HostAutomationKind;
  subjectId: string;
  bookingId: string | null;
  propertyId: string | null;
  recommended: boolean;
  code: string;
  reasons: string[];
  /** The reply that was written, or the message for the owner; empty when there is none. */
  text: string;
  /** What is still to be paid now, for a balance. */
  amount: number | null;
  currency: string | null;
  createdAt: string;
}

/** Work CasaZen already wrote about: it stays off the list until that day. */
export interface HostAutomationFollowUp {
  kind: HostAutomationKind;
  subjectId: string;
  until: string;
}

export interface HostAutomationHistoryItem {
  kind: HostAutomationKind;
  outcome: HostAutomationOutcome;
  code: string;
  subject: string | null;
  propertyName: string | null;
  at: string;
}

export type WorkKind = 'Cleaning' | 'Reply' | 'PoliceReport' | 'Balance' | 'GuestDocuments' | 'OwnerDocument' | 'BookingRequest' | 'Identity' | 'Other';

export interface WorkLogSummary {
  today: { people: number; casaZen: number };
  lastMonth: { kind: WorkKind; count: number }[];
}
