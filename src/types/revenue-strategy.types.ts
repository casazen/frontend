import type { SettingsLastChange } from './settings-audit.types';

export const REVENUE_PRIORITIES = ['fill', 'balanced', 'price'] as const;
export type RevenuePriority = (typeof REVENUE_PRIORITIES)[number];

export const PERIOD_DEMANDS = ['high', 'low'] as const;
export type PeriodDemand = (typeof PERIOD_DEMANDS)[number];

export interface RevenueStrategyValues {
  priority: RevenuePriority;
  targetOccupancyPercent: number | null;
  lastMinuteDays: number | null;
  maxDropPercent: number | null;
  maxRaisePercent: number | null;
  minNightsAtLeast: number | null;
  minNightsAtMost: number | null;
}

export interface RevenueStrategyHouseLimits {
  propertyId: string;
  priceFloor: number | null;
  priceCeiling: number | null;
}

export interface RevenueStrategyHouse extends RevenueStrategyHouseLimits {
  name: string;
  code: string | null;
  nightlyRate: number;
  currency: string;
}

export interface RevenuePeriodInput {
  name: string;
  from: string;
  to: string;
  demand: PeriodDemand;
  propertyIds: string[] | null;
}

export interface RevenuePeriod extends RevenuePeriodInput {
  id: string;
}

export interface RevenueStrategy extends RevenueStrategyValues, SettingsLastChange {
  houses: RevenueStrategyHouse[];
  periods: RevenuePeriod[];
}

export interface RevenueStrategyUpdate extends RevenueStrategyValues {
  houses: RevenueStrategyHouseLimits[];
}
