export interface BookingMoneyLine {
  kind: 'Stay' | 'Cleaning' | 'TouristTax' | 'Extra';
  label: string;
  amount: number;
  payer: 'Guest' | 'Channel';
}

export interface BookingMoney {
  currency: string;
  total: number;
  collected: number;
  toCollect: number;
  toCollectFromGuest: number;
  toCollectFromChannel: number;
  collector: 'Host' | 'Channel' | 'Unknown';
  channelCommission: number | null;
  expectedPayout: { amount: number; expectedOn: string | null; source: 'Channel' | 'Stripe' | 'Host' } | null;
  lines: BookingMoneyLine[];
}

export const BOOKING_NOTE_AUDIENCES = ['Staff', 'Owner', 'Cleaning'] as const;
export type BookingNoteAudience = (typeof BOOKING_NOTE_AUDIENCES)[number];

export interface BookingNote {
  id: string;
  audience: BookingNoteAudience;
  text: string;
  authorName: string;
  createdAt: string;
  updatedAt: string | null;
  canEdit: boolean;
}

export type OwnerNetStatus = 'Estimate' | 'Final';

export interface OwnerNetLine {
  kind: 'Stay' | 'ChannelCommission' | 'Base' | 'AgencyCommission' | 'Costs' | 'Net';
  label: string;
  amount: number;
  subtotal?: boolean;
}

export interface BookingOwnerNet {
  status: OwnerNetStatus;
  currency: string;
  period: { year: number; month: number };
  owners: { ownerId: string; ownerName: string; sharePercent: number; lines: OwnerNetLine[]; net: number }[];
  net: number;
  issues: string[];
}
