import { useTranslation } from 'react-i18next';
import { channelCostsFileName, reportChannelCostsApi } from '@/api/report-channel-costs.api';
import type { ReportSuiteFrame } from '@/api/report-suite.api';
import { ChannelCostsTable } from '@/features/reports/channel-costs/channel-costs-table';
import { CostSummaryLine } from '@/features/reports/channel-costs/cost-summary-line';
import { reportView } from '@/features/reports/money-reports/money-model';
import { ReportExportButtons } from '@/features/reports/money-reports/report-export-buttons';
import { ReportNotReady } from '@/features/reports/money-reports/report-not-ready';
import { useChannelCostsReport } from '@/queries/use-report-channel-costs';
import { useReportFilters } from './report-filters';
import { ReportCard } from './report-parts';

/** What the channels reported stay by stay, with its files: the page of before, on the days and the currency of the report. */
export function ReportChannelCosts({ frame }: { frame: ReportSuiteFrame }) {
  const { t } = useTranslation();
  const { query } = useReportFilters();
  const chosen = query?.propertyIds ?? [];
  const asked = chosen.length <= 1;
  const propertyId = chosen[0] ?? '';
  const days = frame.period;
  const { currency } = frame;
  const costs = useChannelCostsReport(days, propertyId, asked, currency);
  const view = reportView(costs);

  return (
    <ReportCard title={t('reportsSuite.channels.costs')} description={t('reportsSuite.channels.costsNote')} testId="card-channel-costs">
      {!asked ? <p className="text-sm text-(--stone-700)">{t('reportsSuite.channels.costsOneProperty')}</p> : (
        <div className="space-y-4">
          <ReportExportButtons
            requestKey={`${days.from}|${days.to}|${propertyId}|${currency}`}
            disabled={view.kind !== 'ready'}
            fetchFile={(format) => (format === 'xlsx' ? reportChannelCostsApi.downloadXlsx(days, propertyId, currency) : reportChannelCostsApi.downloadCsv(days, propertyId, currency))}
            fileName={(format) => channelCostsFileName(days, format)}
            testId="channel-costs-export"
          />
          {view.kind !== 'ready' ? (
            <ReportNotReady view={view} errorTitle={t('reports.channelCosts.error')} onRetry={() => void costs.refetch()} testId="channel-costs" />
          ) : view.data.rows.length === 0 ? (
            <p className="text-sm text-(--stone-700)">{t('reports.channelCosts.empty')}</p>
          ) : (
            <>
              <CostSummaryLine rows={view.data.rows} currency={view.data.currency} />
              <ChannelCostsTable report={view.data} />
            </>
          )}
        </div>
      )}
    </ReportCard>
  );
}
