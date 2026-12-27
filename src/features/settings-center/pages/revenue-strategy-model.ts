import { isStayDate, nightsBetween } from '@/lib/stay-dates';
import type {
  PeriodDemand,
  RevenuePeriod,
  RevenuePeriodInput,
  RevenuePriority,
  RevenueStrategy,
  RevenueStrategyHouse,
  RevenueStrategyUpdate,
  RevenueStrategyValues,
} from '@/types/revenue-strategy.types';
import { isNumberBetween, numberOf, numberText } from '../components/settings-draft';

export type StrategyNumberField = Exclude<keyof RevenueStrategyValues, 'priority'>;

export interface StrategyRule {
  key: StrategyNumberField;
  min: number;
  max: number;
  hint?: boolean;
}

export const GOAL_RULES: readonly StrategyRule[] = [
  { key: 'targetOccupancyPercent', min: 10, max: 100, hint: true },
  { key: 'lastMinuteDays', min: 1, max: 60, hint: true },
];

export const LIMIT_RULES: readonly StrategyRule[] = [
  { key: 'maxDropPercent', min: 1, max: 90, hint: true },
  { key: 'maxRaisePercent', min: 1, max: 200, hint: true },
  { key: 'minNightsAtLeast', min: 1, max: 30 },
  { key: 'minNightsAtMost', min: 1, max: 30 },
];

const NUMBER_RULES = [...GOAL_RULES, ...LIMIT_RULES];

export const PRICE_MIN = 0.01;
export const PRICE_MAX = 100_000;

export const PERIOD_NAME_MAX = 80;
export const PERIOD_MAX_DAYS = 366;
export const PERIODS_MAX = 60;

export type StrategyDraft = Record<string, string>;

export const floorKey = (propertyId: string) => `floor:${propertyId}`;
export const ceilingKey = (propertyId: string) => `ceiling:${propertyId}`;

export function priceText(value: number | null, language: string): string {
  if (value === null) return '';
  return new Intl.NumberFormat(language, { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false }).format(value);
}

const GROUPED_PRICE = /^[1-9]\d{0,2}(?:(?:\.\d{3})+(?:,\d{1,2})?|(?:,\d{3})+(?:\.\d{1,2})?)$/;

/** A price written with the thousands apart, «1.200,50» or «1,200.50», as the plain number the settings read. */
function ungrouped(price: string): string {
  const text = price.trim();
  return GROUPED_PRICE.test(text) ? text.replace(/[.,](?=\d{3})/g, '') : text;
}

const priceOf = (text: string) => numberOf(ungrouped(text));

export function strategyDraft(strategy: RevenueStrategy, language: string): StrategyDraft {
  return {
    priority: strategy.priority,
    ...Object.fromEntries(NUMBER_RULES.map((rule) => [rule.key, numberText(strategy[rule.key], language)])),
    ...Object.fromEntries(strategy.houses.flatMap((house) => [
      [floorKey(house.propertyId), priceText(house.priceFloor, language)],
      [ceilingKey(house.propertyId), priceText(house.priceCeiling, language)],
    ])),
  };
}

export type StrategyError =
  | { code: 'range'; min: number; max: number }
  | { code: 'atLeastOverAtMost' }
  | { code: 'floorOverCeiling' };

const outOfRange = (text: string, min: number, max: number, integer: boolean): StrategyError | null =>
  isNumberBetween(text, min, max, integer) ? null : { code: 'range', min, max };

function firstOverSecond(low: number | null, high: number | null): boolean {
  return low !== null && high !== null && low > high;
}

export function strategyErrors(draft: StrategyDraft, houses: readonly RevenueStrategyHouse[]): Record<string, StrategyError> {
  const errors: Record<string, StrategyError> = {};
  for (const rule of NUMBER_RULES) {
    const error = outOfRange(draft[rule.key], rule.min, rule.max, true);
    if (error) errors[rule.key] = error;
  }
  if (!errors.minNightsAtLeast && !errors.minNightsAtMost && firstOverSecond(numberOf(draft.minNightsAtLeast), numberOf(draft.minNightsAtMost))) {
    errors.minNightsAtLeast = { code: 'atLeastOverAtMost' };
  }
  for (const { propertyId } of houses) {
    const [floor, ceiling] = [floorKey(propertyId), ceilingKey(propertyId)];
    const floorError = outOfRange(ungrouped(draft[floor]), PRICE_MIN, PRICE_MAX, false);
    const ceilingError = outOfRange(ungrouped(draft[ceiling]), PRICE_MIN, PRICE_MAX, false);
    if (floorError) errors[floor] = floorError;
    if (ceilingError) errors[ceiling] = ceilingError;
    if (!floorError && !ceilingError && firstOverSecond(priceOf(draft[floor]), priceOf(draft[ceiling]))) errors[floor] = { code: 'floorOverCeiling' };
  }
  return errors;
}

export function isBaseUnderFloor(house: RevenueStrategyHouse, draft: StrategyDraft): boolean {
  const floor = priceOf(draft[floorKey(house.propertyId)]);
  return floor !== null && house.nightlyRate < floor;
}

export function strategyUpdate(draft: StrategyDraft, saved: StrategyDraft, houses: readonly RevenueStrategyHouse[]): RevenueStrategyUpdate {
  const changed = (key: string) => draft[key] !== saved[key];
  return {
    priority: draft.priority as RevenuePriority,
    ...(Object.fromEntries(NUMBER_RULES.map((rule) => [rule.key, numberOf(draft[rule.key])])) as Record<StrategyNumberField, number | null>),
    houses: houses
      .filter(({ propertyId }) => changed(floorKey(propertyId)) || changed(ceilingKey(propertyId)))
      .map(({ propertyId }) => ({
        propertyId,
        priceFloor: priceOf(draft[floorKey(propertyId)]),
        priceCeiling: priceOf(draft[ceilingKey(propertyId)]),
      })),
  };
}

const plain = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function matchesHouse(house: Pick<RevenueStrategyHouse, 'name' | 'code'>, search: string): boolean {
  const words = plain(search.trim());
  return words === '' || plain(`${house.code ?? ''} ${house.name}`).includes(words);
}

export interface PeriodDraft {
  name: string;
  from: string;
  to: string;
  demand: PeriodDemand;
  everyHouse: boolean;
  propertyIds: string[];
}

export function periodDraft(period: RevenuePeriod | undefined, houses: readonly RevenueStrategyHouse[]): PeriodDraft {
  const known = new Set(houses.map((house) => house.propertyId));
  return {
    name: period?.name ?? '',
    from: period?.from ?? '',
    to: period?.to ?? '',
    demand: period?.demand ?? 'high',
    everyHouse: !period || period.propertyIds === null,
    propertyIds: period?.propertyIds?.filter((id) => known.has(id)) ?? [],
  };
}

export interface PeriodErrors {
  name?: 'name';
  from?: 'required';
  to?: 'required' | 'endBeforeStart' | 'tooLong';
  properties?: 'noProperty';
}

function endError(from: string, to: string): PeriodErrors['to'] {
  if (!isStayDate(to)) return 'required';
  if (!isStayDate(from)) return undefined;
  if (to < from) return 'endBeforeStart';
  // Both ends count, as in the other periods the server limits to 366 days.
  return nightsBetween(from, to) + 1 > PERIOD_MAX_DAYS ? 'tooLong' : undefined;
}

export function periodErrors(draft: PeriodDraft): PeriodErrors {
  const errors: PeriodErrors = {};
  if (draft.name.trim() === '') errors.name = 'name';
  if (!isStayDate(draft.from)) errors.from = 'required';
  const to = endError(draft.from, draft.to);
  if (to) errors.to = to;
  if (!draft.everyHouse && draft.propertyIds.length === 0) errors.properties = 'noProperty';
  return errors;
}

export function periodInput(draft: PeriodDraft): RevenuePeriodInput {
  return {
    name: draft.name.trim(),
    from: draft.from,
    to: draft.to,
    demand: draft.demand,
    propertyIds: draft.everyHouse ? null : draft.propertyIds,
  };
}
