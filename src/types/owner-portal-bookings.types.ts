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

export interface OwnerBookingList {
  from: string;
  to: string;
  countBy: OwnerBookingCountBy;
  currencies: OwnerBookingCurrency[];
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

export interface OwnerBookingNet {
  status: OwnerBookingNetStatus;
  currency?: string;
  lines: OwnerBookingNetLine[];
  net: number;
}
