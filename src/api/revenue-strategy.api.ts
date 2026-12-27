import type { RevenuePeriodInput, RevenueStrategy, RevenueStrategyUpdate } from '@/types/revenue-strategy.types';
import { ApiClient } from './client';

const STRATEGY_PATH = '/orgs/me/revenue-strategy';
const period = (id: string) => `${STRATEGY_PATH}/periods/${encodeURIComponent(id)}`;

export const revenueStrategyApi = {
  get: () => ApiClient.get<RevenueStrategy>(STRATEGY_PATH),
  save: (body: RevenueStrategyUpdate) => ApiClient.put<RevenueStrategy>(STRATEGY_PATH, body),
  createPeriod: (body: RevenuePeriodInput) => ApiClient.post<RevenueStrategy>(`${STRATEGY_PATH}/periods`, body),
  updatePeriod: (id: string, body: RevenuePeriodInput) => ApiClient.put<RevenueStrategy>(period(id), body),
  removePeriod: (id: string) => ApiClient.delete<RevenueStrategy>(period(id)),
};
