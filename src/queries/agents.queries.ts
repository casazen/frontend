import { useState } from 'react';
import { useMutation, useMutationState, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { agentsApi } from '@/api/agents.api';
import { withoutRequest } from '@/features/marketplace/activation/use-sequential-run';
import i18n from '@/i18n/config';
import { getProblemMessage } from '@/lib/api-errors';
import type { AgentRealtimeEvent } from '@/features/notifications/agent-events';
import type {
  AgentFlowDetail,
  AgentMemoryFilters,
  AgentMemoryInput,
  AgentOrgSettings,
  AgentPortal,
  AgentPortalInput,
  AgentRequestConfirm,
  AgentRequestInput,
  AgentRunAnswer,
  AgentRunDetail,
  AgentRunFilters,
  UpdateAgentFlow,
} from '@/types/agents.types';

export const AGENTS_KEY = 'agents';
const FLOWS_KEY = [AGENTS_KEY, 'flows'] as const;
const RUNS_KEY = [AGENTS_KEY, 'runs'] as const;
const OVERVIEW_KEY = [AGENTS_KEY, 'overview'] as const;
const SETTINGS_KEY = [AGENTS_KEY, 'settings'] as const;
const ASSISTANT_KEY = [AGENTS_KEY, 'assistant'] as const;
const MEMORY_KEY = [AGENTS_KEY, 'memory'] as const;
const SUGGESTIONS_KEY = [AGENTS_KEY, 'suggestions'] as const;
const NOTICES_KEY = [AGENTS_KEY, 'notices'] as const;
const IMPROVEMENTS_KEY = [AGENTS_KEY, 'improvements'] as const;
const PORTALS_KEY = [AGENTS_KEY, 'portals'] as const;
const PORTAL_LIST_KEY = [...PORTALS_KEY, 'list'] as const;
const TEMPLATES_KEY = [AGENTS_KEY, 'templates'] as const;
const REQUESTS_KEY = [AGENTS_KEY, 'requests'] as const;
const WEBHOOK_KEY = [AGENTS_KEY, 'webhook'] as const;
const FLOW_WRITE_KEY = [AGENTS_KEY, 'write-flow'] as const;
const RUN_WRITE_KEY = [AGENTS_KEY, 'write-run'] as const;
const ROUTINES_KEY = ['routines'] as const;
const APPROVALS_KEY = ['approval-queue'] as const;

const STALE_TIME = 30_000;
/** The channel in real time says what changed; the page asks again by itself in case the channel is down. */
const SAFETY_RELOAD = 60_000;
const OPEN_RUN_RELOAD = 20_000;
const TRY_RELOAD = 2_500;

const fresh = { staleTime: STALE_TIME, refetchOnMount: 'always' as const };

function invalidate(client: QueryClient, ...keys: readonly (readonly string[])[]) {
  return Promise.all(keys.map((queryKey) => client.invalidateQueries({ queryKey })));
}

/** The work of a flow touches the list, its page, the runs, the questions and, for a flow that is a routine, the routine itself. */
function refreshFlows(client: QueryClient) {
  return invalidate(client, FLOWS_KEY, RUNS_KEY, OVERVIEW_KEY, NOTICES_KEY, IMPROVEMENTS_KEY, ROUTINES_KEY);
}

/** A job that is answered, stopped or asks again changes what waits in «Da approvare» too, and the numbers that count it. */
function refreshRuns(client: QueryClient) {
  return invalidate(client, RUNS_KEY, OVERVIEW_KEY, FLOWS_KEY, APPROVALS_KEY);
}

/** An access given to a site lets the jobs that waited for it go on. */
export function refreshPortals(client: QueryClient) {
  return invalidate(client, PORTALS_KEY, RUNS_KEY, OVERVIEW_KEY);
}

export function applyAgentEvent(client: QueryClient, event: AgentRealtimeEvent): void {
  if (event.kind === 'suggestion') void invalidate(client, SUGGESTIONS_KEY, OVERVIEW_KEY);
  else if (event.kind === 'notice') void invalidate(client, NOTICES_KEY, IMPROVEMENTS_KEY, FLOWS_KEY);
  else void refreshRuns(client);
}

export function refreshAgents(client: QueryClient): void {
  void invalidate(client, [AGENTS_KEY]);
}

function showProblem(fallbackKey: string) {
  return (error: unknown) => {
    toast.error(getProblemMessage(error, i18n.t) ?? i18n.t(fallbackKey));
  };
}

export function useAgentOverview(enabled = true) {
  return useQuery({ queryKey: OVERVIEW_KEY, queryFn: agentsApi.overview, enabled, ...fresh, refetchInterval: SAFETY_RELOAD });
}

export function agentFlowsQuery() {
  return { queryKey: [...FLOWS_KEY, 'list'], queryFn: () => agentsApi.flows.list(), ...fresh };
}

export function useAgentFlows(enabled = true) {
  return useQuery({ ...agentFlowsQuery(), enabled });
}

export function useAgentFlow(id: string) {
  return useQuery({ queryKey: [...FLOWS_KEY, 'detail', id], queryFn: () => agentsApi.flows.get(id), enabled: id !== '', ...fresh });
}

export function useAgentRuns(filters: AgentRunFilters = {}, enabled = true) {
  return useQuery({
    queryKey: [...RUNS_KEY, 'list', filters],
    queryFn: () => agentsApi.runs.list(filters),
    enabled,
    ...fresh,
    refetchInterval: SAFETY_RELOAD,
  });
}

const CLOSED_RUN: ReadonlySet<string> = new Set(['done', 'failed', 'cancelled']);

/** For the pages that read the steps of several jobs at once. */
export function agentRunQuery(id: string) {
  return { queryKey: [...RUNS_KEY, 'detail', id], queryFn: () => agentsApi.runs.get(id), ...fresh };
}

export function useAgentRun(id: string, enabled = true) {
  return useQuery({
    queryKey: [...RUNS_KEY, 'detail', id],
    queryFn: () => agentsApi.runs.get(id),
    enabled: enabled && id !== '',
    ...fresh,
    refetchInterval: (query) => (query.state.data && CLOSED_RUN.has(query.state.data.status) ? false : OPEN_RUN_RELOAD),
  });
}

export function useAgentSettings(enabled = true) {
  return useQuery({ queryKey: SETTINGS_KEY, queryFn: agentsApi.settings.get, enabled, ...fresh });
}

function useFlowWrite<TVariables, TResult>(
  mutationFn: (variables: TVariables) => Promise<TResult>,
  { errorKey, successKey }: { errorKey: string; successKey?: string },
) {
  const client = useQueryClient();
  return useMutation({
    mutationKey: FLOW_WRITE_KEY,
    mutationFn,
    onSuccess: (result) => {
      const flow = result as AgentFlowDetail | undefined;
      if (flow?.id && flow.steps) client.setQueryData([...FLOWS_KEY, 'detail', flow.id], flow);
      if (successKey) toast.success(i18n.t(successKey));
    },
    onError: showProblem(errorKey),
    // A refused write may mean that the flow changed under the page (`flow_version_conflict`): it is read again either way.
    onSettled: () => refreshFlows(client),
  });
}

export function useUpdateAgentFlow() {
  return useFlowWrite(({ id, changes }: { id: string; changes: UpdateAgentFlow }) => agentsApi.flows.update(id, changes), { errorKey: 'agents.errors.save' });
}

export function useActivateAgentFlow() {
  return useFlowWrite((id: string) => agentsApi.flows.activate(id), { errorKey: 'agents.errors.activate', successKey: 'agents.done.activated' });
}

export function usePauseAgentFlow() {
  return useFlowWrite((id: string) => agentsApi.flows.pause(id), { errorKey: 'agents.errors.pause', successKey: 'agents.done.paused' });
}

export function useRestoreAgentFlow() {
  return useFlowWrite(({ id, version }: { id: string; version: number }) => agentsApi.flows.restore(id, version), { errorKey: 'agents.errors.restore' });
}

export function useDuplicateAgentFlow() {
  return useFlowWrite((id: string) => agentsApi.flows.duplicate(id), { errorKey: 'agents.errors.duplicate', successKey: 'agents.done.duplicated' });
}

export function useDeleteAgentFlow() {
  const client = useQueryClient();
  return useMutation({
    mutationKey: FLOW_WRITE_KEY,
    mutationFn: (id: string) => agentsApi.flows.remove(id),
    onSuccess: () => {
      toast.success(i18n.t('agents.done.deleted'));
      // Not the page of the flow, still open while the app leaves it: it would ask for a flow that is gone.
      return invalidate(client, [...FLOWS_KEY, 'list'], RUNS_KEY, OVERVIEW_KEY, ROUTINES_KEY);
    },
    onError: showProblem('agents.errors.delete'),
  });
}

export function useAgentFlowBusy(): boolean {
  return useMutationState({ filters: { mutationKey: FLOW_WRITE_KEY, status: 'pending' } }).length > 0;
}

export function useTestAgentFlow() {
  return useMutation({ mutationFn: ({ id, subjectId }: { id: string; subjectId?: string }) => agentsApi.flows.test(id, subjectId) });
}

export function useRunAgentFlow() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, subjectType, subjectId }: { id: string; subjectType: string; subjectId: string }) => agentsApi.flows.run(id, subjectType, subjectId),
    onError: showProblem('agents.errors.run'),
    onSettled: () => refreshRuns(client),
  });
}

function useRunWrite<TVariables>(mutationFn: (variables: TVariables) => Promise<AgentRunDetail>, errorKey: string, successKey?: string) {
  const client = useQueryClient();
  return useMutation({
    mutationKey: RUN_WRITE_KEY,
    mutationFn,
    onSuccess: (run) => {
      if (run?.id) client.setQueryData([...RUNS_KEY, 'detail', run.id], run);
      if (successKey) toast.success(i18n.t(successKey));
    },
    onError: showProblem(errorKey),
    onSettled: () => refreshRuns(client),
  });
}

export function useAnswerAgentRun() {
  return useRunWrite(({ id, answer }: { id: string; answer: AgentRunAnswer }) => agentsApi.runs.answer(id, answer), 'agents.errors.answer', 'agents.done.answered');
}

export function useTakeOverAgentRun() {
  return useRunWrite((id: string) => agentsApi.runs.takeOver(id), 'agents.errors.takeOver', 'agents.done.takenOver');
}

export function useCancelAgentRun() {
  return useRunWrite((id: string) => agentsApi.runs.cancel(id), 'agents.errors.cancel', 'agents.done.cancelled');
}

export function useResumeAgentRun() {
  return useRunWrite((id: string) => agentsApi.runs.resume(id), 'agents.errors.resume', 'agents.done.resumed');
}

export function useSaveAgentSettings() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (settings: AgentOrgSettings) => agentsApi.settings.save(settings),
    onSuccess: () => {
      toast.success(i18n.t('agents.done.settingsSaved'));
      return invalidate(client, SETTINGS_KEY);
    },
    onError: showProblem('agents.errors.settings'),
  });
}

export function useAgentAssistant() {
  return useQuery({ queryKey: ASSISTANT_KEY, queryFn: agentsApi.assistant.get, ...fresh });
}

export function useAllowAgentAssistant() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (allowed: boolean) => agentsApi.assistant.allow(allowed),
    onSuccess: (link) => {
      client.setQueryData(ASSISTANT_KEY, link);
      toast.success(i18n.t(link.allowed ? 'agents.done.assistantOn' : 'agents.done.assistantOff'));
    },
    onError: showProblem('agents.errors.assistant'),
  });
}

function useWebhookTargetWrite<TVariables, TResult>(mutationFn: (variables: TVariables) => Promise<TResult>, errorKey: string) {
  const client = useQueryClient();
  return useMutation({ mutationFn, onError: showProblem(errorKey), onSettled: () => invalidate(client, SETTINGS_KEY, FLOWS_KEY) });
}

export function useAddWebhookTarget() {
  return useWebhookTargetWrite((address: string) => agentsApi.webhookTargets.create(address), 'agents.errors.webhookAdd');
}

export function useConfirmWebhookTarget() {
  return useWebhookTargetWrite(({ id, includesGuests }: { id: string; includesGuests: boolean }) => agentsApi.webhookTargets.confirm(id, includesGuests), 'agents.errors.webhookConfirm');
}

export function useNewWebhookSecret() {
  return useMutation({ mutationFn: (id: string) => agentsApi.webhookTargets.newSecret(id), gcTime: 0, onError: showProblem('agents.errors.webhookSecret') });
}

export function useRemoveWebhookTarget() {
  return useWebhookTargetWrite((id: string) => agentsApi.webhookTargets.remove(id), 'agents.errors.webhookRemove');
}

export function useAgentNotices(enabled = true) {
  return useQuery({ queryKey: NOTICES_KEY, queryFn: agentsApi.notices.list, enabled, ...fresh });
}

export function useSeeAgentNotice() {
  const client = useQueryClient();
  return useMutation({ mutationFn: (id: string) => agentsApi.notices.seen(id), onSettled: () => invalidate(client, NOTICES_KEY, FLOWS_KEY) });
}

/** The proposals come from a check at night: nothing says that one arrived, the pages that show them ask. */
export function useAgentImprovements(enabled = true) {
  return useQuery({ queryKey: IMPROVEMENTS_KEY, queryFn: agentsApi.improvements.list, enabled, ...fresh });
}

function useImprovementWrite<TResult>(write: (id: string) => Promise<TResult>) {
  const client = useQueryClient();
  // A refusal says that the flow changed in the meantime, or that somebody else answered: the lists are read again either way.
  return useMutation({ mutationFn: (id: string) => write(id), onError: showProblem('agents.errors.improvement'), onSettled: () => refreshFlows(client) });
}

export function useAcceptAgentImprovement() {
  return useImprovementWrite(agentsApi.improvements.accept);
}

export function useDismissAgentImprovement() {
  return useImprovementWrite(agentsApi.improvements.dismiss);
}

/** A request read again: after the page was reloaded, or while CasaZen tries the flow on the past cases. */
export function useAgentRequest(id: string | null, { trying = false }: { trying?: boolean } = {}) {
  return useQuery({
    queryKey: [...REQUESTS_KEY, id],
    queryFn: () => agentsApi.requests.get(id ?? ''),
    enabled: id !== null,
    retry: trying,
    gcTime: 0,
    staleTime: 0,
    refetchInterval: trying ? TRY_RELOAD : false,
  });
}

export function useSendAgentRequestFile() {
  return useMutation({ mutationFn: ({ id, file, questionId }: { id: string; file: File; questionId?: string }) => agentsApi.requests.sendFile(id, file, questionId) });
}

export function useAgentWebhook(flowId: string, enabled = true) {
  return useQuery({ queryKey: [...WEBHOOK_KEY, flowId], queryFn: () => agentsApi.flows.webhook(flowId), enabled, ...fresh });
}

export function useNewAgentWebhookKey() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (flowId: string) => agentsApi.flows.newWebhookKey(flowId),
    gcTime: 0,
    onError: showProblem('agents.errors.webhookKey'),
    onSettled: () => invalidate(client, WEBHOOK_KEY),
  });
}

export function useRemoveAgentWebhookKey() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (flowId: string) => agentsApi.flows.removeWebhookKey(flowId),
    onError: showProblem('agents.errors.webhookKeyRemove'),
    onSettled: () => invalidate(client, WEBHOOK_KEY),
  });
}

export function useAgentTemplates(language: string) {
  return useQuery({ queryKey: [...TEMPLATES_KEY, language], queryFn: () => agentsApi.templates.list(language), ...fresh });
}

export function useStartAgentTemplate() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ key, language }: { key: string; language: string }) => agentsApi.templates.start(key, language),
    // A refusal says that the plan, the permissions or the functions changed under the page: the list is read again.
    onError: () => invalidate(client, TEMPLATES_KEY),
  });
}

export function useCreateAgentRequest() {
  return useMutation({ mutationFn: (request: AgentRequestInput) => agentsApi.requests.create(request) });
}

export function useAnswerAgentRequest() {
  return useMutation({ mutationFn: ({ id, answer, questionId }: { id: string; answer: string; questionId?: string }) => agentsApi.requests.answer(id, answer, questionId) });
}

/** After an answer that got lost on the way: only the server knows whether it arrived. */
export function useReadAgentRequestAgain() {
  return useMutation({ mutationFn: (id: string) => agentsApi.requests.get(id), gcTime: 0 });
}

export function useConfirmAgentRequest() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, confirm }: { id: string; confirm: AgentRequestConfirm }) => agentsApi.requests.confirm(id, confirm),
    onSettled: () => refreshFlows(client),
  });
}

export function useAgentMemory(filters: AgentMemoryFilters = {}, enabled = true) {
  return useQuery({ queryKey: [...MEMORY_KEY, filters], queryFn: () => agentsApi.memory.list(filters), enabled, ...fresh });
}

function useMemoryWrite<TVariables, TResult>(mutationFn: (variables: TVariables) => Promise<TResult>) {
  const client = useQueryClient();
  return useMutation({ mutationFn, onError: showProblem('agents.errors.memory'), onSettled: () => invalidate(client, MEMORY_KEY, OVERVIEW_KEY) });
}

export function useAddAgentMemory() {
  return useMemoryWrite((item: AgentMemoryInput) => agentsApi.memory.create(item));
}

export function useUpdateAgentMemory() {
  return useMemoryWrite(({ id, changes }: { id: string; changes: Partial<AgentMemoryInput> }) => agentsApi.memory.update(id, changes));
}

export function useRemoveAgentMemory() {
  return useMemoryWrite((id: string) => agentsApi.memory.remove(id));
}

export function useConfirmAgentMemory() {
  return useMemoryWrite((id: string) => agentsApi.memory.confirm(id));
}

export function useRejectAgentMemory() {
  return useMemoryWrite((id: string) => agentsApi.memory.reject(id));
}

export function useAgentSuggestions(enabled = true) {
  return useQuery({ queryKey: SUGGESTIONS_KEY, queryFn: agentsApi.suggestions.list, enabled, ...fresh });
}

function useSuggestionWrite<TVariables, TResult>(mutationFn: (variables: TVariables) => Promise<TResult>, successKey?: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => { if (successKey) toast.success(i18n.t(successKey)); },
    onError: showProblem('agents.errors.suggestion'),
    onSettled: () => invalidate(client, SUGGESTIONS_KEY, OVERVIEW_KEY),
  });
}

export function useAcceptAgentSuggestion() {
  return useSuggestionWrite((id: string) => agentsApi.suggestions.accept(id));
}

export function useSnoozeAgentSuggestion() {
  return useSuggestionWrite((id: string) => agentsApi.suggestions.snooze(id), 'agents.done.putOff');
}

export function useDismissAgentSuggestion() {
  return useSuggestionWrite(({ id, forever }: { id: string; forever: boolean }) => agentsApi.suggestions.dismiss(id, forever));
}

export function useAgentPortals(enabled = true) {
  return useQuery({
    queryKey: PORTAL_LIST_KEY,
    queryFn: agentsApi.portals.list,
    enabled,
    refetchInterval: ({ state }) => (state.data?.some(({ status }) => status === 'testing') ? TRY_RELOAD : false),
    ...fresh,
  });
}

export function useAgentPortalSites(enabled = true) {
  return useQuery({ queryKey: [...PORTALS_KEY, 'sites'], queryFn: agentsApi.portals.sites, enabled, staleTime: 5 * STALE_TIME });
}

/** One connection. While CasaZen is on the site, or `watch` says that something is about to change there, it is read again every few seconds. */
export function useAgentPortal(id: string | null, watch = false) {
  const client = useQueryClient();
  return useQuery({
    queryKey: [...PORTALS_KEY, 'one', id],
    queryFn: async () => {
      const portal = await agentsApi.portals.get(id!);
      // The list under the panel must not say something older than the panel.
      client.setQueryData<AgentPortal[]>(PORTAL_LIST_KEY, (portals) => portals?.map((one) => (one.id === portal.id ? portal : one)));
      return portal;
    },
    enabled: id !== null,
    refetchInterval: ({ state }) => (watch || state.data?.status === 'testing' ? TRY_RELOAD : false),
    ...fresh,
  });
}

export function useAgentPortalAccesses(id: string) {
  return useQuery({ queryKey: [...PORTALS_KEY, 'accesses', id], queryFn: () => agentsApi.portals.accesses(id), ...fresh });
}

/** The letter to the office, to be read before it leaves. Its key is not under the one of the sites: once it has left there is no reason to prepare it again. */
export function useAgentPortalLetter(portalKey: string, propertyIds: string[]) {
  return useQuery({ queryKey: [AGENTS_KEY, 'portal-letter', portalKey, propertyIds], queryFn: () => agentsApi.portals.letter(portalKey, propertyIds, false), staleTime: STALE_TIME });
}

function usePortalWrite<TVariables, TResult>(mutationFn: (variables: TVariables) => Promise<TResult>) {
  const client = useQueryClient();
  return useMutation({ mutationFn, onError: showProblem('agents.errors.portal'), onSettled: () => refreshPortals(client) });
}

export function useSendAgentPortalLetter() {
  return usePortalWrite(({ portalKey, propertyIds }: { portalKey: string; propertyIds: string[] }) => agentsApi.portals.letter(portalKey, propertyIds, true));
}

export function useConnectAssistedPortal() {
  return usePortalWrite((portal: { portalKey: string; propertyIds: string[] }) => agentsApi.portals.create({ ...portal, accessKind: 'assisted' }));
}

export function useUpdateAgentPortal() {
  return usePortalWrite(({ id, ...changes }: { id: string } & Pick<AgentPortalInput, 'propertyIds' | 'allowedOperations' | 'delegateUserId'>) => agentsApi.portals.update(id, changes));
}

export function useTestAgentPortal() {
  return usePortalWrite((id: string) => agentsApi.portals.test(id));
}

export function useAskAgentPortalCode() {
  return usePortalWrite((id: string) => agentsApi.portals.askNewCode(id));
}

export function useOpenAgentPortalPage() {
  return usePortalWrite(({ id, size }: { id: string; size: { width: number; height: number } }) => agentsApi.portals.page.open(id, size));
}

export function useStopAgentPortalSpid() {
  return usePortalWrite((id: string) => agentsApi.portals.stopSpid(id));
}

export function useRevokeAgentPortal() {
  return usePortalWrite((id: string) => agentsApi.portals.revoke(id));
}

export function useRemoveAgentPortal() {
  return usePortalWrite((id: string) => agentsApi.portals.remove(id));
}

/**
 * Sends a password or a code. It is not a mutation: the cache of the mutations keeps what was sent, and an error of the client keeps its request. What is typed lives only in the
 * field, which empties itself before the call leaves.
 */
export function useSendPortalSecret<TSecret, TResult>(send: (secret: TSecret) => Promise<TResult>) {
  const client = useQueryClient();
  const [state, setState] = useState<{ busy: boolean; error: unknown }>({ busy: false, error: null });
  const run = async (secret: TSecret): Promise<TResult | null> => {
    setState({ busy: true, error: null });
    let result: TResult | null = null;
    let problem: unknown = null;
    try {
      result = await send(secret);
    } catch (error) {
      problem = withoutRequest(error);
    }
    await refreshPortals(client);
    setState({ busy: false, error: problem });
    return result;
  };
  return { ...state, run };
}
