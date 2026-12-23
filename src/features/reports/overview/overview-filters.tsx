import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import type { ReportPeriod } from '@/api/reports.api';
import { FilterPill, FilterRow, FilterSummary, FiltersFields, FiltersMenu } from '@/components/shared/filter-row';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { CurrencySelect } from '@/components/finance/currency-choice';
import { offersCurrencyChoice } from '@/components/finance/currency-scope';
import { PERIOD_PRESETS, type PeriodPresetId } from '@/features/reports/report-period';
import { formatStayDate } from '@/lib/stay-dates';
import type { OverviewGrouping, OverviewState } from './overview-model';

interface OverviewFiltersProps {
  state: OverviewState;
  days: ReportPeriod;
  properties: ReadonlyArray<{ id: string; name: string }>;
  propertyId: string;
  groupings: readonly OverviewGrouping[];
  currencies?: readonly string[];
  currency: string;
  onChange: (change: Partial<OverviewState>) => void;
}

/**
 * The filters of the overview of the Reports page: the period (the presets of the downloads and the days to type, the same checks),
 * one property or all, the comparison with last year and how the figures are cut. With one property there is nothing to choose
 * between, so the property is not asked; nor by owner, which is always the whole agency.
 */
export function OverviewFilters({ state, days, properties, propertyId, groupings, currencies, currency, onChange }: OverviewFiltersProps) {
  const { t, i18n } = useTranslation();
  const compareId = useId();

  const choosePreset = (preset: PeriodPresetId) => {
    onChange(preset === 'custom' ? { preset, custom: days } : { preset });
  };

  const chosenHome = properties.find((property) => property.id === propertyId)?.name;
  const homeChoice = properties.length > 1 && state.grouping !== 'owner';
  const day = (date: string) => formatStayDate(date, i18n.language);

  return (
    <FilterRow
      label={t('reports.overview.filters.label')}
      testId="reports-overview-filters"
      start={
        <FilterSummary
          testId="reports-overview-now"
          items={[
            state.preset === 'custom' && days.from && days.to ? t('reports.dialog.range', { from: day(days.from), to: day(days.to) }) : t(`reports.preset.${state.preset}`),
            state.compare ? t('reports.overview.comparedNow') : null,
            homeChoice ? (chosenHome ?? t('reports.overview.filters.allProperties')) : null,
            offersCurrencyChoice(currencies) ? currency : null,
          ]}
        />
      }
      pillsLabel={t('reports.overview.groupBy.label')}
      pillsTestId="reports-overview-group"
      pills={groupings.map((id) => (
        <FilterPill key={id} aria-pressed={state.grouping === id} onClick={() => onChange({ grouping: id })} data-testid={`reports-overview-group-${id}`}>
          {t(`reports.overview.groupBy.${id}`)}
        </FilterPill>
      ))}
      end={
        <FiltersMenu count={homeChoice && propertyId ? 1 : 0} triggerTestId="reports-overview-filters-button" panelTestId="reports-overview-filters-panel">
          <FiltersFields>
            <Field label={t('reports.overview.filters.period')}>
              <Select
                value={state.preset}
                onChange={(event) => choosePreset(event.target.value as PeriodPresetId)}
                data-testid="reports-overview-period"
              >
                {PERIOD_PRESETS.map((id) => (
                  <option key={id} value={id}>
                    {t(`reports.preset.${id}`)}
                  </option>
                ))}
              </Select>
            </Field>

            {state.preset === 'custom' ? (
              <>
                <Field label={t('reports.dialog.customFrom')}>
                  <Input
                    type="date"
                    value={state.custom.from}
                    min="2000-01-01"
                    max="2100-12-31"
                    onChange={(event) => onChange({ custom: { ...state.custom, from: event.target.value } })}
                    data-testid="reports-overview-from"
                  />
                </Field>
                <Field label={t('reports.dialog.customTo')}>
                  <Input
                    type="date"
                    value={state.custom.to}
                    min="2000-01-01"
                    max="2100-12-31"
                    onChange={(event) => onChange({ custom: { ...state.custom, to: event.target.value } })}
                    data-testid="reports-overview-to"
                  />
                </Field>
              </>
            ) : null}

            {properties.length > 1 && state.grouping !== 'owner' ? (
              <Field label={t('reports.overview.filters.property')}>
                <Select value={propertyId} onChange={(event) => onChange({ propertyId: event.target.value })} data-testid="reports-overview-property">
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
              <Field label={t('finance.currency.label')}>
                <CurrencySelect
                  currencies={currencies}
                  value={currency}
                  onValueChange={(next) => onChange({ currency: next })}
                  data-testid="reports-overview-currency"
                />
              </Field>
            ) : null}
            <div className="flex min-h-11 items-center gap-3">
              <Switch id={compareId} checked={state.compare} onCheckedChange={(compare) => onChange({ compare })} data-testid="reports-overview-compare" />
              <Label htmlFor={compareId} className="cursor-pointer leading-snug">
                {t('reports.overview.compare')}
              </Label>
            </div>
          </FiltersFields>
        </FiltersMenu>
      }
    />
  );
}
