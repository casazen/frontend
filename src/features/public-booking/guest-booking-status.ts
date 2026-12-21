import type { TFunction } from 'i18next';
import type { GuestBookingStatus } from '@/types';

const STATUS_LABEL_KEYS: Record<GuestBookingStatus, string> = {
  Confirmed: 'publicBooking.guestBookings.status.Confirmed',
  AwaitingPayment: 'publicBooking.guestBookings.status.AwaitingPayment',
  PaymentProcessing: 'publicBooking.guestBookings.status.PaymentProcessing',
  PaymentFailed: 'publicBooking.guestBookings.status.PaymentFailed',
  AwaitingGuestEmail: 'publicBooking.guestBookings.status.AwaitingGuestEmail',
  AwaitingHostApproval: 'publicBooking.guestBookings.status.AwaitingHostApproval',
  Expired: 'publicBooking.guestBookings.status.Expired',
  Declined: 'publicBooking.guestBookings.status.Declined',
  DatesUnavailable: 'publicBooking.guestBookings.status.DatesUnavailable',
  Cancelled: 'publicBooking.guestBookings.status.Cancelled',
  StayInProgress: 'publicBooking.guestBookings.status.StayInProgress',
  StayCompleted: 'publicBooking.guestBookings.status.StayCompleted',
};

const STATUS_DESCRIPTION_KEYS: Record<GuestBookingStatus, string | [string, string]> = {
  Confirmed: 'publicBooking.guestBookings.statusDescription.Confirmed',
  AwaitingPayment: [
    'publicBooking.guestBookings.statusDescription.AwaitingPayment',
    'publicBooking.guestBookings.statusDescription.AwaitingPaymentNoTime',
  ],
  PaymentProcessing: 'publicBooking.guestBookings.statusDescription.PaymentProcessing',
  PaymentFailed: [
    'publicBooking.guestBookings.statusDescription.PaymentFailed',
    'publicBooking.guestBookings.statusDescription.PaymentFailedNoTime',
  ],
  AwaitingGuestEmail: [
    'publicBooking.guestBookings.statusDescription.AwaitingGuestEmail',
    'publicBooking.guestBookings.statusDescription.AwaitingGuestEmailNoTime',
  ],
  AwaitingHostApproval: [
    'publicBooking.guestBookings.statusDescription.AwaitingHostApproval',
    'publicBooking.guestBookings.statusDescription.AwaitingHostApprovalNoTime',
  ],
  Expired: 'publicBooking.guestBookings.statusDescription.Expired',
  Declined: 'publicBooking.guestBookings.statusDescription.Declined',
  DatesUnavailable: 'publicBooking.guestBookings.statusDescription.DatesUnavailable',
  Cancelled: 'publicBooking.guestBookings.statusDescription.Cancelled',
  StayInProgress: 'publicBooking.guestBookings.statusDescription.StayInProgress',
  StayCompleted: 'publicBooking.guestBookings.statusDescription.StayCompleted',
};

export function describeGuestBookingStatus(status: GuestBookingStatus, deadline: string | null, t: TFunction) {
  const keys = STATUS_DESCRIPTION_KEYS[status];
  const description = Array.isArray(keys)
    ? deadline
      ? t(keys[0], { time: deadline })
      : t(keys[1])
    : t(keys);
  return { label: t(STATUS_LABEL_KEYS[status]), description };
}
