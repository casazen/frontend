import { guestsApi } from '@/api/guests.api';
import { csvFileName, csvSeparatorFor, downloadCsv, listToCsv } from '@/components/shared/list-view/list-csv';
import type { ListDefinition } from '@/components/shared/list-view/list-types';
import type { GuestSummary } from '@/types';
import type { GuestListFilters } from './guest-list-insights';

/** The most the API gives in one page (`GuestsController.MaxPageSize`). */
const EXPORT_PAGE_SIZE = 100;
/** A bound on the reads of one export, so that a huge registry cannot keep the page busy for minutes. */
export const EXPORT_MAX_PAGES = 100;

export async function fetchGuestsForExport(search: string, filters?: GuestListFilters): Promise<{ rows: GuestSummary[]; truncated: boolean }> {
  const rows: GuestSummary[] = [];
  let total = 0;
  for (let page = 1; page <= EXPORT_MAX_PAGES; page += 1) {
    const result = await guestsApi.getAll({ search: search || undefined, page, pageSize: EXPORT_PAGE_SIZE, ...filters });
    rows.push(...result.items);
    total = result.totalCount;
    if (result.items.length < EXPORT_PAGE_SIZE || rows.length >= total) break;
  }
  return { rows, truncated: rows.length < total };
}

/** «Esporta» of the guest list: every guest that matches the search and the filters, not only the page on the screen, with every column of the list. */
export async function exportGuests(
  list: ListDefinition<GuestSummary>,
  search: string,
  language: string,
  filters?: GuestListFilters,
): Promise<{ count: number; truncated: boolean }> {
  const { rows, truncated } = await fetchGuestsForExport(search, filters);
  downloadCsv(csvFileName(list), listToCsv(list.columns, rows, csvSeparatorFor(list, language)));
  return { count: rows.length, truncated };
}
