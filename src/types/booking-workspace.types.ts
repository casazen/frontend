import type { BookingPaymentLink } from './booking.types';
import type { AlloggiatiRecordField, StayGuestDataSource } from './alloggiati.types';
import type { DocumentType } from './guest.types';
import type { StayGuestType } from './public-checkin.types';

export interface BookingMoneyCharge {
  id: string;
  name: string;
  amount: number;
  inPrice: boolean;
  settled: boolean;
  addedByHost: boolean;
  settledAt: string | null;
  settledWith: 'Card' | 'Cash' | 'BankTransfer' | null;
  creditedOn?: string | null;
  agreedTime: string | null;
  agreedCalendar: 'None' | 'EarlyCheckIn' | 'LateCheckOut' | null;
}

export interface BookingMoneyTax {
  taxedGuests: number;
  exemptGuests: number;
  nights: number;
  ratePerNight: number | null;
  paidAtProperty: boolean;
  collectedAt: string | null;
}

export interface BookingMoneyLine {
  kind: 'Stay' | 'Cleaning' | 'TouristTax' | 'Extra';
  label: string;
  amount: number;
  payer: 'Guest' | 'Channel';
  /** Absent on an older backend; null when the state cannot be told. */
  fiscalDocument?: 'Issued' | 'ToIssue' | 'NotRequired' | null;
  fiscalDocumentNumber?: string | null;
  nights?: number | null;
  pricePerNight?: number | null;
  /** Null when the line is paid with the booking as a whole; otherwise whether the guest already paid it on its own. */
  settled?: boolean | null;
  charge?: BookingMoneyCharge | null;
  tax?: BookingMoneyTax | null;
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
  /** Absent, like the rest below, on an older backend. */
  channelShare?: number;
  guestShare?: number;
  channelCommissionPercent?: number | null;
  /** What the portal keeps for the card payment: only when it says the net it will pay out. */
  channelPaymentFee?: number | null;
  /** What the card payments of the guest in CasaZen cost: charged, fee and what is left. */
  cardCost?: { base: number; fee: number; net: number } | null;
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
  /** The line holds costs an operator charged to the owner by hand: `adjustments` lists them. */
  manual?: boolean;
}

/** A cost charged by hand to the owner for this stay; a pending one is listed with its amount but stays out of the net until approved. */
export interface OwnerNetAdjustment {
  chargeId: string;
  description: string;
  amount: number;
  status: 'Pending' | 'Approved' | 'Cancelled';
  counted: boolean;
  authorName: string | null;
  editedAt: string;
}

/** One cost of the mandate behind the `Costs` line, without the ones charged by hand. `description` names an `Other`. */
export interface OwnerNetCost {
  kind: 'Cleaning' | 'Linen' | 'PaymentFee' | 'Other';
  description: string | null;
  amount: number;
}

/** What the transfer withholds, from the tax settings of the owner. The amounts are absent or null while they cannot be told: the monthly statement has them. */
export interface OwnerNetWithholding {
  applies: boolean;
  ratePercent: number | null;
  withheldByPortal: boolean;
  baseAmount?: number | null;
  amount?: number | null;
  netAfter?: number | null;
}

export interface BookingOwnerNet {
  status: OwnerNetStatus;
  currency: string;
  period: { year: number; month: number };
  owners: {
    ownerId: string;
    ownerName: string;
    sharePercent: number;
    lines: OwnerNetLine[];
    net: number;
    adjustments?: OwnerNetAdjustment[];
    agencyRule?: { percent: number; netOfChannel: boolean; includesCleaning: boolean } | null;
    withholding?: OwnerNetWithholding | null;
    /** Absent on an older backend. */
    costs?: OwnerNetCost[];
  }[];
  net: number;
  issues: string[];
}

export type GuestSlotStatus = 'Empty' | 'ToComplete' | 'DocumentToVerify' | 'Complete';

/** One expected guest of the stay (`GET /bookings/{id}/guest-slots`): an empty slot has only its position and status. */
export interface BookingGuestSlot {
  position: number;
  status: GuestSlotStatus;
  age: 'Unknown' | 'Adult' | 'Minor';
  type: StayGuestType | null;
  firstName: string | null;
  lastName: string | null;
  dateOfBirth: string | null;
  citizenship: string | null;
  documentType: DocumentType | null;
  /** The number with only its last characters visible: the full number never travels in this read. */
  documentNumberMasked: string | null;
  documentExpiresOn: string | null;
  dataSource: StayGuestDataSource | null;
  missingFields: AlloggiatiRecordField[];
}

export interface BookingGuestSlots {
  expected: number;
  saved: number;
  complete: number;
  slots: BookingGuestSlot[];
}

/** `GET /bookings/{id}/move-targets`: the other units the stay could go to on the same dates, each with why it cannot when it cannot. */
export interface BookingMoveOptions {
  bookingId: string;
  propertyId: string;
  movable: boolean;
  refusal: string | null;
  targets: { propertyId: string; name: string; available: boolean; refusal: string | null }[];
}

export interface BookingMoved {
  bookingId: string;
  fromPropertyId: string;
  toPropertyId: string;
  movedAt: string;
  openServiceRequests: number;
}

/** `POST /bookings/{id}/payment-link/remind`: the guest gets the link again, and not before `nextAllowedAt` a second time. */
export interface BookingPaymentReminder {
  remindedAt: string;
  nextAllowedAt: string;
  link: BookingPaymentLink;
}
