import type { RevenuePeriodInput, RevenueStrategy, RevenueStrategyHouse, RevenueStrategyUpdate } from '@/types/revenue-strategy.types';
import type { DemoRequest } from './agents-server';

const STRATEGY_PATH = '/orgs/me/revenue-strategy';
const PERIODS_PATH = `${STRATEGY_PATH}/periods`;
const CHANGED_BY = { userId: 'demo-host', displayName: 'Marta R.' };

const house = (propertyId: string, code: string, name: string, nightlyRate: number, priceFloor: number | null, priceCeiling: number | null): RevenueStrategyHouse =>
  ({ propertyId, code, name, nightlyRate, currency: 'EUR', priceFloor, priceCeiling });

const HOUSES = [
  house('demo-house-vul', 'VUL', 'Villa Ulivo TEST', 180, 120, 320),
  house('demo-house-cgl', 'CGL', 'Casa Glicine TEST', 95, 70, 160),
  house('demo-house-lim', 'LIM', 'Limonaia TEST', 110, null, null),
  house('demo-house-blr', 'BLR', 'Baita Larice TEST', 140, 150, 260),
];

const START: RevenueStrategy = {
  priority: 'balanced', targetOccupancyPercent: 70, lastMinuteDays: 7, maxDropPercent: 20, maxRaisePercent: 30, minNightsAtLeast: 1, minNightsAtMost: 7,
  updatedAt: '2026-12-27T09:00:00Z', updatedBy: CHANGED_BY,
  houses: HOUSES,
  periods: [
    { id: 'demo-period-fair', name: 'Sagra di San Giovanni TEST', from: '2027-06-20', to: '2027-06-24', demand: 'high', propertyIds: HOUSES.slice(0, 3).map(({ propertyId }) => propertyId) },
    { id: 'demo-period-high', name: 'Alta stagione', from: '2027-07-01', to: '2027-08-31', demand: 'high', propertyIds: null },
    { id: 'demo-period-low', name: 'Novembre', from: '2027-11-03', to: '2027-11-30', demand: 'low', propertyIds: null },
  ],
};

let kept = START;

export function forgetDemoRevenueStrategy(): void {
  kept = START;
}

function save(change: Partial<RevenueStrategy>): { status: number; data: RevenueStrategy } {
  const periods = [...(change.periods ?? kept.periods)].sort((first, second) => first.from.localeCompare(second.from));
  kept = { ...kept, ...change, periods, updatedAt: new Date().toISOString(), updatedBy: CHANGED_BY };
  return { status: 200, data: kept };
}

export function answerDemoRevenueStrategy({ method, path, body }: Pick<DemoRequest, 'method' | 'path'> & { body: unknown }): { status: number; data?: unknown } | null {
  if (path === STRATEGY_PATH) {
    if (method === 'get') return { status: 200, data: kept };
    if (method !== 'put') return null;
    const { houses, ...values } = body as RevenueStrategyUpdate;
    return save({ ...values, houses: kept.houses.map((saved) => ({ ...saved, ...houses.find(({ propertyId }) => propertyId === saved.propertyId) })) });
  }
  if (path === PERIODS_PATH && method === 'post') return save({ periods: [...kept.periods, { ...(body as RevenuePeriodInput), id: crypto.randomUUID() }] });
  if (!path.startsWith(`${PERIODS_PATH}/`)) return null;
  const id = path.slice(PERIODS_PATH.length + 1);
  if (!kept.periods.some((period) => period.id === id)) return { status: 404 };
  if (method === 'put') return save({ periods: kept.periods.map((period) => (period.id === id ? { ...(body as RevenuePeriodInput), id } : period)) });
  return method === 'delete' ? save({ periods: kept.periods.filter((period) => period.id !== id) }) : null;
}
