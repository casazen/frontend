import { useCallback, useContext } from 'react';
import { movedPagePath } from '@/config/unified-navigation';
import { WorkspaceContext } from '@/contexts/workspace-context';
import { useFeatureFlags } from './use-feature-flags';

/**
 * Where the pages of the owners, of the month-end close and of the issued invoices are for this user: in Affitti brevi with the
 * unified navigation, for who works there; in Amministrazione otherwise. `pathOf` turns their address in Amministrazione into the
 * right one, and leaves any other address alone.
 */
export function useMovedPagePath() {
  const { flags, isLoading } = useFeatureFlags();
  const workspace = useContext(WorkspaceContext);
  const moved = flags.unifiedNavigation === true && (workspace?.contexts ?? []).some((context) => context.contextKey === 'short-rent');
  const pathOf = useCallback((path: string) => movedPagePath(path, moved), [moved]);
  return { moved, ready: !isLoading && workspace?.isReady !== false, pathOf };
}
