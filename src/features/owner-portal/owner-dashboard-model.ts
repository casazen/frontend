import { addDays, nightsBetween } from '@/lib/stay-dates';
import type { OwnerBookingCurrency, OwnerBookingNetStatus, OwnerCalendarRange, OwnerPortalStatement, OwnerStay } from '@/types';
import { sortedStatements } from './owner-statement-model';

export type StripKind = OwnerCalendarRange['kind'];

export const STRIP_LETTER_KEY: Record<StripKind, string> = {
  available: 'ownerPortal.layout.dashboard.strip.letter.available',
  occupied: 'ownerPortal.layout.dashboard.strip.letter.occupied',
  blocked: 'ownerPortal.layout.dashboard.strip.letter.blocked',
  ownerStay: 'ownerPortal.layout.dashboard.strip.letter.ownerStay',
};

export const STRIP_KIND_CELL: Record<StripKind, string> = {
  available: 'bg-card',
  occupied: 'bg-muted',
  blocked: 'bg-[color:var(--color-warning-soft,#fef4e2)]',
  ownerStay: 'bg-[var(--resident-tint)]',
};

export const STRIP_LEGEND: readonly StripKind[] = ['occupied', 'ownerStay', 'blocked', 'available'];

export interface StripDay {
  date: string;
  kind: StripKind | null;
}

/** The 14 nights from `from`: a night belongs to the range that starts on or before it and ends after it; a night with no range is outside the ownership and has no state. */
export function stripDays(from: string, ranges: readonly OwnerCalendarRange[], count = 14): StripDay[] {
  return Array.from({ length: count }, (_, index) => {
    const date = addDays(from, index);
    const range = ranges.find((item) => item.start <= date && date < item.end);
    return { date, kind: range?.kind ?? null };
  });
}

/** The statements in force of the most recent month: one per agency and currency, never a superseded version. */
export function latestStatements(statements: readonly OwnerPortalStatement[]): OwnerPortalStatement[] {
  const current = sortedStatements(statements).filter((statement) => !statement.superseded);
  const first = current[0];
  if (!first) return [];
  return current.filter((statement) => statement.year === first.year && statement.month === first.month);
}

interface UpcomingBase {
  key: string;
  propertyName: string;
  propertyCode: string;
  arrival: string;
  departure: string;
  nights: number;
}

export type UpcomingRow =
  | (UpcomingBase & { own: false; channel: string; net: number; currency: string; status: OwnerBookingNetStatus })
  | (UpcomingBase & { own: true });

const OWN_STAY_SHOWN: ReadonlySet<OwnerStay['state']> = new Set(['confirmed', 'approved_syncing']);

/** The bookings and the owner's own approved stays that arrive between `from` and `to`, by arrival. An own stay has no amount and no channel. */
export function upcomingStays(currencies: readonly OwnerBookingCurrency[], stays: readonly OwnerStay[], from: string, to: string): UpcomingRow[] {
  const bookings: UpcomingRow[] = currencies.flatMap((group) =>
    group.rows
      .filter((row) => row.arrival >= from && row.arrival <= to)
      .map((row) => ({
        key: `b-${row.bookingRef}`,
        own: false as const,
        propertyName: row.propertyName,
        propertyCode: row.propertyShortCode || row.propertyName,
        arrival: row.arrival,
        departure: row.departure,
        nights: row.nights,
        channel: row.channel,
        net: row.net,
        currency: group.currency,
        status: row.status,
      })),
  );
  const own: UpcomingRow[] = stays
    .filter((stay) => OWN_STAY_SHOWN.has(stay.state) && stay.startDate >= from && stay.startDate <= to)
    .map((stay) => {
      const code = bookings.find((row) => row.propertyName === stay.propertyName)?.propertyCode;
      return {
        key: `s-${stay.id}`,
        own: true as const,
        propertyName: stay.propertyName,
        propertyCode: code ?? stay.propertyName,
        arrival: stay.startDate,
        departure: stay.endDate,
        nights: stay.nights || nightsBetween(stay.startDate, stay.endDate),
      };
    });
  return [...bookings, ...own].sort((a, b) => (a.arrival < b.arrival ? -1 : a.arrival > b.arrival ? 1 : a.key < b.key ? -1 : 1));
}

/** «Villa Ulivo e Chalet Arolla» up to three properties; past that the greeting says «i tuoi immobili». */
export function greetingPlaces(names: readonly string[], language: string, fallback: string): string {
  if (names.length === 0 || names.length > 3) return fallback;
  return new Intl.ListFormat(language, { style: 'long', type: 'conjunction' }).format(names);
}

export function firstNameOf(user: { given_name?: string; name?: string } | undefined): string {
  const given = user?.given_name?.trim();
  if (given) return given;
  const name = user?.name?.trim() ?? '';
  return name.includes('@') ? '' : (name.split(/\s+/)[0] ?? '');
}
