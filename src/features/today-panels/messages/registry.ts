import { lazy } from 'react';
import type { PanelDef } from '../panel-registry';
import { threadKeyOf } from './thread-key';

const SHORT_RENT = 'short-rent';

export const messagePanels: readonly PanelDef[] = [
  {
    kind: 'reply',
    matches: (item) => threadKeyOf(item) !== null,
    allowed: ({ can }) => can(SHORT_RENT, 'booking.read') && can(SHORT_RENT, 'booking.write'),
    Panel: lazy(() => import('./reply-panel')),
    automation: 'replies',
  },
  {
    kind: 'approveReply',
    matches: ({ row }) => row.activityType === 'MessageToApprove' && row.source?.activity?.entityType === 'ApprovalQueueItem',
    allowed: ({ can }) => can(SHORT_RENT, 'approval.decide'),
    Panel: lazy(() => import('./approve-reply-panel')),
    automation: 'replies',
  },
  {
    kind: 'scheduledMessage',
    matches: ({ row, bookingId }) => bookingId !== null && row.activityType === 'ScheduledMessageIssue',
    allowed: ({ can, flags }) => flags.scheduledMessages && can(SHORT_RENT, 'booking.read') && can(SHORT_RENT, 'booking.write'),
    Panel: lazy(() => import('./scheduled-message-panel')),
  },
  {
    kind: 'bookingRequest',
    matches: ({ row, bookingId }) => bookingId !== null && row.taskType === 'RespondToRequest',
    allowed: ({ can }) => can(SHORT_RENT, 'booking.read') && can(SHORT_RENT, 'booking.write'),
    Panel: lazy(() => import('./booking-request-panel')),
    automation: 'requests',
  },
];
