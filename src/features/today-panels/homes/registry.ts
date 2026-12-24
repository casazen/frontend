import { lazy } from 'react';
import type { WorkItem } from '@/features/dashboard/lib/work-model';
import type { PanelDef } from '../panel-registry';

const isCleaningToAssign = ({ row, bookingId }: WorkItem) => bookingId !== null && (row.stayTask === 'cleaning' || row.activityType === 'CleaningDue');

export const homePanels: readonly PanelDef[] = [
  {
    kind: 'cleaning-assign',
    matches: isCleaningToAssign,
    allowed: ({ can, flags }) => flags.dashboardCleaningAssign && can('short-rent', 'servicerequest.write'),
    automation: 'cleaning',
    Panel: lazy(() => import('./cleaning-assign-panel')),
  },
  {
    kind: 'cleaning-move',
    matches: ({ row, bookingId }) => row.activityType === 'CleaningDateChanged' && bookingId !== null,
    allowed: ({ can }) => can('short-rent', 'servicerequest.write'),
    cta: 'panels.cleaning.move.cta',
    Panel: lazy(() => import('./cleaning-move-panel')),
  },
  {
    kind: 'final-amount',
    matches: ({ row }) => row.taskType === 'ConfirmFinalAmount' && Boolean(row.source?.todo?.serviceRequestId),
    allowed: ({ can }) => can('short-rent', 'servicerequest.write'),
    Panel: lazy(() => import('./final-amount-panel')),
  },
  {
    kind: 'cleaning-vat',
    matches: ({ row }) => row.activityType === 'CleaningVatToState',
    allowed: ({ can }) => can('short-rent', 'property.write'),
    Panel: lazy(() => import('./cleaning-vat-panel')),
  },
];
