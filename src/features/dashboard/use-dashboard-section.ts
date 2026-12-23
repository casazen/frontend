import { ListChecks } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { PageHeaderAction } from '@/components/layout/page-header-actions';
import { getNavMatchEntries, getNavSection, type NavCountKey, type RouteManifestEntry } from '@/config/route-manifest';
import { useCommercialRouteAccess } from '@/hooks/use-commercial-profile';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useNavCounts, type NavCounts } from '@/hooks/use-nav-counts';
import { useWorkspace } from '@/hooks/use-workspace';
import { getNavLabel, getNavTabLabel } from '@/lib/nav-labels';
import { usePendingApprovals } from '@/queries/approvalQueue';
import type { WorkLink } from './components/work-list';

function onePagePerCounter(entries: readonly RouteManifestEntry[]): (RouteManifestEntry & { navCount: NavCountKey })[] {
  const seen = new Set<NavCountKey>();
  return entries.filter((entry): entry is RouteManifestEntry & { navCount: NavCountKey } => {
    // The list of the Cruscotto is itself the counter of «Da fare».
    if (!entry.navCount || entry.navCount === 'activities' || seen.has(entry.navCount)) return false;
    seen.add(entry.navCount);
    return true;
  });
}

/** The other pages of the section of the Cruscotto, offered in the menu of the header instead of as tabs. */
export function useSectionPages(enabled: boolean): PageHeaderAction[] {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  const { flags } = useFeatureFlags();
  const canOpenPath = useCommercialRouteAccess();
  if (!enabled) return [];
  return getNavSection('/app/short-rent', hasPermission, flags, canOpenPath).slice(1)
    .map((page) => ({ label: getNavTabLabel(page, t), icon: ListChecks, to: page.path }));
}

/** Every page of the menu whose counter says that something waits there. It reads the manifest, so a new page with a counter shows up by itself. */
export function useWaitingPages(): WorkLink[] {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  const { flags } = useFeatureFlags();
  const canOpenPath = useCommercialRouteAccess();
  const counted = onePagePerCounter([
    ...getNavMatchEntries('short-rent', hasPermission, flags, canOpenPath),
    ...getNavMatchEntries('account', hasPermission, flags, canOpenPath),
  ]);
  const navCounts = useNavCounts(counted);
  const approvals = usePendingApprovals(counted.some((page) => page.navCount === 'approvals'), true);
  const counts: NavCounts = { ...navCounts, approvals: Array.isArray(approvals.data) ? approvals.data.length : 0 };
  return counted.flatMap((page) => {
    const count = counts[page.navCount] ?? 0;
    return count > 0 ? [{ to: page.path, label: `${page.navParent ? getNavTabLabel(page, t) : getNavLabel(page, t)} · ${count}` }] : [];
  });
}
