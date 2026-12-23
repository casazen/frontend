import { useTranslation } from 'react-i18next';
import { CurrencySelect } from '@/components/finance/currency-choice';
import { offersCurrencyChoice, shownCurrency } from '@/components/finance/currency-scope';
import { FilterRow, FilterSummary, FiltersFields, FiltersMenu } from '@/components/shared/filter-row';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { PERIOD_PRESETS, type PeriodPresetId } from '@/features/reports/report-period';
import { shortDay } from './money-model';
import type { MoneyReportFilters as Filters } from './use-money-report-filters';

interface MoneyReportFiltersProps {
  filters: Filters;
  answer?: { currency?: string; currencies?: string[] } | null;
  /** Offers «Tutte le valute» (`ALL_CURRENCIES`) besides each currency: the page then draws one table per currency. */
  allCurrencies?: boolean;
  testId: string;
}

export const ALL_CURRENCIES = 'all';

export function MoneyReportFilters({ filters, answer, allCurrencies = false, testId }: MoneyReportFiltersProps) {
  const { t, i18n } = useTranslation();
  const { preset, custom, days, problem, propertyId, properties } = filters;
  // Until the report answers, the homes in reach say which currencies there are, so the choice does not vanish while a currency loads.
  const currencies = answer?.currencies ?? filters.scope.currencies;
  const currency = shownCurrency(filters.currency, currencies, answer?.currency ?? filters.scope.preferred);

  const chosenHome = properties.find((property) => property.id === propertyId)?.name;
  const range = t('reports.dialog.range', { from: shortDay(days.from, i18n.language), to: shortDay(days.to, i18n.language) });
  const allNow = allCurrencies && filters.currency === ALL_CURRENCIES;

  return (
    <div className="space-y-2">
      <FilterRow
        label={t('reports.dialog.period')}
        testId={`${testId}-filters`}
        start={
          <FilterSummary
            testId={`${testId}-range`}
            items={[
              preset === 'custom' ? null : t(`reports.preset.${preset}`),
              problem ? null : range,
              properties.length > 1 ? (chosenHome ?? t('reports.overview.filters.allProperties')) : null,
              offersCurrencyChoice(currencies) ? (allNow ? t('finance.currency.all') : currency) : null,
            ]}
          />
        }
        end={
          <FiltersMenu count={propertyId ? 1 : 0} triggerTestId={`${testId}-filters-button`} panelTestId={`${testId}-filters-panel`}>
            <FiltersFields>
              <Field label={t('reports.dialog.period')}>
                <Select value={preset} onChange={(event) => filters.choosePreset(event.target.value as PeriodPresetId)} data-testid={`${testId}-period`}>
                  {PERIOD_PRESETS.map((id) => (
                    <option key={id} value={id}>
                      {t(`reports.preset.${id}`)}
                    </option>
                  ))}
                </Select>
              </Field>

              {preset === 'custom' ? (
                <>
                  <Field label={t('reports.dialog.customFrom')}>
                    <Input
                      type="date"
                      value={custom.from}
                      min="2000-01-01"
                      max="2100-12-31"
                      required
                      onChange={(event) => filters.changeCustom({ from: event.target.value })}
                      data-testid={`${testId}-from`}
                    />
                  </Field>
                  <Field label={t('reports.dialog.customTo')}>
                    <Input
                      type="date"
                      value={custom.to}
                      min="2000-01-01"
                      max="2100-12-31"
                      required
                      onChange={(event) => filters.changeCustom({ to: event.target.value })}
                      data-testid={`${testId}-to`}
                    />
                  </Field>
                </>
              ) : null}

              {properties.length > 1 ? (
                <Field label={t('reports.overview.filters.property')}>
                  <Select value={propertyId} onChange={(event) => filters.chooseProperty(event.target.value)} data-testid={`${testId}-property`}>
                    <option value="">{t('reports.overview.filters.allProperties')}</option>
                    {properties.map((property) => (
                      <option key={property.id} value={property.id}>
                        {property.name}
                      </option>
                    ))}
                  </Select>
                </Field>
              ) : null}

              {offersCurrencyChoice(currencies) ? (
                allCurrencies ? (
                  <Field label={t('finance.currency.label')}>
                    <Select
                      value={filters.currency === ALL_CURRENCIES ? ALL_CURRENCIES : currency}
                      onChange={(event) => filters.chooseCurrency(event.target.value)}
                      data-testid={`${testId}-currency`}
                    >
                      <option value={ALL_CURRENCIES}>{t('finance.currency.all')}</option>
                      {currencies.map((code) => (
                        <option key={code} value={code}>
                          {code}
                        </option>
                      ))}
                    </Select>
                  </Field>
                ) : (
                  <Field label={t('finance.currency.label')}>
                    <CurrencySelect currencies={currencies} value={currency} onValueChange={filters.chooseCurrency} data-testid={`${testId}-currency`} />
                  </Field>
                )
              ) : null}
            </FiltersFields>
          </FiltersMenu>
        }
      />

      {problem ? (
        <p role="alert" className="text-sm text-destructive" data-testid={`${testId}-problem`}>
          {t(`reports.error.${problem}`)}
        </p>
      ) : null}
    </div>
  );
}
