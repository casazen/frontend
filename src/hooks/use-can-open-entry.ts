import { useContext } from 'react';
import { getManifestEntry, isEntryAvailable } from '@/config/route-manifest';
import { WorkspaceContext } from '@/contexts/workspace-context';
import { useCommercialRouteAccess } from '@/hooks/use-commercial-profile';
import { useFeatureFlags } from '@/hooks/use-feature-flags';

// Same decision as the menu; outside a workspace (a page rendered alone in tests or embeds) nothing can be opened.
export function useCanOpenEntry(path: string): boolean {
  const workspace = useContext(WorkspaceContext);
  const { flags } = useFeatureFlags();
  const canOpenPath = useCommercialRouteAccess();
  const entry = getManifestEntry(path);
  if (!workspace || !entry || !workspace.contexts.some((context) => context.contextKey === entry.context)) return false;
  return isEntryAvailable(entry, workspace.hasPermission, flags, canOpenPath);
}
