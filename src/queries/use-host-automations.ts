import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { hostAutomationsApi } from '@/api/host-automations.api';
import type { HostAutomationKind, HostAutomationSettings } from '@/types/host-automation.types';

const KEY = 'host-automations';
const WORK_LOG_KEY = 'work-log';

export function useHostAutomations(enabled = true) {
  return useQuery({ queryKey: [KEY], queryFn: hostAutomationsApi.list, enabled, staleTime: 30_000 });
}

export function useAutomationProposals(enabled = true) {
  return useQuery({ queryKey: [KEY, 'proposals'], queryFn: hostAutomationsApi.proposals, enabled, staleTime: 30_000 });
}

export function useAutomationFollowing(enabled = true) {
  return useQuery({ queryKey: [KEY, 'following'], queryFn: hostAutomationsApi.following, enabled, staleTime: 30_000 });
}

export function useAutomationHistory(kind: HostAutomationKind, enabled = true) {
  return useQuery({ queryKey: [KEY, 'history', kind], queryFn: () => hostAutomationsApi.history(kind), enabled, staleTime: 30_000 });
}

export function usePreviewHostAutomation() {
  return useMutation({
    mutationFn: ({ kind, settings }: { kind: HostAutomationKind; settings: HostAutomationSettings }) => hostAutomationsApi.preview(kind, settings),
  });
}

export function useWorkLog(enabled = true) {
  return useQuery({ queryKey: [WORK_LOG_KEY], queryFn: hostAutomationsApi.workLog, enabled, staleTime: 15_000, refetchOnMount: 'always' });
}

export function useSaveHostAutomation() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ kind, settings }: { kind: HostAutomationKind; settings: HostAutomationSettings }) => hostAutomationsApi.save(kind, settings),
    onSuccess: () => client.invalidateQueries({ queryKey: [KEY] }),
  });
}

export function useRunHostAutomation() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ kind, subjectId, send }: { kind: HostAutomationKind; subjectId: string; send?: boolean }) => hostAutomationsApi.run(kind, subjectId, send),
    // What was done by the automation changes the lists of the Cruscotto, whichever the answer says.
    onSettled: () => Promise.all([[KEY], [WORK_LOG_KEY], ['dashboard'], ['internal-activities'], ['bookings'], ['stay-tasks'], ['stay-journey'], ['service-requests']].map((queryKey) => client.invalidateQueries({ queryKey }))),
  });
}
