import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { agentsApi } from '@/api/agents.api';
import { useCommercialProfile } from '@/hooks/use-commercial-profile';
import { getProblemMessage } from '@/lib/api-errors';
import { useAgentRequest, useAnswerAgentRequest, useConfirmAgentRequest, useCreateAgentRequest, useSendAgentRequestFile } from '@/queries/agents.queries';
import type { AgentAutonomy, AgentRequestState } from '@/types/agents.types';
import type { AgentBuilderRequest } from '../agents-screens';
import { stageOf, type BuilderChoice, type BuilderStage, type BuilderView } from './builder-model';
import { conversationKey, openRequest, savedRequestId, useBuilderStore, useConversation, type BuilderConversation } from './builder-store';

export interface Builder {
  request: AgentBuilderRequest;
  state: AgentRequestState | null;
  stage: BuilderStage;
  choice: BuilderChoice;
  draft: string;
  busy: boolean;
  problem: string | null;
  /** The conversation was left and is being taken up again. */
  resumed: boolean;
  setDraft: (text: string) => void;
  begin: (text: string) => void;
  answer: (text: string) => void;
  sendFile: (file: File) => void;
  see: (view: BuilderView | null) => void;
  decide: (choice: BuilderChoice) => void;
  /** From the steps to the trial on the past cases. */
  tryIt: () => void;
  activate: (autonomy?: AgentAutonomy) => void;
  cancel: () => void;
  restart: () => void;
}

export function useBuilder(request: AgentBuilderRequest): Builder {
  const { t } = useTranslation();
  const profile = useCommercialProfile();
  const key = conversationKey(profile?.org?.id, profile?.id, request.requestId ?? request.flowId);
  const { state, draft, choice, view, left } = useConversation(key);
  const { patch, drop } = useBuilderStore.getState();
  const [savedId, setSavedId] = useState(() => (state ? null : savedRequestId(key)));
  const [resumed, setResumed] = useState((left && !request.continues) || savedId !== null);
  const saved = useAgentRequest(state ? null : savedId);
  const opening = !state && savedId !== null && !saved.isError && saved.data?.status !== 'done';
  const trying = state?.status === 'testing' && !state.test;
  const trial = useAgentRequest(trying ? state.id : null, { trying: true });
  const create = useCreateAgentRequest();
  const answer = useAnswerAgentRequest();
  const file = useSendAgentRequestFile();
  const confirm = useConfirmAgentRequest();
  const actions = [create, answer, file, confirm];

  useEffect(() => {
    if (!saved.data) return;
    if (saved.data.status === 'done') drop(key);
    else patch(key, { state: saved.data, choice: request.flowId ? 'modify' : 'create' });
  }, [saved.data, key, drop, patch, request.flowId]);

  useEffect(() => {
    if (trial.data && (trial.data.test || trial.data.status !== 'testing')) patch(key, { state: trial.data, view: null });
  }, [trial.data, key, patch]);

  useEffect(() => () => {
    const conversation = useBuilderStore.getState().conversations[key];
    if (conversation?.state?.status === 'done') drop(key);
    else if (conversation) patch(key, { left: true });
  }, [key, drop, patch]);

  // Not the callback of `mutate`: a panel closed while CasaZen answers would lose the answer, and open again on the old question.
  const send = (answered: Promise<AgentRequestState>, changes: Partial<BuilderConversation> = {}) => {
    answered.then((next) => patch(key, { state: next, view: null, ...changes }), () => undefined);
  };
  const clearProblems = () => actions.forEach((action) => action.reset());
  const failed = actions.find((action) => action.isError) ?? (trying && trial.isError ? trial : undefined);

  const begin = (text: string) => {
    clearProblems();
    setResumed(false);
    const context = { ...request.context, ...(request.intent === 'new' ? {} : { intent: request.intent }) };
    send(create.mutateAsync({ text, ...(request.flowId ? { flowId: request.flowId } : {}), ...(Object.keys(context).length > 0 ? { context } : {}) }), { choice: request.flowId ? 'modify' : 'create' });
  };
  const withRequest = (run: (id: string) => void) => {
    if (!state) return;
    clearProblems();
    run(state.id);
  };

  return {
    request,
    state,
    stage: opening ? 'opening' : stageOf(state, state || !(draft || request.text) ? view : 'write'),
    choice,
    draft: draft || (request.text ?? ''),
    busy: actions.some((action) => action.isPending),
    problem: failed ? getProblemMessage(failed.error, t) ?? t('agents.builder.error') : null,
    resumed: resumed && state !== null,
    setDraft: (text) => patch(key, { draft: text }),
    begin,
    answer: (text) => withRequest((id) => send(answer.mutateAsync({ id, answer: text }))),
    sendFile: (chosen) => withRequest((id) => send(file.mutateAsync({ id, file: chosen }))),
    see: (next) => {
      clearProblems();
      patch(key, { view: next });
    },
    decide: (next) => withRequest((id) => send(confirm.mutateAsync({ id, confirm: { choice: next } }), { choice: next })),
    tryIt: () => withRequest((id) => {
      if (state?.status === 'proposal') send(confirm.mutateAsync({ id, confirm: { choice } }));
      else patch(key, { view: null });
    }),
    activate: (autonomy) => withRequest((id) => send(confirm.mutateAsync({ id, confirm: { choice, ...(autonomy ? { autonomy } : {}) } }))),
    cancel: () => {
      // The person already decided to stop: whether the server hears it or not, the panel closes.
      if (state && state.status !== 'done') agentsApi.requests.confirm(state.id, { choice: 'cancel' }).catch(() => undefined);
      setSavedId(null);
      drop(key);
    },
    restart: () => {
      if (state && state.status !== 'done') agentsApi.requests.confirm(state.id, { choice: 'cancel' }).catch(() => undefined);
      clearProblems();
      setResumed(false);
      setSavedId(null);
      drop(key);
    },
  };
}

/** A request that starts outside the panel, with words already written: the panel then opens on its answer. */
export function useStartRequest() {
  const profile = useCommercialProfile();
  const create = useCreateAgentRequest();
  return async (text: string, context: Record<string, string> = {}) => {
    const state = await create.mutateAsync({ text, ...(Object.keys(context).length > 0 ? { context } : {}) });
    openRequest(conversationKey(profile?.org?.id, profile?.id, undefined), state);
  };
}
