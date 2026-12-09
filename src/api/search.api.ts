import { ApiClient } from './client';

export const GLOBAL_SEARCH_MIN_QUERY_LENGTH = 2;
export const GLOBAL_SEARCH_MAX_QUERY_LENGTH = 64;

export interface GlobalSearchHit {
  type: string;
  id: string;
  title: string;
  subtitle: string | null;
  destination: string;
}

export interface GlobalSearchGroup {
  type: string;
  hasMore: boolean;
  items: GlobalSearchHit[];
}

export interface GlobalSearchResponse {
  groups: GlobalSearchGroup[];
}

export const searchApi = {
  search: (query: string, options: { limit?: number; signal?: AbortSignal } = {}) =>
    ApiClient.get<GlobalSearchResponse>(
      '/search',
      { q: query, ...(options.limit ? { limit: options.limit } : {}) },
      { signal: options.signal },
    ),
};
