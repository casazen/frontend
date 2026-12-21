import type { StatusTone } from '@/lib/status-dictionary';
import { problemCodeOf } from '@/lib/agency-finance';
import { endOfMonth } from '@/lib/stay-dates';
import type {
  OwnerMonthlyLine,
  OwnerMonthlyProperty,
  OwnerMonthlyStatement,
  OwnerMonthlyTransfer,
  OwnerPayoutScheduleRow,
  OwnerPropertyBalance,
  OwnerTransferState,
} from '@/types/owner-monthly-statement.types';
import { OWNER_MONTHLY_LINE_KINDS, OWNER_TRANSFER_STATES } from '@/types/owner-monthly-statement.types';
import { OWNER_CLOSE_PATH, periodParam, toCents, type Period } from '../owner-accounting-model';

export const OWNER_STATEMENT_PATH = `${OWNER_CLOSE_PATH}/statement`;
export const PAYOUT_SCHEDULE_PATH = `${OWNER_CLOSE_PATH}/payouts`;
export const PROPERTY_BALANCES_PATH = `${OWNER_CLOSE_PATH}/balances`;
export const WIRE_TRANSFERS_PATH = '/app/account/wire-transfers';

export const PERIOD_INVALID = 'owner_period_invalid';
export const SCHEDULE_INVALID = 'owner_payout_schedule_invalid';

export function hasProblem(error: unknown, code: string): boolean {
  return problemCodeOf(error) === code;
}

export function closeOwnerPath(ownerId: string, year: number, month: number): string {
  return `${OWNER_CLOSE_PATH}?period=${periodParam({ year, month })}&owner=${encodeURIComponent(ownerId)}`;
}

export function monthRange(period: Period): { from: string; to: string } {
  const from = `${periodParam(period)}-01`;
  return { from, to: endOfMonth(from) };
}

export function propertyCode(property: Pick<OwnerMonthlyProperty, 'shortCode' | 'name'>): string {
  return property.shortCode?.trim() || property.name;
}

export function lineKindOf(kind: string): (typeof OWNER_MONTHLY_LINE_KINDS)[number] {
  return (OWNER_MONTHLY_LINE_KINDS as readonly string[]).includes(kind) ? (kind as (typeof OWNER_MONTHLY_LINE_KINDS)[number]) : 'Other';
}

export function transferStateOf(state: string): OwnerTransferState {
  return (OWNER_TRANSFER_STATES as readonly string[]).includes(state) ? (state as OwnerTransferState) : 'Recorded';
}

export const TRANSFER_TONE: Record<OwnerTransferState, StatusTone> = {
  Recorded: 'neutral',
  Scheduled: 'info',
  Sent: 'warning',
  Paid: 'success',
};

const currencyRank = (currency: string) => (currency === 'EUR' ? 0 : 1);

export function byCurrency(a: string, b: string): number {
  return currencyRank(a) - currencyRank(b) || a.localeCompare(b);
}

export interface CurrencyGroup<T> {
  currency: string;
  rows: T[];
}

export function groupByCurrency<T extends { currency: string }>(rows: readonly T[]): CurrencyGroup<T>[] {
  const groups = new Map<string, T[]>();
  for (const row of rows) groups.set(row.currency, [...(groups.get(row.currency) ?? []), row]);
  return [...groups].sort(([a], [b]) => byCurrency(a, b)).map(([currency, items]) => ({ currency, rows: items }));
}

export function sumOf(amounts: readonly number[]): number {
  return amounts.reduce((cents, amount) => cents + toCents(amount), 0) / 100;
}

export function bookingsNetOf(property: OwnerMonthlyProperty, currency: string): number {
  return sumOf(property.bookings.filter((booking) => booking.currency === currency).map((booking) => booking.net));
}

export interface AfterNet {
  transfers: OwnerMonthlyTransfer[];
  withholding: number;
  saldo: number | null;
}

// A partial grant of the owner portal answers no transfers and no saldo: say nothing then, never a saldo of zero.
export function afterNetOf(statement: OwnerMonthlyStatement, currency: string): AfterNet | null {
  const transfers = statement.transfers.filter((transfer) => transfer.currency === currency);
  const saldo = statement.saldo.find((entry) => entry.currency === currency);
  if (transfers.length === 0 && !saldo) return null;
  return { transfers, withholding: sumOf(transfers.map((transfer) => Math.abs(transfer.withholding))), saldo: saldo ? saldo.amount : null };
}

export function propertiesIn(statement: OwnerMonthlyStatement, currency: string): Array<{ property: OwnerMonthlyProperty; ownerNet: number }> {
  return statement.properties.flatMap((property) => {
    const total = property.totals.find((entry) => entry.currency === currency);
    return total ? [{ property, ownerNet: total.ownerNet }] : [];
  });
}

export function linesIn(lines: readonly OwnerMonthlyLine[], currency: string): OwnerMonthlyLine[] {
  return lines.filter((line) => line.currency === currency);
}

export interface BalanceCard {
  currency: string;
  due: number;
  dueCount: number;
  debit: number;
  debitCount: number;
}

export function balanceCards(balances: readonly OwnerPropertyBalance[]): BalanceCard[] {
  return groupByCurrency(balances).map(({ currency, rows }) => {
    const due = rows.filter((row) => row.balance > 0);
    const debit = rows.filter((row) => row.balance < 0);
    return {
      currency,
      due: sumOf(due.map((row) => row.balance)),
      dueCount: due.length,
      debit: sumOf(debit.map((row) => row.balance)),
      debitCount: debit.length,
    };
  });
}

export function nextPayout(rows: readonly OwnerPayoutScheduleRow[]): { date: string; owners: string[] } | null {
  const upcoming = rows.filter((row) => row.upcoming);
  if (upcoming.length === 0) return null;
  const date = upcoming.map((row) => row.date).sort()[0];
  const owners = [...new Set(upcoming.filter((row) => row.date === date).map((row) => row.ownerName).filter(Boolean))];
  return { date, owners };
}

export type ScheduleStateFilter = OwnerTransferState | 'all';

export function scheduleStateFilterOf(value: string | null): ScheduleStateFilter {
  return value && (OWNER_TRANSFER_STATES as readonly string[]).includes(value) ? (value as OwnerTransferState) : 'all';
}
