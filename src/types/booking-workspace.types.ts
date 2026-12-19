import type { BookingPaymentLink } from './booking.types';
import type { AlloggiatiRecordField, StayGuestDataSource } from './alloggiati.types';
import type { DocumentType } from './guest.types';
import type { StayGuestType } from './public-checkin.types';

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
