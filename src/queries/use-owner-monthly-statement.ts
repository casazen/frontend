import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ownerMonthlyStatementApi } from '@/api/owner-monthly-statement.api';
import type { OwnerPayoutScheduleQuery } from '@/types/owner-monthly-statement.types';
import { OWNER_ACCOUNTING_KEY } from './use-owner-accounting';

export const ownerMonthlyKeys = {
  statement: (ownerId: string, period: string) => [OWNER_ACCOUNTING_KEY, 'monthly-statement', ownerId, period] as const,
  payoutSchedule: (query: OwnerPayoutScheduleQuery) => [OWNER_ACCOUNTING_KEY, 'payout-schedule', query] as const,
  propertyBalances: (ownerId: string | undefined) => [OWNER_ACCOUNTING_KEY, 'property-balances', ownerId ?? 'all'] as const,
};

export function useOwnerMonthlyStatement(ownerId: string | undefined, period: string) {
  return useQuery({
    queryKey: ownerMonthlyKeys.statement(ownerId ?? '', period),
    queryFn: () => ownerMonthlyStatementApi.getStatement(ownerId ?? '', period),
    enabled: Boolean(ownerId),
    refetchOnMount: 'always',
  });
}

export function useOwnerPayoutSchedule(query: OwnerPayoutScheduleQuery) {
  return useQuery({
    queryKey: ownerMonthlyKeys.payoutSchedule(query),
    queryFn: () => ownerMonthlyStatementApi.getPayoutSchedule(query),
    placeholderData: keepPreviousData,
    refetchOnMount: 'always',
  });
}

export function useOwnerPropertyBalances(ownerId: string | undefined) {
  return useQuery({
    queryKey: ownerMonthlyKeys.propertyBalances(ownerId),
    queryFn: () => ownerMonthlyStatementApi.getPropertyBalances(ownerId),
    placeholderData: keepPreviousData,
    refetchOnMount: 'always',
  });
}
