import type { ComponentType } from 'react';
import type { AutomationKind } from '@/features/automation/automation-model';
import type { FeatureFlags } from '@/config/feature-flags';
import type { PermissionPredicate } from '@/config/route-manifest';
import type { WorkItem } from '@/features/dashboard/lib/work-model';
import { guestPanels } from './guests/registry';
import { homePanels } from './homes/registry';
import { lawPanels } from './law/registry';
import { listingPanels } from './listings/registry';
import { messagePanels } from './messages/registry';
import { moneyPanels } from './money/registry';
import { ownerPanels } from './owners/registry';

export interface PanelAccess {
  can: PermissionPredicate;
  flags: FeatureFlags;
}

export interface PanelDef {
  kind: string;
  matches: (item: WorkItem) => boolean;
  /** Without it the card keeps the button that leads to the page. */
  allowed?: (access: PanelAccess, item: WorkItem) => boolean;
  /** `lazy(() => import(…))`: a panel is read only when its card is opened. */
  Panel: ComponentType<{ item: WorkItem }>;
  /** Key of the words of the button on the card, when they differ from the ones the card already has. */
  cta?: string;
  /** Never for identity, personal data, taxes and fiscal documents. */
  automation?: AutomationKind;
}

const PANELS: readonly PanelDef[] = [
  ...guestPanels, ...lawPanels, ...messagePanels, ...homePanels, ...moneyPanels, ...listingPanels, ...ownerPanels,
];

export function panelOf(item: WorkItem, access: PanelAccess): PanelDef | undefined {
  return PANELS.find((panel) => panel.matches(item) && (panel.allowed?.(access, item) ?? true));
}
