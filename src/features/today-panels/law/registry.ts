import { lazy } from 'react';
import type { WorkItem } from '@/features/dashboard/lib/work-model';
import { dayOf, monthOf } from '@/features/todo/lib/todo-model';
import type { PanelDef } from '../panel-registry';

const SHORT_RENT = 'short-rent';

const actionOf = ({ row }: WorkItem) => row.source?.activity?.action;
const entityOf = ({ row }: WorkItem) => row.source?.activity?.entityType ?? '';
const isReceipt = ({ row }: WorkItem) => row.taskType === 'UploadAlloggiatiReceipt' || row.activityType === 'ReceiptToRetrieve';

export const lawPanels: readonly PanelDef[] = [
  {
    kind: 'receipt',
    matches: (item) => Boolean(item.bookingId) && isReceipt(item),
    allowed: ({ can }, { stay }) => can(SHORT_RENT, 'alloggiati.submit') && stay !== undefined,
    Panel: lazy(() => import('./receipt-panel')),
  },
  {
    kind: 'alloggiati',
    matches: (item) => Boolean(item.bookingId) && !isReceipt(item) && (item.row.stayTask === 'alloggiati'
      || ['SendAlloggiati', 'ResolveAlloggiatiFailure', 'SendAlloggiatiManually'].includes(item.row.taskType ?? '')
      || item.row.activityType === 'AlloggiatiDeadline'),
    allowed: ({ can }, { row }) => can(SHORT_RENT, 'alloggiati.submit') && row.source?.stayTask?.canDecide !== false,
    Panel: lazy(() => import('./alloggiati-panel')),
    automation: 'alloggiati',
  },
  {
    kind: 'istatProof',
    matches: (item) => item.propertyId !== null && actionOf(item) === 'UploadIstatProof' && monthOf(entityOf(item)) !== null,
    allowed: ({ can }) => can(SHORT_RENT, 'alloggiati.submit'),
    Panel: lazy(() => import('./istat-proof-panel')),
  },
  {
    kind: 'taxDeclaration',
    matches: (item) => item.propertyId !== null && actionOf(item) === 'DeclareTouristTax' && monthOf(entityOf(item)) !== null,
    allowed: ({ can }) => can(SHORT_RENT, 'alloggiati.submit') && can(SHORT_RENT, 'payment.read') && can(SHORT_RENT, 'payment.write'),
    Panel: lazy(() => import('./tax-declaration-panel')),
  },
  {
    kind: 'taxRate',
    matches: (item) => item.propertyId !== null && actionOf(item) === 'EnterMunicipalityTaxRate',
    allowed: ({ can }) => can(SHORT_RENT, 'property.write'),
    Panel: lazy(() => import('./tax-rate-panel')),
  },
  {
    kind: 'taxRefund',
    matches: ({ row, bookingId }) => bookingId !== null && row.activityType === 'TouristTaxRefundDue',
    allowed: ({ can }) => can(SHORT_RENT, 'payment.read') && can(SHORT_RENT, 'payment.write'),
    Panel: lazy(() => import('./tax-refund-panel')),
  },
  {
    kind: 'ticino',
    matches: (item) => item.propertyId !== null && actionOf(item) === 'NotifyTicinoPolice' && dayOf(entityOf(item)) !== null,
    allowed: ({ can }) => can(SHORT_RENT, 'alloggiati.submit') && can(SHORT_RENT, 'guest.read'),
    Panel: lazy(() => import('./ticino-panel')),
  },
  {
    kind: 'autoSend',
    matches: (item) => item.propertyId !== null && actionOf(item) === 'ActivateOctorateSend',
    allowed: ({ can }) => can(SHORT_RENT, 'property.write'),
    Panel: lazy(() => import('./auto-send-panel')),
  },
  {
    kind: 'credentials',
    matches: (item) => item.propertyId !== null && actionOf(item) === 'RenewPoliceCredentials',
    allowed: ({ can }) => can(SHORT_RENT, 'property.write'),
    Panel: lazy(() => import('./credentials-panel')),
  },
];
