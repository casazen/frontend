import { useContext } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getManifestEntry, hasEntryPermission, isEntryFeatureEnabled } from '@/config/route-manifest';
import { WorkspaceContext } from '@/contexts/workspace-context';
import { useCommercialRouteAccess } from '@/hooks/use-commercial-profile';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { cn } from '@/lib/utils';

export const REPORTS_PATH = '/app/short-rent/reports';
export const REPORT_DOWNLOADS_PATH = `${REPORTS_PATH}/downloads`;
export const REPORT_REVENUE_PATH = `${REPORTS_PATH}/revenue`;

// Occupancy, channels and reviews are pills of the design with no board yet: they come when it draws them.
const PILLS: readonly { path: string; labelKey: string }[] = [
  { path: REPORTS_PATH, labelKey: 'reports.pills.month' },
  { path: REPORT_REVENUE_PATH, labelKey: 'reports.pills.revenue' },
  { path: `${REPORTS_PATH}/collections`, labelKey: 'reports.collections.title' },
  { path: `${REPORTS_PATH}/channel-costs`, labelKey: 'reports.channelCosts.title' },
  { path: '/app/short-rent/fiscal/reports', labelKey: 'fiscal.reports.title' },
  { path: REPORT_DOWNLOADS_PATH, labelKey: 'financeFlow.downloads' },
];


export function ReportsPills() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const { flags } = useFeatureFlags();
  const hasPermission = useContext(WorkspaceContext)?.hasPermission;
  const canOpenPath = useCommercialRouteAccess();
  if (!flags.unifiedNavigation) return null;

  const here = pathname.replace(/\/+$/, '');
  // As in the menu, a view the plan does not include is not offered: «Il mese» comes with every plan, the others with their module.
  const pills = PILLS.filter(({ path }) => {
    const entry = getManifestEntry(path);
    return entry !== undefined && hasEntryPermission(entry, hasPermission) && isEntryFeatureEnabled(entry, flags) && canOpenPath(path);
  });
  if (pills.length < 2) return null;

  return (
    <nav aria-label={t('reports.pills.label')} data-testid="reports-pills">
      <ul role="list" className="flex max-w-full gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
        {pills.map(({ path, labelKey }) => {
          const active = here === path;
          return (
            <li key={path} className="shrink-0">
              <Link
                to={path}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'inline-flex min-h-9 items-center whitespace-nowrap rounded-full border px-3 text-sm font-medium transition-colors pointer-coarse:min-h-11',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  active ? 'border-primary bg-primary-soft font-semibold text-foreground' : 'border-border text-foreground/75 hover:bg-muted hover:text-foreground',
                )}
              >
                {t(labelKey)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
