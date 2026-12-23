import type {
  OwnerMonthlyStatement,
  OwnerPayoutSchedule,
  OwnerPayoutScheduleQuery,
  OwnerPortalMonthlyStatements,
  OwnerPropertyBalance,
} from '@/types/owner-monthly-statement.types';
import { ApiClient } from './client';

export const ownerMonthlyStatementApi = {
  getStatement: (ownerId: string, period: string) =>
    ApiClient.get<OwnerMonthlyStatement>(`/owners/${encodeURIComponent(ownerId)}/statements/${encodeURIComponent(period)}`),
  getPortalStatements: (period: string) =>
    ApiClient.get<OwnerPortalMonthlyStatements>(`/owner-portal/monthly-statements/${encodeURIComponent(period)}`),
  getPayoutSchedule: ({ from, to, ownerId }: OwnerPayoutScheduleQuery) =>
    ApiClient.get<OwnerPayoutSchedule>('/owner-accounting/payout-schedule', { from, to, ...(ownerId ? { ownerId } : {}) }),
  getPropertyBalances: (ownerId?: string) =>
    ApiClient.get<OwnerPropertyBalance[]>('/owner-accounting/property-balances', ownerId ? { ownerId } : undefined),
};
