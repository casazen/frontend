import { useTranslation } from 'react-i18next';
import { ErrorState } from '@/components/shared/error-state';
import { SkeletonLine } from '@/components/ui/skeleton';
import { FilterRow, FilterSummary, FiltersFields, FiltersMenu } from '@/components/shared/filter-row';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { CurrencyScopeNote, CurrencySelect } from '@/components/finance/currency-choice';
import { offersCurrencyChoice, shownCurrency } from '@/components/finance/currency-scope';
import type { DashboardOverview } from '@/types/dashboard.types';
import { HOME_PERIODS, type HomePeriod } from '../lib/home-period';
import { HomeNumbers } from './home-numbers';
import { RevenueChart } from './revenue-chart';

interface OverviewState {
  data?: DashboardOverview;
  isError: boolean;
  isPlaceholderData: boolean;
  error: unknown;
  refetch: () => unknown;
}

interface HomeNumbersPanelProps {
  overview: OverviewState;
  period: HomePeriod;
  askedCurrency: string;
  onPeriod: (period: HomePeriod) => void;
  onCurrency: (currency: string) => void;
  /** One error is enough when another block of the page already failed and its retry reloads this one too. */
  quietError?: boolean;
}

/** «I numeri essenziali»: the period and the currency, the numbers and the revenue chart, on the Cruscotto or in Report. */
export function HomeNumbersPanel({ overview, period, askedCurrency, onPeriod, onCurrency, quietError = false }: HomeNumbersPanelProps) {
  const { t } = useTranslation();
  const currencyChoice = offersCurrencyChoice(overview.data?.currencies) ? overview.data.currencies : null;
  const chosenCurrency = shownCurrency(askedCurrency, currencyChoice, overview.data?.currency ?? '');
  const ready = overview.data && !overview.isError && !overview.isPlaceholderData ? overview.data : null;
  return (
    <>
      <FilterRow
        label={t('listView.filters.title')}
        testId="numbers-filters"
        start={<FilterSummary items={[t(`dashboard.period.${period}`), currencyChoice ? chosenCurrency : null]} testId="numbers-filters-now" />}
        end={
          <FiltersMenu triggerTestId="numbers-filters-button" panelTestId="numbers-filters-panel">
            <FiltersFields>
              <Field label={t('dashboard.filter.period')}>
                <Select data-testid="dashboard-period" value={period} onChange={event => onPeriod(event.target.value as HomePeriod)}>
                  {HOME_PERIODS.map(value => <option key={value} value={value}>{t(`dashboard.period.${value}`)}</option>)}
                </Select>
              </Field>
              {currencyChoice && chosenCurrency ? (
                <Field label={t('finance.currency.label')}>
                  <CurrencySelect currencies={currencyChoice} value={chosenCurrency} onValueChange={onCurrency} data-testid="dashboard-currency" />
                </Field>
              ) : null}
            </FiltersFields>
          </FiltersMenu>
        }
      />
      {currencyChoice && overview.data?.currency ? (
        <CurrencyScopeNote currency={overview.data.currency} scope="money" testId="home-currency-note" />
      ) : null}
      {ready ? (
        <HomeNumbers overview={ready} period={period} />
      ) : overview.isError ? (
        quietError ? null : <ErrorState title={t('dashboard.error.overview')} error={overview.error} onRetry={() => void overview.refetch()} />
      ) : (
        <SkeletonLine lines={3} />
      )}
      {ready ? (
        ready.series && ready.revenue ? (
          <RevenueChart series={ready.series} currency={ready.currency ?? ready.revenue.currency} />
        ) : (
          // Not news, only why the chart is not there (UX round 2026-11): a quiet line instead of a blue box.
          <p className="text-sm text-foreground/70" data-testid="home-chart-locked">
            {t('dashboard.chart.locked.title')}. {t('dashboard.chart.locked.text')}
          </p>
        )
      ) : null}
    </>
  );
}
