import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { ErrorState } from '@/components/shared/error-state';
import { SkeletonLine } from '@/components/ui/skeleton';
import { HomeKpis } from '@/features/dashboard/components/home-kpis';
import { HomeNumbersPanel } from '@/features/dashboard/components/home-numbers-panel';
import { overviewQueryFor, parseHomePeriod } from '@/features/dashboard/lib/home-period';
import { useWorkspace } from '@/hooks/use-workspace';
import { useDashboardOverview } from '@/queries/use-dashboard';

/**
 * «Il mese», the first view of Report: the cards of the month (occupancy, what is to collect, the revenue of each currency) with the
 * revenue by week, and «I numeri essenziali» with their period and currency. They were on the Cruscotto, which is only for the work
 * of the day with the unified navigation (the product owner, 2026-12-19): the same data and the same rule, for who reads the bookings.
 */
export function ReportMonth() {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  const [params, setParams] = useSearchParams();
  const canReadBookings = hasPermission('short-rent', 'booking.read');
  const period = parseHomePeriod(params.get('period'));
  const askedCurrency = params.get('currency') ?? '';
  const month = useDashboardOverview(overviewQueryFor('month', '', ''), canReadBookings);
  const numbers = useDashboardOverview(overviewQueryFor(period, '', askedCurrency), canReadBookings);
  if (!canReadBookings) return null;

  const setQuery = (key: string, value: string | null) => setParams((previous) => {
    const next = new URLSearchParams(previous);
    if (value) next.set(key, value);
    else next.delete(key);
    return next;
  }, { replace: true });

  return (
    <div className="space-y-8" data-testid="report-month">
      {month.isError ? (
        <ErrorState title={t('dashboard.error.overview')} error={month.error} onRetry={() => void month.refetch()} testId="report-month-error" />
      ) : month.data && !month.isPlaceholderData ? (
        <HomeKpis overview={month.data} period="month" canOpenReports={false} title={t('reports.monthTrend')} />
      ) : (
        <SkeletonLine lines={3} />
      )}
      <section aria-labelledby="report-numbers-title" className="space-y-4" data-testid="report-numbers">
        <h2 id="report-numbers-title" className="text-lg font-semibold tracking-tight text-(--ink-800)">{t('dashboard.numbers.label')}</h2>
        <HomeNumbersPanel
          overview={numbers}
          period={period}
          askedCurrency={askedCurrency}
          onPeriod={(value) => setQuery('period', value === 'month' ? null : value)}
          onCurrency={(currency) => setQuery('currency', currency)}
          quietError={month.isError}
        />
      </section>
    </div>
  );
}
