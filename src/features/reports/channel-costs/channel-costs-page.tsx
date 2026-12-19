import { useTranslation } from 'react-i18next';
import { channelCostsFileName, reportChannelCostsApi } from '@/api/report-channel-costs.api';
import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import { ReportsPills } from '@/features/reports/reports-pills';
import { Alert } from '@/components/ui/alert';
import { MoneyCurrencyNote } from '@/features/reports/money-reports/money-currency-note';
import { ALL_CURRENCIES, MoneyReportFilters } from '@/features/reports/money-reports/money-report-filters';
import { reportView, shortDay } from '@/features/reports/money-reports/money-model';
import { ReportExportButtons } from '@/features/reports/money-reports/report-export-buttons';
import { ReportNotReady } from '@/features/reports/money-reports/report-not-ready';
import { useMoneyReportFilters } from '@/features/reports/money-reports/use-money-report-filters';
import type { ReportPeriod } from '@/api/reports.api';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { useChannelCostsReport } from '@/queries/use-report-channel-costs';
import { ChannelCostsTable } from './channel-costs-table';
import { CostSummaryLine } from './cost-summary-line';

/**
 * The page of what each channel costs (NF-98, REP-03), reached from the list of reports: one line first, "how much each channel costs",
 * and the table after it. Every figure is read from `GET /api/reports/channel-costs`; the page works out nothing, adds nothing up and
 * rounds nothing, and a cost nobody reported is "not available", never zero. It is for who may read payments (`payment.read`: the route
 * asks for it, and without it the page asks the server for nothing); the server limits every figure to the properties the person
 * reaches. The days are the presets of the reports and the days to type, both required, checked before the call.
 */
export function ChannelCostsPage() {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  const canRead = hasPermission('short-rent', 'payment.read');

  return (
    <AppShell>
      <div className="space-y-6" data-testid="channel-costs-page">
        {canRead ? (
          <ChannelCostsContent />
        ) : (
          <>
            <PageHeader title={t('reports.channelCosts.title')} description={t('reports.channelCosts.description')} crumbs="auto" />
            <Alert variant="info" data-testid="channel-costs-no-access">
              {t('reports.money.noAccess')}
            </Alert>
          </>
        )}
      </div>
    </AppShell>
  );
}

function ChannelCostsContent() {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const filters = useMoneyReportFilters('last3Months');
  const { days, propertyId, problem } = filters;
  const asked = problem === null;
  const wantsAll = flags.unifiedNavigation && filters.currency === ALL_CURRENCIES;
  const currency = wantsAll ? '' : filters.currency;

  const query = useChannelCostsReport(days, propertyId, asked, currency);
  const costs = reportView(query);
  const allCurrencies = wantsAll && costs.kind === 'ready' && (costs.data.currencies?.length ?? 0) > 1 ? costs.data.currencies ?? [] : null;

  return (
    <>
      <PageHeader
        title={t('reports.channelCosts.title')}
        description={t('reports.channelCosts.description')}
        crumbs="auto"
        action={
          <ReportExportButtons
            requestKey={`${days.from}|${days.to}|${propertyId}|${currency}`}
            disabled={!asked}
            fetchFile={(format) =>
              format === 'xlsx' ? reportChannelCostsApi.downloadXlsx(days, propertyId, currency) : reportChannelCostsApi.downloadCsv(days, propertyId, currency)
            }
            fileName={(format) => channelCostsFileName(days, format)}
            testId="channel-costs-export"
          />
        }
      />
      <ReportsPills />

      <MoneyReportFilters filters={filters} answer={costs.kind === 'ready' ? costs.data : null} allCurrencies={flags.unifiedNavigation} testId="channel-costs" />

      {asked ? (
        allCurrencies ? (
          <div className="space-y-8" data-testid="channel-costs-all-currencies">
            {allCurrencies.map((code) => (
              <ChannelCostsOfCurrency key={code} currency={code} days={days} propertyId={propertyId} />
            ))}
          </div>
        ) : costs.kind === 'ready' ? (
          costs.data.rows.length === 0 ? (
            <p className="text-sm text-foreground/70" data-testid="channel-costs-empty">
              {t('reports.channelCosts.empty')}
            </p>
          ) : (
            <>
              <div className="space-y-2">
                <MoneyCurrencyNote report={costs.data} testId="channel-costs-currency-note" />
                <CostSummaryLine rows={costs.data.rows} currency={costs.data.currency} />
              </div>
              <ChannelCostsTable report={costs.data} />
            </>
          )
        ) : (
          <ReportNotReady
            view={costs}
            errorTitle={t('reports.channelCosts.error')}
            onRetry={() => void query.refetch()}
            onShowAllProperties={propertyId ? () => filters.chooseProperty('') : undefined}
            testId="channel-costs"
          />
        )
      ) : null}
    </>
  );
}

/** «Tutte le valute»: one request and one table per currency, since euro and francs are never added up. */
function ChannelCostsOfCurrency({ currency, days, propertyId }: { currency: string; days: ReportPeriod; propertyId: string }) {
  const { t, i18n } = useTranslation();
  const query = useChannelCostsReport(days, propertyId, true, currency);
  const costs = reportView(query);
  return (
    <section aria-label={currency} className="space-y-3" data-testid="channel-costs-currency-group" data-currency={currency}>
      <h2 className="text-base font-semibold">
        {t('reports.channelCosts.ofCurrency', { from: shortDay(days.from, i18n.language), to: shortDay(days.to, i18n.language), currency })}
      </h2>
      {costs.kind === 'ready' ? (
        costs.data.rows.length === 0 ? (
          <p className="text-sm text-foreground/70">{t('reports.channelCosts.empty')}</p>
        ) : (
          <>
            <CostSummaryLine rows={costs.data.rows} currency={costs.data.currency} />
            <ChannelCostsTable report={costs.data} />
          </>
        )
      ) : (
        <ReportNotReady view={costs} errorTitle={t('reports.channelCosts.error')} onRetry={() => void query.refetch()} testId={`channel-costs-${currency}`} />
      )}
    </section>
  );
}
