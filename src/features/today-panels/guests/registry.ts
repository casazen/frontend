import { lazy } from 'react';
import { isFeatureEnabled } from '@/config/feature-flags';
import type { PanelDef } from '../panel-registry';

const SHORT_RENT = 'short-rent';

export const guestPanels: readonly PanelDef[] = [
  {
    kind: 'identity',
    matches: ({ row, bookingId }) => bookingId !== null
      && (row.stayTask === 'identity' || row.taskType === 'IdentityVerification' || row.activityType === 'IdentityVerification'),
    allowed: ({ can, flags }, { row }) => isFeatureEnabled(flags, 'identityOperatorWorkbench') && can(SHORT_RENT, 'verification.decision')
      && row.source?.stayTask?.canDecide !== false,
    Panel: lazy(() => import('./identity-panel')),
  },
  {
    kind: 'checkInLink',
    matches: ({ row, bookingId }) => bookingId !== null && row.activityType === 'CheckInLinkToSend',
    allowed: ({ can }) => can(SHORT_RENT, 'booking.write'),
    Panel: lazy(() => import('./check-in-link-panel')),
    automation: 'guestDocuments',
  },
  {
    kind: 'checkIn',
    matches: ({ row, bookingId }) => bookingId !== null
      && (row.stayTask === 'checkin' || row.taskType === 'CompleteGuestCheckIn' || row.activityType === 'CheckInPending'),
    allowed: ({ can }) => can(SHORT_RENT, 'booking.write') && can(SHORT_RENT, 'alloggiati.submit'),
    Panel: lazy(() => import('./check-in-panel')),
    automation: 'guestDocuments',
  },
  {
    kind: 'checkOut',
    matches: ({ row, bookingId }) => bookingId !== null && (row.taskType === 'CheckOut' || row.activityType === 'CheckOutPending'),
    allowed: ({ can }) => can(SHORT_RENT, 'booking.write'),
    Panel: lazy(() => import('./check-out-panel')),
  },
  {
    kind: 'propertyReady',
    matches: ({ row, bookingId }) => bookingId !== null && row.taskType === 'ConfirmPropertyReady',
    allowed: ({ can }) => can(SHORT_RENT, 'booking.write'),
    Panel: lazy(() => import('./property-ready-panel')),
  },
  {
    kind: 'extraRequest',
    matches: ({ row }) => row.stayTask === 'extraRequest' && Boolean(row.source?.stayTask?.refId),
    allowed: ({ can }, { row }) => can(SHORT_RENT, 'booking.write') && row.source?.stayTask?.canDecide !== false,
    Panel: lazy(() => import('./extra-request-panel')),
  },
  {
    kind: 'specialRequest',
    matches: ({ row, bookingId }) => bookingId !== null && row.activityType === 'BookingSpecialRequest',
    allowed: ({ can }) => can(SHORT_RENT, 'booking.write'),
    Panel: lazy(() => import('./special-request-panel')),
  },
  {
    kind: 'accessCode',
    matches: ({ row, bookingId }) => bookingId !== null && row.stayTask === 'accessCode',
    allowed: ({ can }, { row }) => can(SHORT_RENT, 'booking.write') && row.source?.stayTask?.canDecide !== false,
    Panel: lazy(() => import('./access-code-panel')),
  },
  {
    kind: 'dataCopy',
    matches: ({ row, bookingId }) => bookingId !== null && row.activityType === 'GuestDataCopyRequested',
    allowed: ({ can, flags }) => flags.guestPortal && can(SHORT_RENT, 'guest.read') && can(SHORT_RENT, 'guest.manage'),
    Panel: lazy(() => import('./data-copy-panel')),
  },
  {
    kind: 'dataErasure',
    matches: ({ row, bookingId }) => bookingId !== null && row.activityType === 'GuestDataErasureRequested',
    allowed: ({ can, flags }) => flags.guestPortal && can(SHORT_RENT, 'guest.read') && can(SHORT_RENT, 'guest.manage'),
    Panel: lazy(() => import('./data-erasure-panel')),
  },
];
