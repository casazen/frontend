import { lazy, useContext, type ComponentType } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { getManifestEntry, hasEntryPermission } from '@/config/route-manifest';
import { WorkspaceContext } from '@/contexts/workspace-context';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { reportViewPath, type ReportView } from './report-suite-views';

const VIEWS: Record<ReportView, () => Promise<{ default: ComponentType }>> = {
  overview: async () => ({ default: (await import('./overview-view')).OverviewView }),
  revenue: async () => ({ default: (await import('./revenue-view')).RevenueView }),
  occupancy: async () => ({ default: (await import('./occupancy-view')).OccupancyView }),
  channels: async () => ({ default: (await import('./channels-view')).ChannelsView }),
  margins: async () => ({ default: (await import('./margins-view')).MarginsView }),
  collections: async () => ({ default: (await import('./collections-view')).CollectionsView }),
  guests: async () => ({ default: (await import('./guests-view')).GuestsView }),
  operations: async () => ({ default: (await import('./operations-view')).OperationsView }),
  owners: async () => ({ default: (await import('./owners-view')).OwnersView }),
  files: async () => ({ default: (await import('./files-view')).FilesView }),
};

/** An address that Report and the page of before share: the flag chooses which of the two answers. */
export function reportSuiteOr(view: ReportView, Before: ComponentType): ComponentType {
  const View = lazy(VIEWS[view]);
  return function ReportSuiteOr() {
    const { flags } = useFeatureFlags();
    return flags.reportsSuite ? <View /> : <Before />;
  };
}

/** An address of before whose content is now a view of Report. Who may not open that view keeps the page of before. */
export function movedToReportSuite(view: ReportView, Before: ComponentType): ComponentType {
  return function MovedToReportSuite() {
    const { flags } = useFeatureFlags();
    const { search } = useLocation();
    const hasPermission = useContext(WorkspaceContext)?.hasPermission;
    const entry = getManifestEntry(reportViewPath(view));
    return flags.reportsSuite && entry && hasEntryPermission(entry, hasPermission)
      ? <Navigate to={{ pathname: entry.path, search }} replace />
      : <Before />;
  };
}
