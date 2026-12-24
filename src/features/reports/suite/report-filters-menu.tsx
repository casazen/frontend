import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { REPORT_COMPARISONS, type ReportComparison, type ReportSuiteFrame } from '@/api/report-suite.api';
import { FiltersFields, FiltersMenu } from '@/components/shared/filter-row';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { TAB_SELECT_CLASS } from '@/components/ui/tab-styles';
import { basicPeriodProblem } from '@/features/reports/report-period';
import { formatStayDate } from '@/lib/stay-dates';
import { REPORT_PERIODS, type ReportFilters, type ReportPeriodChoice } from './report-filters';

const EDGES = ['from', 'to'] as const;

interface ReportFiltersBarProps {
  filters: ReportFilters;
  frame: ReportSuiteFrame | undefined;
  onChange: (part: Partial<ReportFilters>) => void;
  onClear: () => void;
}

export function ReportFiltersBar({ filters, frame, onChange, onClear }: ReportFiltersBarProps) {
  const { t, i18n } = useTranslation();
  const id = useId();
  const locale = i18n.language;
  const choices = frame?.choices ?? [];
  const chosen = choices.filter((property) => filters.propertyIds.includes(property.id));
  const problem = basicPeriodProblem(filters.days);
  const currency = frame?.currency ?? filters.currency;
  const inCurrency = choices.filter((property) => property.currency === currency).length;

  const periodText = filters.period === 'custom' && !problem
    ? `${formatStayDate(filters.days.from, locale)} – ${formatStayDate(filters.days.to, locale)}`
    : t(`reportsSuite.filters.periods.${filters.period}`);
  const propertiesText = filters.propertyIds.length === 0
    ? t('reportsSuite.filters.allProperties')
    : chosen.length === 1 && filters.propertyIds.length === 1
      ? chosen[0].name
      : t('reportsSuite.filters.someProperties', { count: filters.propertyIds.length });

  const choosePeriod = (period: ReportPeriodChoice) => onChange({ period, days: filters.days });
  const toggle = (property: string, on: boolean) =>
    onChange({ propertyIds: on ? [...filters.propertyIds, property] : filters.propertyIds.filter((other) => other !== property) });

  return (
    <div role="group" aria-label={t('listView.filters.title')} className="flex items-center justify-between gap-2" data-testid="report-suite-filters">
      <p className="min-w-0 text-sm text-(--stone-700)" data-testid="report-suite-now">
        <b className="font-semibold text-foreground">{periodText}</b>
        {` · ${t(`reportsSuite.filters.compareNow.${filters.compare}`)} · ${propertiesText}${currency ? ` · ${currency}` : ''}`}
      </p>
      <FiltersMenu onClear={onClear} clearLabel={t('reportsSuite.filters.clear')} triggerTestId="report-suite-filters-open" panelTestId="report-suite-filters-panel">
        <FiltersFields>
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-period`}>{t('reportsSuite.filters.period')}</Label>
            <select id={`${id}-period`} className={TAB_SELECT_CLASS} value={filters.period} onChange={(event) => choosePeriod(event.target.value as ReportPeriodChoice)}>
              {REPORT_PERIODS.map((period) => <option key={period} value={period}>{t(`reportsSuite.filters.periods.${period}`)}</option>)}
            </select>
          </div>
          {filters.period === 'custom' ? (
            <div className="grid grid-cols-2 gap-3">
              {EDGES.map((edge) => (
                <div key={edge} className="space-y-1.5">
                  <Label htmlFor={`${id}-${edge}`}>{t(`reportsSuite.filters.${edge}`)}</Label>
                  <Input
                    id={`${id}-${edge}`}
                    type="date"
                    value={filters.days[edge]}
                    aria-invalid={problem ? true : undefined}
                    aria-describedby={problem ? `${id}-problem` : undefined}
                    onChange={(event) => onChange({ days: { ...filters.days, [edge]: event.target.value } })}
                  />
                </div>
              ))}
              {problem ? <p id={`${id}-problem`} role="alert" className="col-span-2 text-sm text-destructive">{t(`reportsSuite.filters.problems.${problem}`)}</p> : null}
            </div>
          ) : null}
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-compare`}>{t('reportsSuite.filters.compare')}</Label>
            <select id={`${id}-compare`} className={TAB_SELECT_CLASS} value={filters.compare} onChange={(event) => onChange({ compare: event.target.value as ReportComparison })}>
              {REPORT_COMPARISONS.map((compare) => <option key={compare} value={compare}>{t(`reportsSuite.filters.compares.${compare}`)}</option>)}
            </select>
          </div>
          {choices.length > 1 ? (
            <fieldset className="space-y-1.5">
              <legend className="text-sm font-medium">{t('reportsSuite.filters.properties')}</legend>
              <p className="text-xs text-(--stone-600)">
                {filters.propertyIds.length === 0 ? t('reportsSuite.filters.allInCurrency', { count: inCurrency, currency }) : propertiesText}
              </p>
              <div className="max-h-44 overflow-y-auto rounded-md border border-input px-3 py-1">
                {choices.map((property) => (
                  <label key={property.id} className="flex min-h-10 items-center gap-2 text-sm pointer-coarse:min-h-11">
                    <input
                      type="checkbox"
                      className="size-4 shrink-0 accent-(--ink-700)"
                      checked={filters.propertyIds.includes(property.id)}
                      onChange={(event) => toggle(property.id, event.target.checked)}
                    />
                    <span className="min-w-0 flex-1 break-words">{property.name}</span>
                    {(frame?.currencies.length ?? 0) > 1 ? <span className="text-xs text-(--stone-600)">{property.currency}</span> : null}
                  </label>
                ))}
              </div>
            </fieldset>
          ) : null}
          {(frame?.currencies.length ?? 0) > 1 ? (
            <div className="space-y-1.5">
              <Label htmlFor={`${id}-currency`}>{t('reportsSuite.filters.currency')}</Label>
              <select id={`${id}-currency`} className={TAB_SELECT_CLASS} value={currency} onChange={(event) => onChange({ currency: event.target.value })}>
                {frame?.currencies.map((code) => <option key={code} value={code}>{code}</option>)}
              </select>
            </div>
          ) : null}
        </FiltersFields>
      </FiltersMenu>
    </div>
  );
}
