import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { PageHeader } from '@/components/layout/page-header';
import { AgencyAccessRefused, AgencyFinanceGate } from '@/components/finance/agency-finance-gate';
import { StaleReadNotice } from '@/components/finance/stale-read-notice';
import { F24Card } from '@/components/finance/F24Card';
import { PlainSection } from '@/components/shared/calm';
import { ErrorState } from '@/components/shared/error-state';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { SkeletonCard } from '@/components/ui/skeleton';
import { Monogram } from '@/components/shared/monogram';
import { CompanyTenantCasesSection } from '@/features/owner-accounting/components/company-tenant-decision';
import { TaxExportsSection } from '@/features/owner-accounting/components/tax-exports-section';
import { FinancePeriodLinks } from '@/components/finance/finance-period-links';
import { closePath, parsePeriod, periodParam } from '@/features/owner-accounting/owner-accounting-model';
import { useOwnerFormat } from '@/features/owner-accounting/use-owner-format';
import { isFeatureEnabled } from '@/config/feature-flags';
import { useExactMoney } from '@/hooks/use-exact-money';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { F24_CURRENCY } from '@/lib/agency-finance';
import { getHttpStatus } from '@/lib/api-errors';
import { todayInRome } from '@/lib/stay-dates';
import { useAnnualDataset, useF24Record, useTaxReconciliation } from '@/queries/use-owner-accounting';
import { useWithholdingSummary } from '@/queries/withholding';
import { useMovedPagePath } from '@/hooks/use-moved-page-path';

/**
 * Withholding tax page (ADR-018, E06/F05/US01/T02): the withholding of the month by owner, the F24 of the month with its PDF and the registration of its payment.
 * The backend gives it only to the owner and the administrators of an org on the agency plan (`agency.withholding.manage`), so the role and the plan are checked
 * before anything is read (`AgencyFinanceGate`). Opening the page makes nothing: the F24 is read only for a month the reconciliation says has one (the server builds one when asked for a month without), and
 * a month without withholding says so instead of failing.
 *
 * Under the F24 the page has the files for the accountant (E18/F02/US01/T01: the data of the F24 of the month, and behind the flag `taxReportingExports` the CU, the 770 and the communication of the contracts of the
 * year, `TaxExportsSection`) and, behind the same flag, the stays of a company tenant that wait for a decision (`CompanyTenantCasesSection`), whose dialog the «Da fare» of a stay opens with `?decision=<booking>`.
 */
export function WithholdingPage() {
  const { t } = useTranslation();
  return (
    <AgencyFinanceGate testId="withholding-page" title={t('withholding.title')} description={t('withholding.description')} loadingLabel={t('withholding.loading')}>
      <WithholdingBody />
    </AgencyFinanceGate>
  );
}

function WithholdingBody() {
  const { t } = useTranslation();
  const { pathOf } = useMovedPagePath();
  const { month: monthLabel, locale } = useOwnerFormat();
  const money = useExactMoney();
  const today = todayInRome();
  const [params, setParams] = useSearchParams();
  const current = { year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) };
  const linked = parsePeriod(params.get('period'), current);
  const { year: selectedYear, month: selectedMonth } = linked.year <= current.year && linked.year > current.year - 5 ? linked : current;
  const choose = (year: number, month: number) => {
    const next = new URLSearchParams(params);
    next.set('period', periodParam({ year, month }));
    setParams(next, { replace: true });
  };

  const summaryQuery = useWithholdingSummary(selectedMonth, selectedYear);
  const summary = summaryQuery.data;
  const reconciliation = useTaxReconciliation(selectedYear, summary !== undefined && summary !== null);
  const row = reconciliation.data?.months.find((candidate) => candidate.month === selectedMonth);
  const hasF24 = row?.f24 !== null && row?.f24 !== undefined;
  const f24Query = useF24Record(selectedMonth, selectedYear, hasF24);
  const { flags } = useFeatureFlags();
  const annual = useAnnualDataset(selectedYear, isFeatureEnabled(flags, 'taxReportingExports') && summary !== undefined && summary !== null);

  const currentYear = Number(today.slice(0, 4));
  const monthName = (month: number) => new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2000, month - 1, 1)));

  const header = (
    <PageHeader
      title={t('withholding.title')}
      description={t('withholding.description')}
      crumbs="auto"
      action={
        <div className="flex gap-2">
          <div className="flex items-center gap-2">
            <Label htmlFor="month" className="sr-only">
              {t('withholding.month')}
            </Label>
            <Select id="month" value={selectedMonth} onChange={(e) => choose(selectedYear, Number(e.target.value))}>
              {Array.from({ length: 12 }, (_, i) => i + 1).map((month) => (
                <option key={month} value={month}>
                  {monthName(month)}
                </option>
              ))}
            </Select>
          </div>

          <div className="flex items-center gap-2">
            <Label htmlFor="year" className="sr-only">
              {t('withholding.year')}
            </Label>
            <Select id="year" value={selectedYear} onChange={(e) => choose(Number(e.target.value), selectedMonth)}>
              {Array.from({ length: 5 }, (_, i) => currentYear - i).map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </Select>
          </div>
        </div>
      }
    />
  );

  if (summaryQuery.isPending) {
    return (
      <div className="space-y-6" data-testid="withholding-page">
        {header}
        <SkeletonCard lines={4} label={t('withholding.loading')} />
      </div>
    );
  }

  // A 404 is «not found» whatever the cache still holds; any other failure with nothing to show is told with a retry.
  if (summaryQuery.isError && (!summary || getHttpStatus(summaryQuery.error) === 404)) {
    return (
      <div className="space-y-6" data-testid="withholding-page">
        {header}
        <ErrorState
          title={getHttpStatus(summaryQuery.error) === 404 ? t('withholding.notFound') : t('withholding.error')}
          error={getHttpStatus(summaryQuery.error) === 404 ? undefined : summaryQuery.error}
          onRetry={() => void summaryQuery.refetch()}
        />
      </div>
    );
  }

  if (summary === null) {
    return (
      <div className="space-y-6" data-testid="withholding-page">
        {header}
        <AgencyAccessRefused />
      </div>
    );
  }

  const period = monthLabel(selectedYear, selectedMonth);
  const owners = summary?.ownerSummaries ?? [];

  return (
    <div className="space-y-6" data-testid="withholding-page">
      {header}
      {summaryQuery.isError && <StaleReadNotice onRetry={() => void summaryQuery.refetch()} />}

      <PlainSection title={t('withholding.summary.title')} data-testid="withholding-summary">
        <p className="text-sm text-muted-foreground">{t('withholding.summary.description')}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border bg-card p-4 first:border-primary/30 first:bg-primary/5 sm:p-5">
            <p className="text-sm text-muted-foreground">{t('withholding.summary.total')}</p>
            <p className="mt-2 text-3xl font-semibold tracking-tight tabular-nums" data-testid="withholding-total">
              {money(summary?.totalWithholding ?? 0, F24_CURRENCY)}
            </p>
          </div>
          <div className="rounded-2xl border bg-card p-4 first:border-primary/30 first:bg-primary/5 sm:p-5">
            <p className="text-sm text-muted-foreground">{t('withholding.summary.taxable')}</p>
            <p className="mt-2 text-3xl font-semibold tracking-tight tabular-nums" data-testid="withholding-base">
              {money(summary?.totalBase ?? 0, F24_CURRENCY)}
            </p>
          </div>
        </div>

        {owners.length > 0 ? (
          <ul className="divide-y overflow-hidden rounded-2xl border bg-card" aria-label={t('withholding.summary.byOwner')}>
            {owners.map((owner) => (
              <li key={owner.ownerId} className="grid grid-cols-2 gap-3 p-4 text-sm tabular-nums even:bg-muted/30 sm:grid-cols-4" data-testid={`withholding-owner-${owner.ownerId}`}>
                <div>
                  <p className="text-muted-foreground">{t('withholding.summary.owner')}</p>
                  <p className="flex min-w-0 items-center gap-2 font-medium">
                    <Monogram name={owner.ownerName} className="size-6 rounded-full text-[0.6rem]" />
                    <span className="min-w-0 break-words">{owner.ownerName}</span>
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">{t('withholding.summary.grossBase')}</p>
                  <p className="font-medium">{money(owner.totalBase, F24_CURRENCY)}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">{t('withholding.summary.withheld')}</p>
                  <p className="font-semibold">{money(owner.totalWithholding, F24_CURRENCY)}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">{t('withholding.summary.payouts')}</p>
                  <p className="font-medium">{owner.payoutCount}</p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="py-4 text-center text-muted-foreground" data-testid="withholding-none">
            {t('withholding.summary.noData')}
          </p>
        )}
      </PlainSection>

      <FinancePeriodLinks from="withholding" period={{ year: selectedYear, month: selectedMonth }} />
      <PlainSection title={t('withholding.f24.sectionTitle', { period })} data-testid="withholding-f24">
        {reconciliation.isPending ? (
          <SkeletonCard lines={2} label={t('withholding.loading')} />
        ) : reconciliation.isError ? (
          <ErrorState title={t('withholding.error')} error={reconciliation.error} onRetry={() => void reconciliation.refetch()} />
        ) : !hasF24 ? (
          <Alert
            variant="info"
            action={
              <Button asChild size="sm" variant="outline">
                <Link to={pathOf(`/app/account/owner-close?period=${selectedYear}-${String(selectedMonth).padStart(2, '0')}`)}>{t('withholding.f24.openClose')}</Link>
              </Button>
            }
            data-testid="f24-none"
          >
            {t('withholding.f24.none')}
          </Alert>
        ) : f24Query.isPending ? (
          <SkeletonCard lines={3} label={t('withholding.loading')} />
        ) : f24Query.data ? (
          <div className="space-y-3">
            {f24Query.isError && <StaleReadNotice onRetry={() => void f24Query.refetch()} />}
            <F24Card record={f24Query.data} />
          </div>
        ) : (
          <ErrorState title={t('withholding.error')} error={f24Query.error} onRetry={() => void f24Query.refetch()} />
        )}
      </PlainSection>

      <TaxExportsSection
        year={selectedYear}
        month={owners.length > 0 || hasF24 ? selectedMonth : null}
        dataset={annual.isPending || annual.isError ? undefined : (annual.data ?? null)}
        datasetError={annual.isError ? { error: annual.error, onRetry: () => void annual.refetch() } : undefined}
        closeHref={pathOf(closePath(selectedYear, selectedMonth))}
      />

      <CompanyTenantCasesSection />
    </div>
  );
}
