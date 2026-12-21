import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { formatMoney } from '@/lib/money-format';
import { formatStayDate } from '@/lib/stay-dates';
import type { DashboardOverview } from '@/types/dashboard.types';
import type { HomePeriod } from '../lib/home-period';
import { RevenueChart } from './revenue-chart';

interface KpiCardProps {
  label: string;
  value: string;
  sub?: string;
  overdue?: string;
  testId: string;
}

function KpiCard({ label, value, sub, overdue, testId }: KpiCardProps) {
  return (
    <li className="min-w-0 rounded-xl border bg-card p-3 sm:p-4" data-testid={testId}>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums wrap-anywhere text-(--ink-800) sm:text-2xl">{value}</p>
      {sub ? <p className="mt-1 text-sm text-foreground/75">{sub}</p> : null}
      {overdue ? <p className="mt-1 text-sm font-medium text-destructive" data-testid={`${testId}-overdue`}>{overdue}</p> : null}
    </li>
  );
}

interface HomeKpisProps {
  overview: DashboardOverview;
  period: HomePeriod;
  canOpenReports: boolean;
  /** A heading always in sight, where the cards open a page (Report) instead of sitting under the day. */
  title?: string;
}

/**
 * The numbers of the month as cards, always open. One revenue card per currency, because euro and francs are never summed;
 * «Da incassare» and the split by currency come only from an API that sends them.
 */
export function HomeKpis({ overview, period, canOpenReports, title }: HomeKpisProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language;
  const month = period === 'month' ? formatStayDate(overview.period.from.slice(0, 10), locale, { month: 'long' }) : null;
  const signed = (value: number) => new Intl.NumberFormat(locale, { signDisplay: 'exceptZero', maximumFractionDigits: 1 }).format(value);
  const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 });
  const { occupancy, revenue, toCollect, revenueByCurrency, series } = overview;
  const revenueLabel = (currency: string) => month
    ? t('dashboard.kpi.revenueIn', { when: month, currency })
    : t('dashboard.kpi.revenuePeriod', { label: t(`dashboard.numbers.revenue.${period}`), currency });
  const toCollectSub = toCollect && toCollect.bookingCount > 0
    ? [t('dashboard.kpi.bookings', { count: toCollect.bookingCount }), toCollect.overdueCount > 0 ? t('dashboard.kpi.overdue', { count: toCollect.overdueCount }) : null]
      .filter(Boolean).join(' · ')
    : undefined;
  const overdueOf = (amount: number | undefined, currency: string) =>
    amount && amount > 0 ? t('dashboard.kpi.ofWhichOverdue', { amount: formatMoney(amount, currency, locale, t) }) : undefined;
  const chartCurrency = overview.currency ?? revenue?.currency;

  return (
    <section aria-labelledby="home-kpis-title" className="space-y-3" data-testid="home-kpis">
      <h2 id="home-kpis-title" className={title ? 'text-lg font-semibold tracking-tight text-(--ink-800)' : 'text-lg font-semibold tracking-tight text-(--ink-800) sm:sr-only'}>
        {title ?? (month ? t('dashboard.kpi.title') : t('dashboard.numbers.label'))}
      </h2>
      <ul role="list" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <KpiCard
          testId="home-kpi-occupancy"
          label={month ? t('dashboard.kpi.occupancyIn', { when: month }) : t('dashboard.numbers.occupancy')}
          value={occupancy.rate === null ? '—' : percent.format(occupancy.rate)}
          sub={occupancy.deltaPoints == null ? undefined : t('dashboard.numbers.delta.points', { count: Math.abs(occupancy.deltaPoints), value: signed(occupancy.deltaPoints) })}
        />
        {toCollect ? (
          <KpiCard testId="home-kpi-to-collect" label={t('bookingWorkspace.toCollect')} value={formatMoney(toCollect.amount, toCollect.currency, locale, t)} sub={toCollectSub}
            overdue={overdueOf(toCollect.overdueAmount, toCollect.currency)} />
        ) : null}
        {revenueByCurrency?.length ? revenueByCurrency.map((row) => (
          <KpiCard
            key={row.currency}
            testId={`home-kpi-revenue-${row.currency}`}
            label={revenueLabel(row.currency)}
            value={formatMoney(row.amount, row.currency, locale, t)}
            sub={row.toCollect > 0
              ? t('dashboard.kpi.ofWhichToCollect', { amount: formatMoney(row.toCollect, row.currency, locale, t) })
              : row.propertyNames?.length ? row.propertyNames.join(', ') : undefined}
            overdue={overdueOf(row.toCollectOverdue, row.currency)}
          />
        )) : revenue ? (
          <KpiCard testId={`home-kpi-revenue-${revenue.currency}`} label={revenueLabel(revenue.currency)} value={formatMoney(revenue.amount, revenue.currency, locale, t)}
            sub={revenue.deltaPercent == null ? undefined : t('dashboard.numbers.delta.percent', { value: `${signed(revenue.deltaPercent)}%` })} />
        ) : null}
      </ul>
      {revenueByCurrency && revenueByCurrency.length > 1 ? <p className="text-sm text-muted-foreground">{t('dashboard.kpi.perCurrency')}</p> : null}
      {series && revenue && chartCurrency ? (
        <RevenueChart
          series={series}
          currency={chartCurrency}
          open
          action={canOpenReports ? (
            <Link to="/app/short-rent/reports" className="text-sm font-semibold text-primary-text hover:underline" data-testid="home-chart-reports">{t('dashboard.kpi.openReport')}</Link>
          ) : undefined}
        />
      ) : (
        <p className="text-sm text-foreground/70" data-testid="home-chart-locked">
          {t('dashboard.chart.locked.title')}. {t('dashboard.chart.locked.text')}
        </p>
      )}
    </section>
  );
}
