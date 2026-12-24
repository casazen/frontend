import type { TFunction } from 'i18next';
import type { ReportSuiteFrame } from '@/api/report-suite.api';
import { formatStayDate } from '@/lib/stay-dates';

export interface SuiteFormat {
  /** Whole units: the tiles and the charts. */
  money: (value: number) => string;
  moneyExact: (value: number) => string;
  signedMoney: (value: number) => string;
  /** `value` is a share between 0 and 1. */
  percent: (value: number, decimals?: number) => string;
  number: (value: number, decimals?: number) => string;
  day: (value: string) => string;
  month: (value: string) => string;
  /** The period of the report as a name: the year when it is a whole year. */
  currentName: string;
  comparisonName: string;
  /** «sul 2025», «su un anno fa», «sul periodo prima»: what a change is measured on. */
  onComparison: string;
}

function wholeYear(days: { from: string; to: string } | null): string | null {
  if (!days) return null;
  const year = days.from.slice(0, 4);
  return days.from === `${year}-01-01` && days.to === `${year}-12-31` ? year : null;
}

export function suiteFormat(locale: string, frame: ReportSuiteFrame, t: TFunction): SuiteFormat {
  const { currency, period, comparison } = frame;
  const whole = new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: 0, useGrouping: 'always' });
  const exact = new Intl.NumberFormat(locale, { style: 'currency', currency, useGrouping: 'always' });
  const signed = new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: 0, signDisplay: 'exceptZero', useGrouping: 'always' });
  const range = (days: { from: string; to: string }) =>
    wholeYear(days)
    ?? `${formatStayDate(days.from, locale, { day: 'numeric', month: 'short' })} – ${formatStayDate(days.to, locale, { day: 'numeric', month: 'short', year: 'numeric' })}`;
  const comparedYear = wholeYear(comparison);
  const yearBefore = comparison !== null && Number(comparison.from.slice(0, 4)) === Number(period.from.slice(0, 4)) - 1
    && comparison.from.slice(5) === period.from.slice(5);

  return {
    money: (value) => whole.format(value),
    moneyExact: (value) => exact.format(value),
    signedMoney: (value) => signed.format(value),
    percent: (value, decimals = 0) => new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: decimals }).format(value),
    number: (value, decimals = 0) => new Intl.NumberFormat(locale, { maximumFractionDigits: decimals, useGrouping: 'always' }).format(value),
    day: (value) => formatStayDate(value, locale, { day: 'numeric', month: 'short' }),
    month: (value) => formatStayDate(value, locale, { month: 'short' }),
    currentName: range(period),
    comparisonName: comparison ? range(comparison) : '',
    onComparison: comparedYear
      ? t('reportsSuite.delta.onYear', { year: comparedYear })
      : t(yearBefore ? 'reportsSuite.delta.onYearAgo' : 'reportsSuite.delta.onPrevious'),
  };
}

/** The change in percent; null when there is nothing to compare with. */
export function percentChange(current: number | null | undefined, previous: number | null | undefined): number | null {
  if (current === null || current === undefined || previous === null || previous === undefined || previous <= 0) return null;
  return ((current - previous) / previous) * 100;
}

/** The change in points of two shares between 0 and 1. */
export function pointsChange(current: number | null | undefined, previous: number | null | undefined): number | null {
  if (current === null || current === undefined || previous === null || previous === undefined) return null;
  return (current - previous) * 100;
}
