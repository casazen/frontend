import { isFeatureEnabled } from '@/config/feature-flags';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { todayInRome } from '@/lib/stay-dates';
import { useOwnerSummary } from '@/queries/ownerPortal';
import type { OwnerDocument, OwnerDocumentReaderState, OwnerPortalSummary } from '@/types';
import { currentData } from './owner-portal-model';

export function currentRomeMonth(today = todayInRome()): { year: number; month: number } {
  return { year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) };
}

/** The summary of the current month, or `undefined` while it loads, when it fails or when the server does not offer it (404 with the flag off): the page then keeps its previous blocks. */
export function useCurrentOwnerSummary(): OwnerPortalSummary | undefined {
  const { flags } = useFeatureFlags();
  const enabled = isFeatureEnabled(flags, 'ownerPortalLayout') && isFeatureEnabled(flags, 'agencyTier') && isFeatureEnabled(flags, 'ownerBookingNet');
  const { year, month } = currentRomeMonth();
  return currentData(useOwnerSummary(year, month, enabled));
}

export function formatOccupancy(fraction: number, language: string): string {
  return new Intl.NumberFormat(language, { style: 'percent', maximumFractionDigits: 0 }).format(fraction);
}

const READER_ORDER: Record<OwnerDocumentReaderState, number> = { new: 0, read: 1, downloaded: 2 };

/** The documents with a reader state, those still to read first, then the most recently updated. */
export function documentsByReaderState(documents: readonly OwnerDocument[], limit: number): OwnerDocument[] {
  return documents
    .filter((document) => document.readerState !== undefined)
    .sort((a, b) => READER_ORDER[a.readerState ?? 'new'] - READER_ORDER[b.readerState ?? 'new'] || (a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : 0))
    .slice(0, limit);
}
