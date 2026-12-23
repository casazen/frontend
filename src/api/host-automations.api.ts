import { ApiClient } from './client';
import type {
  HostAutomation, HostAutomationCase, HostAutomationFollowUp, HostAutomationHistoryItem, HostAutomationKind, HostAutomationProposal, HostAutomationRunResult, HostAutomationSettings, WorkLogSummary,
} from '@/types/host-automation.types';

export const hostAutomationsApi = {
  list: () => ApiClient.get<HostAutomation[]>('/host-automations'),

  save: (kind: HostAutomationKind, settings: HostAutomationSettings) => ApiClient.put<HostAutomation>(`/host-automations/${kind}`, settings),

  preview: (kind: HostAutomationKind, settings: HostAutomationSettings) =>
    ApiClient.post<HostAutomationCase[]>(`/host-automations/${kind}/preview`, settings),

  /** Does the work of one card with the saved settings: the answer says what really happened. `send` sends what was only prepared. */
  run: (kind: HostAutomationKind, subjectId: string, send = false) =>
    ApiClient.post<HostAutomationRunResult>(`/host-automations/${kind}/run`, { subjectId, send }),

  proposals: () => ApiClient.get<HostAutomationProposal[]>('/host-automations/proposals'),

  following: () => ApiClient.get<HostAutomationFollowUp[]>('/host-automations/following'),

  history: (kind: HostAutomationKind) => ApiClient.get<HostAutomationHistoryItem[]>(`/host-automations/${kind}/history`),

  todayOrder: () => ApiClient.get<{ order: string[] | null }>('/me/today-order'),

  saveTodayOrder: (order: string[]) => ApiClient.put<{ order: string[] | null }>('/me/today-order', { order }),

  workLog: () => ApiClient.get<WorkLogSummary>('/dashboard/work-log'),
};
