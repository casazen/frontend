import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { REPORT_COMPARISONS, type ReportComparison, type ReportSuiteQuery } from '@/api/report-suite.api';
import type { ReportPeriod } from '@/api/reports.api';
import { addMonths, basicPeriodProblem, presetPeriod } from '@/features/reports/report-period';
import { addDays, startOfMonth, todayInRome } from '@/lib/stay-dates';

export const REPORT_PERIODS = ['thisYear', 'thisMonth', 'last3Months', 'last12Months', 'custom'] as const;
export type ReportPeriodChoice = (typeof REPORT_PERIODS)[number];

export interface ReportFilters {
  period: ReportPeriodChoice;
  days: ReportPeriod;
  compare: ReportComparison;
  propertyIds: readonly string[];
  currency: string;
}

const KEYS = { period: 'period', from: 'from', to: 'to', compare: 'compare', property: 'property', currency: 'currency' } as const;

function daysOf(period: Exclude<ReportPeriodChoice, 'custom'>, today: string): ReportPeriod {
  if (period !== 'last12Months') return presetPeriod(period, today);
  const month = startOfMonth(today);
  return { from: addMonths(month, -12), to: addDays(month, -1) };
}

function oneOf<T extends string>(value: string | null, options: readonly T[]): T {
  return options.find((option) => option === value) ?? options[0];
}

export function readReportFilters(params: URLSearchParams, today: string): ReportFilters {
  const period = oneOf(params.get(KEYS.period), REPORT_PERIODS);
  const currency = params.get(KEYS.currency) ?? '';
  return {
    period,
    days: period === 'custom' ? { from: params.get(KEYS.from) ?? '', to: params.get(KEYS.to) ?? '' } : daysOf(period, today),
    compare: oneOf(params.get(KEYS.compare), REPORT_COMPARISONS),
    propertyIds: [...new Set(params.getAll(KEYS.property))].sort(),
    currency: /^[A-Z]{3}$/.test(currency) ? currency : '',
  };
}

/** The address with the filters written in it, the defaults left out; whatever else the address holds stays. */
export function writeReportFilters(params: URLSearchParams, filters: ReportFilters): URLSearchParams {
  const next = new URLSearchParams(params);
  for (const key of Object.values(KEYS)) next.delete(key);
  if (filters.period !== REPORT_PERIODS[0]) next.set(KEYS.period, filters.period);
  if (filters.period === 'custom') {
    next.set(KEYS.from, filters.days.from);
    next.set(KEYS.to, filters.days.to);
  }
  if (filters.compare !== REPORT_COMPARISONS[0]) next.set(KEYS.compare, filters.compare);
  for (const id of filters.propertyIds) next.append(KEYS.property, id);
  if (filters.currency) next.set(KEYS.currency, filters.currency);
  return next;
}

export function useReportFilters() {
  const [params, setParams] = useSearchParams();
  const today = todayInRome();
  const text = params.toString();
  const filters = useMemo(() => readReportFilters(new URLSearchParams(text), today), [text, today]);
  const query = useMemo<ReportSuiteQuery | null>(
    () => (basicPeriodProblem(filters.days)
      ? null
      : { ...filters.days, compare: filters.compare, propertyIds: filters.propertyIds, currency: filters.currency }),
    [filters],
  );

  const change = useCallback(
    (part: Partial<ReportFilters>) => {
      setParams((current) => writeReportFilters(current, { ...readReportFilters(current, today), ...part }), { replace: true });
    },
    [setParams, today],
  );
  const clear = useCallback(
    () => setParams((current) => writeReportFilters(current, readReportFilters(new URLSearchParams(), today)), { replace: true }),
    [setParams, today],
  );
  return { filters, query, change, clear };
}
