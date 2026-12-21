import type { OwnerPortalStatement } from '@/types';
import { monthOf } from './owner-bookings-model';
import { currencyCode } from './owner-statement-model';

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export interface StatementRange {
  from: string;
  to: string;
}

/** The days in the address, each kept only when it is a day; an empty end leaves that side open. */
export function statementRangeOf(from: string | null, to: string | null): StatementRange {
  return { from: from && DAY.test(from) ? from : '', to: to && DAY.test(to) ? to : '' };
}

/** A statement is in the range when its month touches it: a statement covers its whole month. */
export function statementsInRange(statements: readonly OwnerPortalStatement[], range: StatementRange): OwnerPortalStatement[] {
  return statements.filter((statement) => {
    const month = monthOf(`${statement.year}-${String(statement.month).padStart(2, '0')}-01`);
    return (!range.from || month.to >= range.from) && (!range.to || month.from <= range.to);
  });
}

export interface StatementCurrencyTotal {
  currency: string;
  count: number;
  net: number;
}

/** The net of the statements in force, one total per currency (euro and francs are never added); a superseded version is not counted twice. */
export function statementTotals(statements: readonly OwnerPortalStatement[]): StatementCurrencyTotal[] {
  const totals = new Map<string, { count: number; cents: number }>();
  for (const statement of statements) {
    if (statement.superseded) continue;
    const code = currencyCode(statement.currency) ?? '';
    const total = totals.get(code) ?? { count: 0, cents: 0 };
    total.count += 1;
    total.cents += Math.round(statement.totals.net * 100);
    totals.set(code, total);
  }
  return [...totals].map(([currency, total]) => ({ currency, count: total.count, net: total.cents / 100 }));
}
