import { lazy } from 'react';
import { isFeatureEnabled } from '@/config/feature-flags';
import type { PanelDef } from '../panel-registry';

/** Who may do this work is the organization administrator. No permission of the short rents says it, so each panel asks for it. */
export const renewDocumentPanel: PanelDef = {
  kind: 'renew-owner-document',
  matches: ({ row }) => row.source?.activity?.action === 'RenewOwnerDocument' && Boolean(row.source.activity.entityId),
  allowed: ({ flags }) => isFeatureEnabled(flags, 'agencyTier'),
  automation: 'ownerDocuments',
  Panel: lazy(() => import('./renew-document-panel')),
};

export const ownerPanels: readonly PanelDef[] = [
  renewDocumentPanel,
  {
    kind: 'statement-notice',
    matches: ({ row }) => row.activityType === 'OwnerStatementNoticeFailed' && Boolean(row.source?.activity?.entityId),
    allowed: ({ flags }) => isFeatureEnabled(flags, 'agencyTier'),
    Panel: lazy(() => import('./statement-notice-panel')),
  },
  {
    kind: 'owner-stay',
    matches: ({ row }) => row.source?.activity?.action === 'ReviewOwnerStay' && Boolean(row.source.activity.entityId),
    allowed: ({ flags }) => isFeatureEnabled(flags, 'agencyTier'),
    Panel: lazy(() => import('./owner-stay-panel')),
  },
  {
    kind: 'owner-issuer',
    matches: ({ row }) => row.source?.activity?.action === 'ReviewFiscalDocument' && row.source.activity.entityType === 'PropertyOwner',
    allowed: ({ flags }) => isFeatureEnabled(flags, 'fiscalDocumentIssuance') && isFeatureEnabled(flags, 'agencyTier'),
    Panel: lazy(() => import('./owner-issuer-panel')),
  },
];
