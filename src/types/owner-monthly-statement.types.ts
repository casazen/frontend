export type OwnerMonthlyChannel = 'Airbnb' | 'BookingCom' | 'Direct' | 'Other';

export type OwnerMonthlyNetStatus = 'Estimate' | 'Final';

export const OWNER_MONTHLY_LINE_KINDS = ['Intervention', 'Cleaning', 'FlatFee', 'Charge', 'Expense', 'AgencyVat', 'Correction', 'Other'] as const;

export type OwnerMonthlyLineKind = (typeof OWNER_MONTHLY_LINE_KINDS)[number];

export const OWNER_TRANSFER_STATES = ['Recorded', 'Scheduled', 'Sent', 'Paid'] as const;

export type OwnerTransferState = (typeof OWNER_TRANSFER_STATES)[number];

export interface OwnerMonthlyNights {
  booked: number;
  ownStays: number;
  available: number;
  occupancy: number;
}

export interface OwnerMonthlyBooking {
  bookingRef: string;
  arrival: string;
  departure: string;
  nights: number;
  channel: OwnerMonthlyChannel | string;
  currency: string;
  stay: number;
  channelCommission: number;
  agencyCommission: number;
  costs: number;
  net: number;
}

export interface OwnerMonthlyLine {
  date: string;
  kind: OwnerMonthlyLineKind | string;
  label: string;
  currency: string;
  amount: number;
  reference: string | null;
  description: string | null;
}

export interface OwnerMonthlyPropertyTotals {
  currency: string;
  stay: number;
  channelCommission: number;
  agencyCommission: number;
  costs: number;
  expenses: number;
  ownerNet: number;
}

export interface OwnerMonthlyProperty {
  propertyId: string;
  name: string;
  shortCode: string | null;
  nights: OwnerMonthlyNights;
  bookings: OwnerMonthlyBooking[];
  expenses: OwnerMonthlyLine[];
  totals: OwnerMonthlyPropertyTotals[];
}

export interface OwnerMonthlyOwnStay {
  stayId: string;
  propertyId: string;
  propertyName: string;
  propertyShortCode: string | null;
  arrival: string;
  departure: string;
  nights: number;
  nightsInPeriod: number;
}

export interface OwnerMonthlyTotals {
  currency: string;
  stay: number;
  channelCommission: number;
  agencyCommission: number;
  costs: number;
  expenses: number;
  adjustments: number;
  ownerNet: number;
  withholding: number;
}

export interface OwnerMonthlyTransfer {
  payoutId: string;
  paidOn: string;
  executionDate: string | null;
  state: OwnerTransferState;
  currency: string;
  gross: number;
  withholding: number;
  net: number;
  reference: string | null;
}

export interface OwnerMonthlyAmount {
  currency: string;
  amount: number;
}

export interface OwnerMonthlyStatement {
  ownerId: string;
  ownerName: string;
  year: number;
  month: number;
  status: OwnerMonthlyNetStatus;
  nights: OwnerMonthlyNights;
  properties: OwnerMonthlyProperty[];
  ownStays: OwnerMonthlyOwnStay[];
  ownerLines: OwnerMonthlyLine[];
  totals: OwnerMonthlyTotals[];
  transfers: OwnerMonthlyTransfer[];
  saldo: OwnerMonthlyAmount[];
}

export interface OwnerPortalMonthlyStatement {
  agencyId: string;
  agencyName: string;
  statement: OwnerMonthlyStatement;
}

export interface OwnerPortalMonthlyStatements {
  year: number;
  month: number;
  statements: OwnerPortalMonthlyStatement[];
}

export interface OwnerPayoutScheduleRow {
  payoutId: string;
  ownerId: string;
  ownerName: string;
  date: string;
  paidOn: string;
  executionDate: string | null;
  state: OwnerTransferState;
  upcoming: boolean;
  statementYear: number;
  statementMonth: number;
  currency: string;
  gross: number;
  withholding: number;
  net: number;
  reference: string | null;
  slipNumber: number | null;
}

export interface OwnerPayoutScheduleTotals {
  currency: string;
  upcoming: number;
  past: number;
  upcomingCount: number;
  pastCount: number;
}

export interface OwnerPayoutSchedule {
  from: string;
  to: string;
  today: string;
  rows: OwnerPayoutScheduleRow[];
  totals: OwnerPayoutScheduleTotals[];
}

export interface OwnerPayoutScheduleQuery {
  from: string;
  to: string;
  ownerId?: string;
}

export interface OwnerPropertyBalance {
  ownerId: string;
  ownerName: string;
  propertyId: string | null;
  propertyName: string | null;
  currency: string;
  balance: number;
}
