import { ApiClient } from './client';
import type {
  HostAutomation, HostAutomationCase, HostAutomationKind, HostAutomationProposal, HostAutomationRunResult, HostAutomationSettings, WorkLogSummary,
} from '@/types/host-automation.types';

export const hostAutomationsApi = {
  list: () => ApiClient.get<HostAutomation[]>('/host-automations'),

  save: (kind: HostAutomationKind, settings: HostAutomationSettings) => ApiClient.put<HostAutomation>(`/host-automations/${kind}`, settings),

  preview: (kind: HostAutomationKind, settings: HostAutomationSettings) =>
    ApiClient.post<HostAutomationCase[]>(`/host-automations/${kind}/preview`, settings),

  /** Does the work of one card with the saved settings: the answer says what really happened. */
  run: (kind: HostAutomationKind, subjectId: string) =>
    ApiClient.post<HostAutomationRunResult>(`/host-automations/${kind}/run`, { subjectId }),

  proposals: () => ApiClient.get<HostAutomationProposal[]>('/host-automations/proposals'),

  workLog: () => ApiClient.get<WorkLogSummary>('/dashboard/work-log'),
};
