import { useTranslation } from 'react-i18next';
import { CurrencySelect } from '@/components/finance/currency-choice';
import { offersCurrencyChoice, shownCurrency } from '@/components/finance/currency-scope';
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

  return (
    <div className="space-y-2 rounded-2xl border bg-surface-2 p-4">
      <div role="group" aria-label={t('reports.dialog.period')} className="flex flex-wrap items-end gap-3" data-testid={`${testId}-filters`}>
        <Field label={t('reports.dialog.period')} className="w-full sm:w-56">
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
            <Field label={t('reports.dialog.customFrom')} className="w-full sm:w-44">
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
            <Field label={t('reports.dialog.customTo')} className="w-full sm:w-44">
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
        ) : (
          <p className="pb-2 text-sm text-foreground/70" data-testid={`${testId}-range`}>
            {t('reports.dialog.range', { from: shortDay(days.from, i18n.language), to: shortDay(days.to, i18n.language) })}
          </p>
        )}

        {properties.length > 1 ? (
          <Field label={t('reports.overview.filters.property')} className="w-full sm:w-60">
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
            <Field label={t('finance.currency.label')} className="w-full sm:w-44">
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
            <Field label={t('finance.currency.label')} className="w-full sm:w-32">
              <CurrencySelect currencies={currencies} value={currency} onValueChange={filters.chooseCurrency} data-testid={`${testId}-currency`} />
            </Field>
          )
        ) : null}
      </div>

      {problem ? (
        <p role="alert" className="text-sm text-destructive" data-testid={`${testId}-problem`}>
          {t(`reports.error.${problem}`)}
        </p>
      ) : null}
    </div>
  );
}
