import { keepPreviousData, queryOptions } from '@tanstack/react-query';
import { guestsApi } from '@/api/guests.api';
import type { GuestListFilters } from './guest-list-insights';

export const GUEST_DRAWER_KIND = 'guest';
export const GUESTS_PAGE_SIZE = 20;

export const guestPagePath = (id: string) => `/app/short-rent/guests/${encodeURIComponent(id)}`;

/** One page of Ospiti as the list asks for it: the panel over the list reads the same page to move to the previous and the next guest. */
export const guestsPageQuery = (search: string, page: number, filters?: GuestListFilters) =>
  queryOptions({
    queryKey: ['guests', { search, page, ...filters }],
    queryFn: () => guestsApi.getAll({ search: search || undefined, page, pageSize: GUESTS_PAGE_SIZE, ...filters }),
    placeholderData: keepPreviousData,
  });
