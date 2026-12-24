export interface BookingCleaningState {
  serviceRequestId: string;
  status: string;
  supplierOrgId: string;
  supplierName: string | null;
}

export interface BookingCleaningCandidate {
  supplierOrgId: string;
  name: string;
  own: boolean;
  isDefault: boolean;
  /** What was agreed for this property; null when nothing was, and then no price is shown. */
  agreedPriceCents?: number | null;
  /** At the time asked; null when it cannot be told. */
  free?: boolean | null;
  freeFrom?: string | null;
}

/** Candidates come default first, then the organization's own suppliers, then by name. */
export interface BookingCleaningOptions {
  bookingId: string;
  propertyId: string;
  checkOutDate: string;
  cleaning: BookingCleaningState | null;
  candidates: BookingCleaningCandidate[];
  /** Times are on the clock of the property, without an offset: `2026-12-22T11:00:00`. */
  suggestedStart?: string | null;
  durationMinutes?: number | null;
  currency?: string | null;
}

export type BookingCleaningOutcome = 'created' | 'unchanged' | 'reassigned';

export interface BookingCleaningAssignment {
  outcome: BookingCleaningOutcome;
  cleaning: BookingCleaningState;
}

export interface BookingCleaningDetails {
  start?: string;
  notes?: string;
}

export interface BookingCleaningSchedule {
  bookingId: string;
  propertyId: string;
  cleaning: BookingCleaningState;
  currentStart: string | null;
  suggestedStart: string;
  checkInDate: string;
  checkOutDate: string;
  durationMinutes: number;
  canMove: boolean;
  supplierFree: boolean;
}

export interface BookingCleaningMove {
  outcome: 'moved' | 'unchanged';
  cleaning: BookingCleaningState;
  start: string;
}

export interface BookingCleaningSelfPlan {
  activityId: string;
  start: string;
}
