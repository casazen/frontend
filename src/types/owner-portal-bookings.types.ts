/**
 * `GET api/owner-portal/bookings` (flags `AgencyTier` and `OwnerBookingNet`): the stays in the owner's properties with the net of each.
 * NO member here is a guest's data (ADR-011-R3): a stay is its property, its days, its channel and its booking code.
 */
export type OwnerBookingCountBy = 'arrival' | 'departure' | 'nights';
export type OwnerBookingNetStatus = 'Estimate' | 'Final';

export interface OwnerBookingRow {
  bookingRef: string;
  propertyId: string;
  propertyName: string;
  propertyShortCode?: string | null;
  arrival: string;
  departure: string;
  nights: number;
  nightsInPeriod: number;
  channel: string;
  stay: number;
  channelCommission: number;
  agencyCommission: number;
  costs: number;
  net: number;
  status: OwnerBookingNetStatus;
}

export interface OwnerBookingTotals {
  stay: number;
  channelCommission: number;
  agencyCommission: number;
  costs: number;
  net: number;
  nights: number;
}

export interface OwnerBookingCurrency {
  currency: string;
  rows: OwnerBookingRow[];
  totals: OwnerBookingTotals;
}

export interface OwnerOwnStayRow {
  stayId: string;
  propertyId: string;
  propertyName: string;
  propertyShortCode?: string | null;
  arrival: string;
  departure: string;
  nights: number;
  nightsInPeriod: number;
}

export interface OwnerBookingList {
  from: string;
  to: string;
  countBy: OwnerBookingCountBy;
  currencies: OwnerBookingCurrency[];
  ownStays?: OwnerOwnStayRow[];
}

export interface OwnerBookingQuery {
  from: string;
  to: string;
  countBy: OwnerBookingCountBy;
  propertyId?: string;
}

export interface OwnerBookingNetLine {
  kind: 'Stay' | 'ChannelCommission' | 'Base' | 'AgencyCommission' | 'Costs' | 'Net';
  label: string;
  amount: number;
  subtotal?: boolean;
}

export interface OwnerBookingNetWithholding {
  applies: boolean;
  ratePercent?: number | null;
  withheldByPortal: boolean;
}

export interface OwnerBookingNet {
  status: OwnerBookingNetStatus;
  currency?: string;
  lines: OwnerBookingNetLine[];
  net: number;
  withholding?: OwnerBookingNetWithholding | null;
}

export interface OwnerSummaryLastStatement {
  statementId: string;
  agencyId: string;
  agencyName: string;
  year: number;
  month: number;
  net: number;
  paid: boolean;
  paidOn?: string | null;
  paidAmount?: number | null;
}

export interface OwnerSummaryCurrency {
  currency: string;
  yearNet: number;
  yearNetEstimate: number;
  lastStatement?: OwnerSummaryLastStatement | null;
  nextPayoutEstimate?: { year: number; month: number; net: number } | null;
}

export interface OwnerSummaryNights {
  monthBooked: number;
  monthOwnStays: number;
  monthAvailable: number;
  monthOccupancy: number;
  yearBooked: number;
  yearOwnStays: number;
}

export interface OwnerSummaryProperty {
  propertyId: string;
  agencyId: string;
  name: string;
  shortCode?: string | null;
  city?: string | null;
  currency: string;
  monthBooked: number;
  monthOwnStays: number;
  monthOccupancy: number;
  monthNet: number;
  isFinal: boolean;
}

/** `GET api/owner-portal/summary` (flag `OwnerPortalLayout`): amounts per currency, never added across currencies; no guest data. */
export interface OwnerPortalSummary {
  year: number;
  month: number;
  currencies: OwnerSummaryCurrency[];
  nights: OwnerSummaryNights;
  properties: OwnerSummaryProperty[];
}
