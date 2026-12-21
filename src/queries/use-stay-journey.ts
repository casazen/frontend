import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { stayJourneyApi } from '@/api/stay-journey.api';
import type { StayJourneySettingsUpdate, StayTaskQuery } from '@/types/stay-journey.types';

export const STAY_JOURNEY_KEY = 'stay-journey';
export const STAY_TASKS_KEY = 'stay-tasks';
const STAY_SETTINGS_KEY = ['settings', 'stay-journey'] as const;

export function useStayJourney(bookingId: string, enabled = true) {
  return useQuery({
    queryKey: [STAY_JOURNEY_KEY, bookingId],
    queryFn: () => stayJourneyApi.journey(bookingId),
    enabled: enabled && bookingId !== '',
    staleTime: 30_000,
  });
}

export function useStayTasks(query: StayTaskQuery, enabled = true) {
  return useQuery({
    queryKey: [STAY_TASKS_KEY, query],
    queryFn: () => stayJourneyApi.tasks(query),
    enabled,
    staleTime: 30_000,
    refetchOnWindowFocus: true,
    placeholderData: keepPreviousData,
  });
}

export function useRemindCheckIn(bookingId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => stayJourneyApi.remindCheckIn(bookingId),
    onSuccess: () => invalidateStayWork(client, bookingId),
  });
}

export function invalidateStayWork(client: ReturnType<typeof useQueryClient>, bookingId?: string) {
  return Promise.all([
    client.invalidateQueries({ queryKey: [STAY_TASKS_KEY] }),
    client.invalidateQueries({ queryKey: bookingId ? [STAY_JOURNEY_KEY, bookingId] : [STAY_JOURNEY_KEY] }),
    client.invalidateQueries({ queryKey: ['checkin-queue'] }),
  ]);
}

export function useStayJourneySettings(enabled = true) {
  return useQuery({ queryKey: STAY_SETTINGS_KEY, queryFn: () => stayJourneyApi.settings(), enabled });
}

export function useSaveStayJourneySettings() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: StayJourneySettingsUpdate) => stayJourneyApi.saveSettings(body),
    onSuccess: (saved) => {
      client.setQueryData(STAY_SETTINGS_KEY, saved);
      void client.invalidateQueries({ queryKey: [STAY_JOURNEY_KEY] });
      void client.invalidateQueries({ queryKey: [STAY_TASKS_KEY] });
    },
  });
}
