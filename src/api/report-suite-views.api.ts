import type { ReportSuiteAnswer } from './report-suite.api';

export interface ReportMeasures {
  revenue: number;
  soldNights: number;
  availableNights: number;
  occupancyRate: number | null;
  adr: number | null;
  revPar: number | null;
  stays: number;
  unpricedStays: number;
}

export interface ReportMoneyBucket {
  from: string;
  to: string;
  daysLeft: number;
  revenue: number;
  previousRevenue: number | null;
  adr: number | null;
  previousAdr: number | null;
}

export interface ReportBooked {
  from: string;
  to: string;
  revenue: number;
  previous: number | null;
  estimated: boolean;
}

export interface ReportPropertyRow {
  id: string;
  name: string;
  revenue: number;
  previousRevenue: number | null;
  occupancyRate: number | null;
  adr: number | null;
  revPar: number | null;
  stays: number;
  rating: number | null;
}

export type ReportChannel = 'Airbnb' | 'BookingCom' | 'Direct' | 'Other';

export interface ReportChannelShare {
  channel: ReportChannel;
  revenue: number;
  share: number;
  previousShare: number | null;
}

export interface ReportWatch {
  below: { id: string; name: string; changePercent: number; occupancyRate: number | null; propertiesBelow: number } | null;
  isolated: { month: string; nights: number; longestGap: number } | null;
  overdue: { amount: number; bookings: number; days: number } | null;
}

export interface ReportOverviewAnswer extends ReportSuiteAnswer {
  overview: {
    current: ReportMeasures;
    previous: ReportMeasures | null;
    /** Null for who may not read the statements of the owners. */
    agencyShare: { amount: number | null; estimated: boolean } | null;
    previousAgencyShare: number | null;
    booked: ReportBooked;
    byMonth: boolean;
    buckets: ReportMoneyBucket[];
    channels: ReportChannelShare[];
    directGrowth: { points: number; commissionSaved: number | null } | null;
    properties: ReportPropertyRow[];
    watch: ReportWatch;
  };
}

export interface ReportStayAverages {
  stayValue: number | null;
  stayNights: number | null;
  leadDays: number | null;
  leadStays: number;
}

export interface ReportWeekPart {
  soldNights: number;
  availableNights: number;
  occupancyRate: number | null;
  adr: number | null;
  pointValue: number | null;
}

export interface ReportPickupRow {
  id: string;
  name: string;
  newNights: number;
  newRevenue: number;
  lostNights: number;
  lostRevenue: number;
  balance: number;
}

export interface ReportRevenueAnswer extends ReportSuiteAnswer {
  revenue: {
    current: ReportMeasures;
    previous: ReportMeasures | null;
    averages: ReportStayAverages;
    previousAverages: ReportStayAverages | null;
    lost: { revenue: number; stays: number };
    previousLost: { revenue: number; stays: number } | null;
    byMonth: boolean;
    buckets: ReportMoneyBucket[];
    properties: ReportPropertyRow[];
    booked: ReportBooked[];
    weekend: ReportWeekPart;
    weekdays: ReportWeekPart;
    pickup: { from: string; to: string; estimated: boolean; rows: ReportPickupRow[] };
  };
}

/** `Held` is a night taken by a calendar with no booking behind it; `NotYet` comes before the property was in CasaZen. */
export type ReportNight = 'Sold' | 'Held' | 'Free' | 'Isolated' | 'Closed' | 'NotYet';

export interface ReportNightsMonth {
  month: string;
  nights: number;
  free: number;
  isolated: number;
  closed: number;
  longestGap: number;
  rows: { id: string; name: string; nights: ReportNight[] }[];
}

export interface ReportOccupancyMeasures {
  soldNights: number;
  availableNights: number;
  occupancyRate: number | null;
}

export interface ReportOccupancyProperty {
  id: string;
  name: string;
  occupancyRate: number;
}

export interface ReportOccupancyAnswer extends ReportSuiteAnswer {
  occupancy: {
    current: ReportOccupancyMeasures;
    previous: ReportOccupancyMeasures | null;
    nextMonth: ReportNightsMonth;
    fullest: ReportOccupancyProperty | null;
    emptiest: ReportOccupancyProperty | null;
    byMonth: boolean;
    buckets: { from: string; to: string; daysLeft: number; occupancyRate: number | null; previousOccupancyRate: number | null }[];
    lengths: { from: number; to: number | null; stays: number }[];
  };
}

export interface ReportChannelRow {
  channel: ReportChannel;
  revenue: number;
  share: number;
  commission: number;
  net: number;
  netPerNight: number | null;
  cancellationRate: number | null;
  stays: number;
  estimatedStays: number;
  unknownStays: number;
}

export interface ReportChannelTotals {
  revenue: number;
  commission: number;
  net: number;
  directShare: number | null;
  cancellationRate: number | null;
  estimatedStays: number;
  unknownStays: number;
}

export type ReportChannelStatus = 'Active' | 'Late' | 'Failed' | 'Waiting';

export interface ReportChannelState {
  name: string;
  link: 'Calendar' | 'Manager' | 'Site';
  status: ReportChannelStatus;
  updatedAt: string | null;
  properties: number;
  toCheck: number;
}

export interface ReportChannelsAnswer extends ReportSuiteAnswer {
  channels: {
    current: ReportChannelTotals;
    previous: ReportChannelTotals | null;
    rows: ReportChannelRow[];
    shares: ReportChannelShare[];
    states: ReportChannelState[];
  };
}
