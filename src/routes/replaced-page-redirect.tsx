import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { isEntryReplaced, type RouteManifestEntry } from '@/config/route-manifest';
import { useFeatureFlags } from '@/hooks/use-feature-flags';

/**
 * The address of a page another one took over. It comes before the guard of the old page: the new one has its own permissions, so a
 * link in an email also works for who could not open the old page. What the link asked for goes along, in the address and in the state.
 */
export function ReplacedPageRedirect({ entry, children }: { entry: RouteManifestEntry; children: ReactNode }) {
  const { search, hash, state } = useLocation();
  const { flags } = useFeatureFlags();
  if (!entry.replacedBy || !isEntryReplaced(entry, flags)) return <>{children}</>;
  return <Navigate to={{ pathname: entry.replacedBy.path, search, hash }} state={state as unknown} replace />;
}
