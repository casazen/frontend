import { keepPreviousData, useQuery, type QueryClient } from '@tanstack/react-query';
import { longRentAgendaApi } from '@/api/long-rent-agenda.api';
import type { LongRentDeadlinesParams } from '@/types';

const LONG_RENT_OVERVIEW_KEY = 'long-rent-overview';
const LONG_RENT_DEADLINES_KEY = 'long-rent-deadlines';

export function refreshLongRentAgenda(client: QueryClient) {
  void client.invalidateQueries({ queryKey: [LONG_RENT_OVERVIEW_KEY] });
  void client.invalidateQueries({ queryKey: [LONG_RENT_DEADLINES_KEY] });
}

export function useLongRentOverview(options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: [LONG_RENT_OVERVIEW_KEY],
    queryFn: () => longRentAgendaApi.getOverview(),
    refetchOnMount: 'always',
    enabled: options.enabled,
  });
}

export function useLongRentDeadlines(params: LongRentDeadlinesParams, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: [LONG_RENT_DEADLINES_KEY, params],
    queryFn: () => longRentAgendaApi.getDeadlines(params),
    placeholderData: keepPreviousData,
    refetchOnMount: 'always',
    enabled: options.enabled,
  });
}
