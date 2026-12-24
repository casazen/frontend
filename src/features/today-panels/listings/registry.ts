import { lazy } from 'react';
import type { PermissionPredicate } from '@/config/route-manifest';
import type { PanelDef } from '../panel-registry';

const canEditHomes = ({ can }: { can: PermissionPredicate }) => can('short-rent', 'property.write');
const canChangeStays = ({ can }: { can: PermissionPredicate }) => can('short-rent', 'booking.write') && can('short-rent', 'booking.read');

export const listingPanels: readonly PanelDef[] = [
  {
    kind: 'fix-listing',
    matches: ({ row, propertyId }) => Boolean(propertyId) && row.activityType === 'PublicationError' && row.source?.activity?.entityType === 'ListingChannelState',
    allowed: canEditHomes,
    Panel: lazy(() => import('./fix-listing-panel')),
  },
  {
    kind: 'imported-home',
    matches: ({ row, propertyId }) => Boolean(propertyId) && row.source?.activity?.action === 'ReviewImportedProperty',
    allowed: canEditHomes,
    Panel: lazy(() => import('./imported-home-panel')),
  },
  {
    kind: 'home-cin',
    matches: ({ row }) => row.taskType === 'ActivateProperty' && Boolean(row.source?.todo?.propertyId)
      && (row.source?.todo?.missing ?? []).some((missing) => missing.code.startsWith('activation_cin')),
    allowed: canEditHomes,
    Panel: lazy(() => import('./home-cin-panel')),
  },
  {
    kind: 'activate-home',
    matches: ({ row, propertyId }) => Boolean(propertyId) && (row.taskType === 'ActivateProperty' || row.source?.activity?.action === 'CheckImportedListing'),
    allowed: canEditHomes,
    Panel: lazy(() => import('./activate-home-panel')),
  },
  {
    kind: 'channel-setup',
    matches: ({ row }) => row.source?.activity?.action === 'ResumeWizard' && row.source.activity.entityType === 'OnboardingPanelStep',
    allowed: canEditHomes,
    Panel: lazy(() => import('./channel-setup-panel')),
  },
  {
    kind: 'reconnect-channels',
    matches: ({ row }) => row.source?.activity?.action === 'ReconnectChannel',
    allowed: canEditHomes,
    Panel: lazy(() => import('./reconnect-channels-panel')),
  },
  {
    kind: 'match-listing',
    matches: ({ row }) => row.source?.activity?.action === 'ConfirmChannelMapping',
    allowed: canEditHomes,
    Panel: lazy(() => import('./match-listing-panel')),
  },
  {
    kind: 'stuck-calendar',
    matches: ({ row }) => Boolean(row.source?.feed),
    allowed: canEditHomes,
    Panel: lazy(() => import('./stuck-calendar-panel')),
  },
  {
    kind: 'same-nights',
    matches: ({ row, bookingId }) => Boolean(row.conflictBookingId ?? bookingId)
      && (row.taskType === 'ResolveCalendarConflict' || row.stayTask === 'conflict' || row.activityType === 'BookingOverlap'),
    allowed: canChangeStays,
    Panel: lazy(() => import('./same-nights-panel')),
  },
  {
    kind: 'two-versions',
    matches: ({ row, bookingId }) => bookingId !== null && row.activityType === 'BookingSyncConflict',
    allowed: canChangeStays,
    Panel: lazy(() => import('./two-versions-panel')),
  },
];
