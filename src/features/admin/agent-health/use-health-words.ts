import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { momentText } from '@/features/agents/agents-model';
import { formatRomeDateTime } from '@/lib/stay-dates';

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;

const keyOf = (code: string) => code.replaceAll('.', '_');

/** Codes, numbers and times of the page in words. A code CasaZen has no words for gets a general sentence: the code itself is always shown beside it. */
export function useHealthWords() {
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  return useMemo(() => {
    // `useGrouping: 'always'`: without it Italian writes 5900 and 12.400 in the same column.
    const integer = new Intl.NumberFormat(language, { useGrouping: 'always', maximumFractionDigits: 0 });
    const percent = new Intl.NumberFormat(language, { style: 'percent', maximumFractionDigits: 0 });
    const unit = (value: number, name: 'second' | 'minute' | 'hour', digits: number, display: 'short' | 'long') =>
      new Intl.NumberFormat(language, { style: 'unit', unit: name, unitDisplay: display, minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value);
    const word = (group: string, code: string) => {
      const key = `agents.health.${group}.${keyOf(code)}`;
      return i18n.exists(key) ? t(key) : null;
    };
    const duration = (ms: number | null, display: 'short' | 'long' = 'short') => {
      if (ms === null) return '—';
      if (ms < MINUTE) return unit(ms / SECOND, 'second', ms < 10 * SECOND ? 1 : 0, display);
      return ms < 2 * HOUR ? unit(ms / MINUTE, 'minute', 0, display) : unit(ms / HOUR, 'hour', 1, display);
    };

    const time = (instant: string) => formatRomeDateTime(instant, language, { hour: '2-digit', minute: '2-digit' });

    return {
      number: (value: number | null) => (value === null ? '—' : integer.format(value)),
      percent: (value: number) => percent.format(value / 100),
      duration,
      minutes: (value: number | null, display?: 'short' | 'long') => duration(value === null ? null : value * MINUTE, display),
      time,
      date: (instant: string) => formatRomeDateTime(instant, language, { day: 'numeric', month: 'short', year: 'numeric' }),
      dateTime: (instant: string) => formatRomeDateTime(instant, language, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
      moment: (instant: string, which: 'only' | 'first' | 'last' = 'only') => {
        const { key, values } = momentText(instant, language);
        return t(key.replace('agents.moment', `agents.health.moment.${which}`), { ...values, time: time(instant) });
      },
      reason: (code: string) => word('reasons', code) ?? word('reasonFamily', code.split('.')[0]) ?? t('agents.health.unknownReason'),
      tool: (name: string) => word('tools', name) ?? name,
      specialist: (key: string | null) => word('specialists', key ?? 'coordinator') ?? key ?? '',
      service: (code: string) => word('serviceReason', code) ?? t('agents.health.unknownReason'),
      round: (code: string) => word('tests.reason', code) ?? t('agents.health.unknownReason'),
      result: (code: string) => word('tests.result', code) ?? t('agents.health.unknownReason'),
      problem: (code: string) => word('tests.problem', code) ?? t('agents.health.unknownReason'),
    };
  }, [t, i18n, language]);
}

export type HealthWords = ReturnType<typeof useHealthWords>;
