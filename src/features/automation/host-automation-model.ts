import type { TFunction } from 'i18next';
import { formatMoney } from '@/lib/money-format';
import { formatStayDate } from '@/lib/stay-dates';
import type {
  HostAutomation, HostAutomationCase, HostAutomationMode, HostAutomationRunResult, HostAutomationSettings, RequestCondition,
} from '@/types/host-automation.types';
import type { HostKind } from './automation-model';

interface KindShape {
  days: readonly number[];
  modes: readonly HostAutomationMode[];
  where: 'homes' | 'owners' | null;
}

export const HOST_SHAPE: Readonly<Record<HostKind, KindShape>> = {
  requests: { days: [0], modes: ['Prepare', 'Automatic'], where: null },
  balances: { days: [3, 7], modes: ['Automatic', 'Prepare'], where: null },
  guestDocuments: { days: [3, 1], modes: ['Automatic', 'Trial'], where: 'homes' },
  ownerDocuments: { days: [30, 14], modes: ['Automatic', 'Prepare'], where: 'owners' },
};

export const REQUEST_CONDITIONS: readonly RequestCondition[] = ['AllChecks', 'FreeDates', 'Any'];

export function settingsOf(kind: HostKind, saved: HostAutomation | undefined): HostAutomationSettings {
  const { days, modes } = HOST_SHAPE[kind];
  return {
    enabled: true,
    mode: saved?.enabled && modes.includes(saved.mode) ? saved.mode : modes[0],
    daysBefore: saved && days.includes(saved.daysBefore) ? saved.daysBefore : days[0],
    condition: saved?.condition ?? 'AllChecks',
    propertyIds: saved?.propertyIds ?? [],
    ownerIds: saved?.ownerIds ?? [],
  };
}

/** The server accepts requests by itself only when every check has to pass. */
export function withMode(settings: HostAutomationSettings, mode: HostAutomationMode): HostAutomationSettings {
  return { ...settings, mode, condition: mode === 'Automatic' ? 'AllChecks' : settings.condition };
}

export function caseSubject(item: HostAutomationCase, kind: HostKind, locale: string): string {
  const day = (date: string) => formatStayDate(date, locale, { day: 'numeric', month: 'short' });
  const stay = kind === 'requests' && item.arrival && item.departure ? `${day(item.arrival)} – ${day(item.departure)}` : null;
  return [item.subject, item.propertyName, stay].filter(Boolean).join(', ');
}

export function caseText(item: HostAutomationCase, t: TFunction, locale: string): string {
  if (item.rating !== null && (item.code === 'would_propose' || item.code === 'would_accept')) {
    return t(`automationMore.case.${item.code}_rated`, { rating: item.rating.toLocaleString(locale, { maximumFractionDigits: 1 }) });
  }
  if (item.code === 'would_send' && item.on) {
    const date = formatStayDate(item.on, locale, { day: 'numeric', month: 'long' });
    const day = t(/^(8|11)\b/.test(date) ? 'automationMore.case.onElided' : 'automationMore.case.on', { date });
    return item.amount !== null
      ? t('automationMore.case.would_send_amount', { day, amount: formatMoney(item.amount, item.currency, locale, t) })
      : t('automationMore.case.would_send', { day });
  }
  return t([`automationMore.case.${item.code}`, 'automationMore.case.other']);
}

/** What really happened to the card the automation was started from. */
export function startedText(result: HostAutomationRunResult, t: TFunction): string {
  return t([`automationMore.started.${result.code}`, `automationMore.started.${result.outcome}`]);
}

export const isDone = (result: HostAutomationRunResult): boolean => result.outcome === 'Sent' || result.outcome === 'Accepted';
