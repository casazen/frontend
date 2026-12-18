import type { StayJourney, StayJourneySettings, StayJourneySettingsUpdate, StayTaskList, StayTaskQuery } from '@/types/stay-journey.types';
import { ApiClient } from './client';

const booking = (id: string) => `/bookings/${encodeURIComponent(id)}`;

export const stayJourneyApi = {
  journey: (bookingId: string) => ApiClient.get<StayJourney>(`${booking(bookingId)}/stay-journey`),

  tasks: ({ type, ...query }: StayTaskQuery = {}) =>
    ApiClient.get<StayTaskList>('/stay-tasks', { ...query, ...(type?.length ? { type: type.join(',') } : {}) }),

  remindCheckIn: (bookingId: string) =>
    ApiClient.post<{ sentAt: string; nextAutomaticReminderAt: string | null }>(`${booking(bookingId)}/checkin/remind`),

  settings: () => ApiClient.get<StayJourneySettings>('/settings/stay-journey'),

  saveSettings: (body: StayJourneySettingsUpdate) => ApiClient.put<StayJourneySettings>('/settings/stay-journey', body),
};
