export type ObligationArea = 'Italy' | 'Ticino' | 'Switzerland';
export type ObligationState = 'NotRequired' | 'NothingDue' | 'Compliant' | 'InProgress' | 'ToDo' | 'Problem' | 'NotActive';

export interface ObligationStatus {
  state: ObligationState;
  count: number;
  reason: string | null;
  period: string | null;
  dueAt: string | null;
}

export interface PropertyObligations {
  propertyId: string;
  propertyName: string;
  shortCode: string | null;
  city: string;
  area: ObligationArea;
  police: ObligationStatus;
  istat: ObligationStatus;
  touristTax: ObligationStatus;
  cinCode: string | null;
  /** Null where the CIN does not exist (Switzerland). */
  cinStatus: 'Valid' | 'Missing' | 'Invalid' | null;
}
