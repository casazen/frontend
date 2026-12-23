import { useContext, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';
import { tabLinkClass } from '@/components/ui/tab-styles';
import { getManifestEntry, isEntryAvailable } from '@/config/route-manifest';
import { WorkspaceContext } from '@/contexts/workspace-context';
import { useCommercialRouteAccess } from '@/hooks/use-commercial-profile';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { REPORT_VIEWS, reportViewPath, type ReportView } from './report-suite-views';

/** The views the person may open. The filters are in the address and every link keeps them. */
export function ReportViewTabs({ view: here }: { view: ReportView }) {
  const { t } = useTranslation();
  const { search } = useLocation();
  const { flags } = useFeatureFlags();
  const hasPermission = useContext(WorkspaceContext)?.hasPermission;
  const canOpenPath = useCommercialRouteAccess();
  const bar = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const active = bar.current?.querySelector<HTMLElement>('[aria-current="page"]');
    if (bar.current && active) bar.current.scrollLeft = active.offsetLeft - (bar.current.clientWidth - active.offsetWidth) / 2;
  }, [here]);

  const views = REPORT_VIEWS.filter((view) => {
    const entry = getManifestEntry(reportViewPath(view));
    return view === here || (entry !== undefined && isEntryAvailable(entry, hasPermission, flags, canOpenPath));
  });

  return (
    <nav aria-label={t('reportsSuite.viewsLabel')} className="border-b">
      <ul ref={bar} className="relative flex gap-0.5 overflow-x-auto [scrollbar-width:thin] pointer-coarse:[scrollbar-width:none]" data-testid="report-suite-views">
        {views.map((view) => (
          <li key={view} className="shrink-0">
            <Link to={{ pathname: reportViewPath(view), search }} aria-current={view === here ? 'page' : undefined} className={tabLinkClass(view === here)}>
              {t(`reportsSuite.views.${view}`)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
