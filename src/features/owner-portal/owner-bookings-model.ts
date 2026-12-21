import { buildCsv, type CsvSeparator } from '@/components/shared/list-view/list-csv';
import type { OwnerBookingCountBy, OwnerBookingCurrency, OwnerBookingNetStatus, OwnerBookingRow, OwnerOwnStayRow } from '@/types';

export const COUNT_BY: readonly OwnerBookingCountBy[] = ['departure', 'arrival', 'nights'];
export type NetStatusFilter = 'all' | OwnerBookingNetStatus;
export const NET_STATUS_FILTERS: readonly NetStatusFilter[] = ['all', 'Estimate', 'Final'];

const DAY = /^\d{4}-\d{2}-\d{2}$/;

function lastDayOf(year: number, month: number): string {
  const day = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function monthOf(day: string): { from: string; to: string } {
  const year = Number(day.slice(0, 4));
  const month = Number(day.slice(5, 7));
  return { from: `${day.slice(0, 7)}-01`, to: lastDayOf(year, month) };
}

export function shiftMonth(from: string, delta: number): { from: string; to: string } {
  const index = Number(from.slice(0, 4)) * 12 + Number(from.slice(5, 7)) - 1 + delta;
  const year = Math.floor(index / 12);
  const month = (index % 12) + 1;
  return monthOf(`${year}-${String(month).padStart(2, '0')}-01`);
}

/** The period in the address when both ends are days in order, otherwise the month of today (the API's own default). */
export function periodOf(from: string | null, to: string | null, today: string): { from: string; to: string } {
  if (from && to && DAY.test(from) && DAY.test(to) && from <= to) return { from, to };
  return monthOf(today);
}

export function countByOf(value: string | null): OwnerBookingCountBy {
  return (COUNT_BY as readonly string[]).includes(value ?? '') ? (value as OwnerBookingCountBy) : 'departure';
}

export function netStatusOf(value: string | null): NetStatusFilter {
  return (NET_STATUS_FILTERS as readonly string[]).includes(value ?? '') ? (value as NetStatusFilter) : 'all';
}

export interface ShownCurrency {
  currency: string;
  rows: OwnerBookingRow[];
  totals: { stay: number; net: number; estimate: number; nights: number };
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Totals are summed from the rows on screen, so a filter on the state of the net never shows a total of rows that are hidden. Currencies are never added together. */
export function shownCurrencies(groups: readonly OwnerBookingCurrency[], status: NetStatusFilter): ShownCurrency[] {
  return groups
    .map((group) => {
      const rows = status === 'all' ? group.rows : group.rows.filter((row) => row.status === status);
      const sum = (pick: (row: OwnerBookingRow) => number) => round(rows.reduce((total, row) => total + pick(row), 0));
      return {
        currency: group.currency,
        rows,
        totals: {
          stay: sum((row) => row.stay),
          net: sum((row) => row.net),
          estimate: sum((row) => (row.status === 'Estimate' ? row.net : 0)),
          nights: rows.reduce((total, row) => total + row.nightsInPeriod, 0),
        },
      };
    })
    .filter((group) => group.rows.length > 0);
}

export function nightsByProperty(groups: readonly ShownCurrency[]): { name: string; nights: number }[] {
  const nights = new Map<string, number>();
  for (const row of groups.flatMap((group) => group.rows)) nights.set(row.propertyName, (nights.get(row.propertyName) ?? 0) + row.nightsInPeriod);
  return [...nights].map(([name, count]) => ({ name, nights: count }));
}

export function bookingsCsv(groups: readonly ShownCurrency[], header: readonly string[], statusLabel: (status: OwnerBookingNetStatus) => string, channelLabel: (channel: string) => string, separator: CsvSeparator): string {
  const lines = groups.flatMap((group) =>
    group.rows.map((row) => [
      row.bookingRef, row.propertyShortCode ?? '', row.propertyName, row.arrival, row.departure, row.nights, row.nightsInPeriod, channelLabel(row.channel),
      row.stay, row.channelCommission, row.agencyCommission, row.costs, row.net, statusLabel(row.status), group.currency,
    ]),
  );
  return buildCsv(header, lines, separator);
}

export type BookingOrOwnStay = { own: false; row: OwnerBookingRow } | { own: true; stay: OwnerOwnStayRow };

/** An own stay goes in the table of the currency of its property; one whose property has no booking in the period is listed apart. Own stays carry no amounts. */
export function placeOwnStays(groups: readonly { currency: string; rows: readonly OwnerBookingRow[] }[], ownStays: readonly OwnerOwnStayRow[]) {
  const byCurrency = new Map<string, OwnerOwnStayRow[]>();
  const apart: OwnerOwnStayRow[] = [];
  for (const stay of ownStays) {
    const group = groups.find((item) => item.rows.some((row) => row.propertyId === stay.propertyId));
    if (!group) apart.push(stay);
    else byCurrency.set(group.currency, [...(byCurrency.get(group.currency) ?? []), stay]);
  }
  return { byCurrency, apart };
}

export function withOwnStays(rows: readonly OwnerBookingRow[], ownStays: readonly OwnerOwnStayRow[]): BookingOrOwnStay[] {
  const items: BookingOrOwnStay[] = [...rows.map((row) => ({ own: false as const, row })), ...ownStays.map((stay) => ({ own: true as const, stay }))];
  const arrival = (item: BookingOrOwnStay) => (item.own ? item.stay.arrival : item.row.arrival);
  return items.sort((a, b) => (arrival(a) < arrival(b) ? -1 : arrival(a) > arrival(b) ? 1 : 0));
}
