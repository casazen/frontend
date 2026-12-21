import type { ListState } from '@/components/shared/list-view/list-state';
import { addDays, formatStayDate, nightsBetween, parseStayDate } from '@/lib/stay-dates';
import { formatCurrency } from '@/lib/utils';
import type { GuestListCounts, GuestListParams, GuestListSort, GuestListStatus, GuestStayReference, GuestSummary } from '@/types';

export const GUEST_LIST_CHIPS: ReadonlyArray<{ id: string; status: GuestListStatus; count: keyof GuestListCounts }> = [
  { id: 'all', status: 'All', count: 'all' },
  { id: 'inHouse', status: 'InHouse', count: 'inHouse' },
  { id: 'arrivingSoon', status: 'ArrivingSoon', count: 'arrivingSoon' },
  { id: 'returning', status: 'Returning', count: 'returning' },
  { id: 'marketingConsent', status: 'MarketingConsent', count: 'marketingConsent' },
];

export const GUEST_LIST_DEFAULT_SORT: GuestListSort = 'NextArrival';

export const GUEST_LIST_OTHER_SORTS: readonly GuestListSort[] = ['Name', 'TotalSpent', 'Stays', 'LastStay', 'Recent'];

export type GuestListFilters = Pick<GuestListParams, 'status' | 'country' | 'language' | 'propertyId' | 'sort' | 'segmentId'>;

export const GUEST_GROUP_FILTER = 'group';

// The group is sent only to who may filter by it: an address with a group, opened by someone else, would otherwise be refused.
export function guestListFilters(state: Pick<ListState, 'chip' | 'filters'>, { groups = false }: { groups?: boolean } = {}): GuestListFilters {
  const group = groups ? state.filters[GUEST_GROUP_FILTER] : undefined;
  const status = GUEST_LIST_CHIPS.find((chip) => chip.id === state.chip)?.status ?? 'All';
  const sort = GUEST_LIST_OTHER_SORTS.find((value) => value === state.filters.order) ?? GUEST_LIST_DEFAULT_SORT;
  return {
    status,
    ...(state.filters.country ? { country: state.filters.country } : {}),
    ...(state.filters.language ? { language: state.filters.language } : {}),
    ...(state.filters.property ? { propertyId: state.filters.property } : {}),
    ...(group ? { segmentId: group } : {}),
    sort,
  };
}

export function guestListChipCounts(counts: GuestListCounts | null | undefined): Record<string, number> | undefined {
  if (!counts) return undefined;
  return Object.fromEntries(GUEST_LIST_CHIPS.map((chip) => [chip.id, counts[chip.count]]));
}

export type GuestStayStatus =
  | { kind: 'inHouse' }
  | { kind: 'arrivesToday' }
  | { kind: 'arrivesTomorrow' }
  | { kind: 'arrivesIn'; days: number }
  | { kind: 'leftToday' };

/** The stay the row shows: the current or next one first, the last one when the guest has none ahead. */
export function shownStay(guest: GuestSummary): { stay: GuestStayReference; next: boolean } | null {
  if (guest.nextStay) return { stay: guest.nextStay, next: true };
  if (guest.lastStay) return { stay: guest.lastStay, next: false };
  return null;
}

export function stayStatus(guest: GuestSummary, today: string): GuestStayStatus | null {
  const shown = shownStay(guest);
  if (!shown) return null;
  const checkIn = parseStayDate(shown.stay.checkInDate);
  const checkOut = parseStayDate(shown.stay.checkOutDate);
  if (!shown.next) return checkOut === today ? { kind: 'leftToday' } : null;
  if (guest.isInHouse || (checkIn && checkIn < today)) return { kind: 'inHouse' };
  if (checkIn === today) return { kind: 'arrivesToday' };
  if (checkIn === addDays(today, 1)) return { kind: 'arrivesTomorrow' };
  return checkIn ? { kind: 'arrivesIn', days: nightsBetween(today, checkIn) } : null;
}

type Translate = (key: string, options?: Record<string, unknown>) => string;

const CONSENT_CHANNEL_KEYS: Readonly<Record<string, string>> = {
  email: 'guests.insights.consent.channels.email',
  whatsapp: 'guests.insights.consent.channels.whatsapp',
};

export const appLocale = (language: string) => (language.startsWith('en') ? 'en-GB' : 'it-IT');

export function languageName(code: string | null | undefined, language: string): string {
  const value = code?.trim();
  if (!value) return '';
  try {
    return new Intl.DisplayNames([language], { type: 'language', fallback: 'code' }).of(value) ?? value.toUpperCase();
  } catch {
    return value.toUpperCase();
  }
}

export function guestStaysText(guest: GuestSummary, t: Translate): string {
  return typeof guest.staysCount === 'number' ? t('guests.insights.staysCount', { count: guest.staysCount }) : '—';
}

export function guestStayText(guest: GuestSummary, language: string): string {
  const shown = shownStay(guest);
  if (!shown) return '';
  const date = formatStayDate(parseStayDate(shown.stay.checkInDate), appLocale(language), { weekday: 'short', day: '2-digit', month: '2-digit' });
  return [date, shown.stay.propertyCode || shown.stay.propertyName].filter(Boolean).join(' · ');
}

export function guestSpentText(guest: GuestSummary, language: string, mixedLabel: string): string {
  if (typeof guest.totalSpent === 'number' && guest.totalSpentCurrency) return formatCurrency(guest.totalSpent, guest.totalSpentCurrency, appLocale(language));
  return (guest.staysCount ?? 0) > 0 ? mixedLabel : '—';
}

export function guestConsentText(guest: GuestSummary, t: Translate): string {
  if (!guest.marketingConsent) return '';
  if (guest.marketingConsent !== 'Granted') return t(`guests.insights.consent.${guest.marketingConsent}`);
  const channels = (guest.marketingConsentChannels ?? []).map((channel) => (CONSENT_CHANNEL_KEYS[channel] ? t(CONSENT_CHANNEL_KEYS[channel]) : channel));
  return channels.length > 0 ? t('guests.insights.consent.grantedWith', { channels: channels.join(', ') }) : t('guests.insights.consent.Granted');
}
