import type { LongRentDeadline, LongRentLeaseCounters } from '@/types';

/** Dates shown in the overview: a few, because the whole agenda is one click away. */
const UPCOMING_LIMIT = 4;

export interface ContractGroup {
  chip: 'active' | 'preparing' | 'expiring' | 'ended';
  count: number;
  labelKey: string;
  hintKey: string;
}

export function contractGroups(leases: LongRentLeaseCounters): ContractGroup[] {
  return [
    { chip: 'preparing', count: leases.inPreparation, labelKey: 'longRentOverview.contracts.groups.preparing', hintKey: 'longRentOverview.contracts.groups.preparingHint' },
    { chip: 'active', count: leases.active, labelKey: 'longRentOverview.contracts.groups.active', hintKey: 'longRentOverview.contracts.groups.activeHint' },
    { chip: 'expiring', count: leases.expiring, labelKey: 'longRentOverview.contracts.groups.expiring', hintKey: 'longRentOverview.contracts.groups.expiringHint' },
    { chip: 'ended', count: leases.ended, labelKey: 'longRentOverview.contracts.groups.ended', hintKey: 'longRentOverview.contracts.groups.endedHint' },
  ];
}

export function contractsTotal(leases: LongRentLeaseCounters): number {
  return leases.active + leases.inPreparation + leases.ended;
}

export function upcomingDeadlines(items: readonly LongRentDeadline[]): LongRentDeadline[] {
  const ordered = [...items].sort((a, b) => a.date.localeCompare(b.date));
  const other = ordered.filter((item) => item.type !== 'Rent').slice(0, UPCOMING_LIMIT);
  // Keep the four contract deadlines visible even when many rents have the same due date.
  const rents = ordered.filter((item) => item.type === 'Rent').slice(0, Math.max(1, UPCOMING_LIMIT - other.length));
  return [...other, ...rents].sort((a, b) => a.date.localeCompare(b.date));
}
