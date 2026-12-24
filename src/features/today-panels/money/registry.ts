import { lazy } from 'react';
import { isFeatureEnabled } from '@/config/feature-flags';
import type { PanelAccess, PanelDef } from '../panel-registry';

const DOCUMENTS_TO_ISSUE: readonly string[] = ['fiscal_document_to_issue', 'fiscal_document_credit_note_to_issue'];

const canIssue = ({ can, flags }: PanelAccess) =>
  isFeatureEnabled(flags, 'fiscalDocumentIssuance') && can('short-rent', 'property.read') && can('short-rent', 'payment.read') && can('short-rent', 'payment.write');

export const moneyPanels: readonly PanelDef[] = [
  {
    kind: 'collect-balance',
    matches: ({ row, bookingId }) => bookingId !== null && (row.taskType === 'CollectBalance' || row.stayTask === 'payment'),
    allowed: ({ can }) => can('short-rent', 'payment.write') && can('short-rent', 'booking.read'),
    automation: 'balances',
    Panel: lazy(() => import('./balance-panel')),
  },
  {
    kind: 'failed-payment',
    matches: ({ row, bookingId }) => bookingId !== null && row.taskType === 'ReviewFailedPayment',
    allowed: ({ can }) => can('short-rent', 'payment.write') && can('short-rent', 'payment.read'),
    Panel: lazy(() => import('./failed-payment-panel')),
  },
  {
    kind: 'issue-invoice',
    matches: ({ row }) => row.source?.activity?.action === 'ReviewFiscalDocument' && row.source.activity.entityType === 'FiscalDocument'
      && DOCUMENTS_TO_ISSUE.includes(row.source.activity.reason ?? ''),
    allowed: canIssue,
    Panel: lazy(() => import('./issue-invoice-panel')),
  },
  {
    kind: 'correct-invoice',
    matches: ({ row }) => row.source?.activity?.action === 'CorrectInvoice' && row.source.activity.entityType === 'FiscalDocument',
    allowed: (access) => canIssue(access) && isFeatureEnabled(access.flags, 'sdiSubmission') && access.can('short-rent', 'booking.write'),
    Panel: lazy(() => import('./correct-invoice-panel')),
  },
  {
    kind: 'self-billing',
    matches: ({ row }) => row.source?.activity?.action === 'ReviewSelfBilling',
    allowed: ({ flags }) => isFeatureEnabled(flags, 'fiscalDocumentIssuance'),
    Panel: lazy(() => import('./self-billing-panel')),
  },
  {
    kind: 'company-tenant',
    matches: ({ row }) => row.activityType === 'CompanyTenantDecision' && Boolean(row.source?.activity?.entityId),
    allowed: ({ flags }) => isFeatureEnabled(flags, 'taxReportingExports'),
    Panel: lazy(() => import('./company-tenant-panel')),
  },
];
