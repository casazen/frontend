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
}

/** Candidates come default first, then the organization's own suppliers, then by name. */
export interface BookingCleaningOptions {
  bookingId: string;
  propertyId: string;
  checkOutDate: string;
  cleaning: BookingCleaningState | null;
  candidates: BookingCleaningCandidate[];
}

export type BookingCleaningOutcome = 'created' | 'unchanged' | 'reassigned';

export interface BookingCleaningAssignment {
  outcome: BookingCleaningOutcome;
  cleaning: BookingCleaningState;
}
