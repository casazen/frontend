import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import { ListView } from '@/components/shared/list-view/list-view';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useListViewsScope } from '@/hooks/use-list-views-scope';
import { isDownloadable, reportsFor, type DownloadableReport, type ReportDefinition } from '@/features/reports/report-catalog';
import { ReportDownloadDialog } from '@/features/reports/report-download-dialog';
import { ReportsOverview } from '@/features/reports/overview/reports-overview';
import { useReportsList } from '@/features/reports/reports-list';

/**
 * The reports of short rent. First the overview (NF-96): occupancy, revenue, ADR and RevPAR with the trend and the same days one
 * year earlier, every number from the server. Below it the downloads (SR-10): nine fixed rows on the unified list. Three of them
 * are new and download a CSV from `GET /api/reports/*` (revenue and occupancy by property, bookings by channel); three are the
 * fiscal reports of today, asked with the same endpoints and the same download code as the fiscal reports page; three lead to the
 * page that already has them (Alloggiati Web, the payments statement, the tourist tax owed and paid). "Scarica" opens a dialog with the days and the format.
 *
 * The page is for who may read payments (`payment.read`: the route asks for it, the others find the reserved page of the shell),
 * because the reports hold aggregated money; the backend asks for the same permission on every read, whatever this page does.
 */
export function ReportsPage() {
  const { t } = useTranslation();
  const viewsScope = useListViewsScope();
  const { flags } = useFeatureFlags();
  const rows = useMemo(() => reportsFor(flags), [flags]);
  const [downloading, setDownloading] = useState<DownloadableReport | null>(null);

  const openDownload = useCallback((report: ReportDefinition) => {
    if (isDownloadable(report)) setDownloading(report);
  }, []);
  const closeDownload = useCallback(() => setDownloading(null), []);
  const list = useReportsList({ onDownload: openDownload });

  return (
    <AppShell>
      <div className="space-y-6" data-testid="reports-page">
        <PageHeader title={t('reports.title')} action={<a href="#report-downloads" className="inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4">{t('financeFlow.downloads')}</a>} />

        <ReportsOverview />

        <section id="report-downloads" tabIndex={-1} className="scroll-mt-24 space-y-3">
          <h2 className="text-lg font-semibold">{t('financeFlow.downloads')}</h2>
          <ListView list={list} rows={rows} viewsScope={viewsScope} testId="reports-list" />
        </section>

        <ReportDownloadDialog report={downloading} onClose={closeDownload} />
      </div>
    </AppShell>
  );
}
