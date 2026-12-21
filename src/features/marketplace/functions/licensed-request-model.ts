import type { MarketplaceEntryDetail, MarketplaceFunctionBulkRequest } from '@/types';

export const LICENSED_STEP = { function: 'function', ask: 'ask' } as const;

export type LicensedRequestValues = Record<string, never>;

export const LICENSED_REQUEST_DEFAULTS: LicensedRequestValues = {};

export const LICENSED_DRAFT_VERSION = 2;

export interface LicensedContext {
  moduleCode: string;
  entry: MarketplaceEntryDetail | undefined;
  entryStatus: 'pending' | 'error' | 'ready';
}

export function licensedWizardId(moduleCode: string): string {
  return `marketplace-licensed-${moduleCode}`;
}

export type RequestOutcome = 'requested' | 'alreadyActive' | 'nothingToAsk';

export function requestOutcome(result: MarketplaceFunctionBulkRequest | undefined): RequestOutcome {
  if (!result) return 'nothingToAsk';
  if (result.requested.length > 0) return 'requested';
  return result.alreadyActive.length > 0 ? 'alreadyActive' : 'nothingToAsk';
}

export function costTextOf(cost: { text: string | null } | undefined): string | null {
  const text = cost?.text?.trim();
  return text ? text : null;
}
