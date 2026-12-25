import { getManifestEntry, hasEntryPermission, isEntryFeatureEnabled } from '@/config/route-manifest';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';

/** A result is read only by who can open its page: a read that is refused sends the whole app to the page of no access. */
export function useCanOpen(): (path: string) => boolean {
  const { hasPermission } = useWorkspace();
  const { flags } = useFeatureFlags();
  return (path) => {
    const entry = getManifestEntry(path);
    return Boolean(entry && hasEntryPermission(entry, hasPermission) && isEntryFeatureEnabled(entry, flags));
  };
}
