import { useCallback, useMemo, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { PAYMENTS_PATH } from '@/features/payments/lib/payment-list';
import { useTranslation } from 'react-i18next';
import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import { ListView } from '@/components/shared/list-view/list-view';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useListViewsScope } from '@/hooks/use-list-views-scope';
import { isDownloadable, reportsFor, type DownloadableReport, type ReportDefinition } from '@/features/reports/report-catalog';
import { ReportDownloadDialog } from '@/features/reports/report-download-dialog';
import { ReportsOverview } from '@/features/reports/overview/reports-overview';
import { ReportMonth } from '@/features/reports/overview/report-month';
import { useReportsList } from '@/features/reports/reports-list';
import { RevenueAnalysis } from '@/features/payments/revenue-page';
import { REPORTS_PATH, ReportsPills } from '@/features/reports/reports-pills';

function ReportDownloads() {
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
    <>
      <ListView list={list} rows={rows} viewsScope={viewsScope} testId="reports-list" />
      <ReportDownloadDialog report={downloading} onClose={closeDownload} />
    </>
  );
}

function BackToPayments() {
  const { t } = useTranslation();
  return (
    <Link to={PAYMENTS_PATH} className="inline-flex min-h-11 items-center gap-2 text-sm font-medium underline underline-offset-4">
      <ArrowLeft aria-hidden="true" className="size-4" />
      {t('revenue.backToPayments')}
    </Link>
  );
}

/**
 * The reports of short rent. With the unified navigation Report is an entry of Contabilità: the page is «Il mese» (the cards of the
 * month, the revenue by week and the essential numbers, which left the Cruscotto), the view «Ricavi» (the analysis of the revenue and
 * the overview) is `ReportRevenuePage`, and the downloads are their own view, `ReportDownloadsPage`; without it, as it was. First the overview (NF-96): occupancy, revenue, ADR and RevPAR with the trend and the same days one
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
  const { flags } = useFeatureFlags();

  if (flags.unifiedNavigation) {
    return (
      <AppShell>
        <div className="space-y-6" data-testid="reports-page">
          <PageHeader title={t('reports.title')} description={t('reports.revenueDescription')} action={<BackToPayments />} />
          <ReportsPills />
          <ReportMonth />
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-6" data-testid="reports-page">
        <PageHeader title={t('reports.title')} action={<a href="#report-downloads" className="inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4">{t('financeFlow.downloads')}</a>} />

        <ReportsOverview />

        <section id="report-downloads" tabIndex={-1} className="scroll-mt-24 space-y-3">
          <h2 className="text-lg font-semibold">{t('financeFlow.downloads')}</h2>
          <ReportDownloads />
        </section>
      </div>
    </AppShell>
  );
}

export function ReportDownloadsPage() {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  if (!flags.unifiedNavigation) return <Navigate to={`${REPORTS_PATH}#report-downloads`} replace />;

  return (
    <AppShell>
      <div className="space-y-6" data-testid="report-downloads-page">
        <PageHeader title={t('financeFlow.downloads')} crumbs="auto" action={<BackToPayments />} />
        <ReportsPills />
        <ReportDownloads />
      </div>
    </AppShell>
  );
}

export function ReportRevenuePage() {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  if (!flags.unifiedNavigation) return <Navigate to={REPORTS_PATH} replace />;

  return (
    <AppShell>
      <div className="space-y-6" data-testid="report-revenue-page">
        <PageHeader title={t('reports.title')} description={t('reports.revenueDescription')} action={<BackToPayments />} />
        <ReportsPills />
        <RevenueAnalysis />
        <ReportsOverview />
      </div>
    </AppShell>
  );
}
