import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { revenueStrategyApi } from '@/api/revenue-strategy.api';
import type { RevenuePeriodInput, RevenueStrategy, RevenueStrategyUpdate } from '@/types/revenue-strategy.types';

export const REVENUE_STRATEGY_KEY = ['org-settings', 'revenue-strategy'] as const;

export function useRevenueStrategy() {
  return useQuery({ queryKey: REVENUE_STRATEGY_KEY, queryFn: () => revenueStrategyApi.get(), retry: false });
}

function useStrategyWrite<T>(write: (input: T) => Promise<RevenueStrategy>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: T) => write(input),
    // Every answer is the whole strategy: one write at a time, or an older answer that arrives last would hide the newer one.
    scope: { id: 'revenue-strategy' },
    onSuccess: async (strategy) => {
      await client.cancelQueries({ queryKey: REVENUE_STRATEGY_KEY });
      client.setQueryData(REVENUE_STRATEGY_KEY, strategy);
    },
  });
}

/** What is written starts from the strategy as it is now: with the one read when the page opened, a value a colleague changed meanwhile would go back. */
export const useSaveRevenueStrategy = () =>
  useStrategyWrite(async (updateOf: (latest: RevenueStrategy) => RevenueStrategyUpdate) => revenueStrategyApi.save(updateOf(await revenueStrategyApi.get())));

export const useSaveRevenuePeriod = () =>
  useStrategyWrite(({ id, body }: { id?: string; body: RevenuePeriodInput }) => (id ? revenueStrategyApi.updatePeriod(id, body) : revenueStrategyApi.createPeriod(body)));

export const useDeleteRevenuePeriod = () => useStrategyWrite(revenueStrategyApi.removePeriod);
