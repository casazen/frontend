export const GUEST_EXTRA_REQUEST_TABS = ['todo', 'pay', 'done', 'closed'] as const;

export type GuestExtraRequestTab = (typeof GUEST_EXTRA_REQUEST_TABS)[number];

export type GuestExtraRequestStatus = 'Requested' | 'ReadyToPay' | 'CapturePending' | 'Paid' | 'Fulfilled' | 'Declined' | 'Cancelled';

export type GuestExtraClosedReason = 'Declined' | 'GuestCancelled' | 'PaymentLapsed' | 'NotDecided';

export const GUEST_EXTRA_DECLINE_REASONS = ['Date', 'NotReady', 'Other'] as const;

export type GuestExtraDeclineReason = (typeof GUEST_EXTRA_DECLINE_REASONS)[number];

export interface GuestExtraRequest {
  id: string;
  bookingId: string;
  bookingCode: string;
  propertyId: string;
  propertyName: string;
  guestName: string;
  guestFirstName: string;
  checkIn: string;
  checkOut: string;
  guests: number;
  name: string;
  calendar: 'EarlyCheckIn' | 'LateCheckOut' | null;
  quantity: number;
  unitAmount: number;
  amount: number;
  currency: string;
  status: GuestExtraRequestStatus;
  tab: GuestExtraRequestTab;
  closedReason: GuestExtraClosedReason | null;
  createdAt: string;
  serviceStartsAt: string | null;
  standardTime: string | null;
  approvedAt: string | null;
  paymentDueAt: string | null;
  paymentRemindersSent: number;
  agreedTime: string | null;
  needsTime: boolean;
  guestNote: string | null;
  declineReason: GuestExtraDeclineReason | null;
  declineMessage: string | null;
  canWithdraw: boolean;
  paidAt: string | null;
  closedAt: string | null;
  propertyCity: string | null;
  hostRemindedAt: string | null;
}

export type GuestExtraRequestCounts = Record<GuestExtraRequestTab, number>;

export interface GuestExtraRequestList {
  items: GuestExtraRequest[];
  counts: GuestExtraRequestCounts;
}

export interface DeclineGuestExtraRequest {
  reason: GuestExtraDeclineReason;
  message?: string;
}
