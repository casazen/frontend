import { useEffect, useState } from 'react';
import { isAxiosError } from 'axios';
import { useTranslation } from 'react-i18next';
import { agentsApi } from '@/api/agents.api';
import { useCommercialProfile } from '@/hooks/use-commercial-profile';
import { getHttpStatus, getProblemCode, getProblemMessage } from '@/lib/api-errors';
import { useAgentRequest, useAnswerAgentRequest, useConfirmAgentRequest, useCreateAgentRequest, useReadAgentRequestAgain, useSendAgentRequestFile } from '@/queries/agents.queries';
import type { AgentAutonomy, AgentRequestState } from '@/types/agents.types';
import type { AgentBuilderRequest } from '../agents-screens';
import { placeOf, stageOf, type BuilderChoice, type BuilderStage, type BuilderView } from './builder-model';
import { conversationKey, openRequest, savedRequest, useBuilderStore, useConversation, type BuilderConversation } from './builder-store';

export interface Builder {
  request: AgentBuilderRequest;
  state: AgentRequestState | null;
  stage: BuilderStage;
  choice: BuilderChoice;
  draft: string;
  busy: boolean;
  problem: { title: string; detail?: string } | null;
  /** The question on the screen is not the one the person had answered. */
  changed: boolean;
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
  /** Whether the panel can close: a request that goes on must not look cancelled. */
  cancel: () => Promise<boolean>;
  /** Nothing was going to happen: the request is dropped without waiting. */
  leave: () => void;
  restart: () => void;
}

const QUESTION_CHANGED = 'agent_request_question_changed';
const GONE: ReadonlySet<number | undefined> = new Set([404, 410]);

export function useBuilder(request: AgentBuilderRequest): Builder {
  const { t } = useTranslation();
  const profile = useCommercialProfile();
  const key = conversationKey(profile?.org?.id, profile?.id, request.requestId ?? request.flowId);
  const { state, draft, choice, view, left, unsure, changed } = useConversation(key);
  const { patch, drop } = useBuilderStore.getState();
  const [kept, setKept] = useState(() => (state ? null : savedRequest(key)));
  const [resumed, setResumed] = useState((left && !request.continues) || kept !== null);
  const [working, setWorking] = useState(false);
  const [notCancelled, setNotCancelled] = useState(false);
  const saved = useAgentRequest(state ? null : kept?.id ?? null);
  const opening = !state && kept !== null && !saved.isError && saved.data?.status !== 'done';
  const trying = state?.status === 'testing' && !state.test;
  const trial = useAgentRequest(trying ? state.id : null, { trying: true });
  const create = useCreateAgentRequest();
  const answer = useAnswerAgentRequest();
  const file = useSendAgentRequestFile();
  const confirm = useConfirmAgentRequest();
  const reading = useReadAgentRequestAgain();
  const actions = [create, answer, file, confirm, reading];

  useEffect(() => {
    if (!saved.data) return;
    if (saved.data.status === 'done') drop(key);
    else patch(key, { state: saved.data, choice: request.flowId ? 'modify' : kept?.choice ?? 'create' });
  }, [saved.data, key, drop, patch, request.flowId, kept?.choice]);

  useEffect(() => {
    if (trial.data && (trial.data.test || trial.data.status !== 'testing')) patch(key, { state: trial.data, view: null });
  }, [trial.data, key, patch]);

  useEffect(() => () => {
    const conversation = useBuilderStore.getState().conversations[key];
    if (conversation?.state?.status === 'done') drop(key);
    else if (conversation) patch(key, { left: true });
  }, [key, drop, patch]);

  const show = (next: AgentRequestState, changes: Partial<BuilderConversation> = {}) => patch(key, { state: next, view: null, unsure: false, changed: false, ...changes });
  const clearProblems = () => {
    actions.forEach((action) => action.reset());
    setNotCancelled(false);
  };
  const failed = actions.find((action) => action.isError) ?? (trying && trial.isError ? trial : undefined);

  const begin = (text: string) => {
    clearProblems();
    setResumed(false);
    const context = { ...request.context, ...(request.intent === 'new' ? {} : { intent: request.intent }) };
    // Not the callback of `mutate`: a panel closed while CasaZen answers would lose the answer, and open again on the old question.
    create.mutateAsync({ text, ...(request.flowId ? { flowId: request.flowId } : {}), ...(Object.keys(context).length > 0 ? { context } : {}) })
      .then((next) => show(next, { choice: request.flowId ? 'modify' : 'create' }), () => undefined);
  };

  const readAgain = (known: AgentRequestState) => reading.mutateAsync(known.id).catch(() => null);
  const asksOther = (known: AgentRequestState, now: AgentRequestState) => now.question !== null && now.question.id !== known.question?.id;

  /** An answer that got lost may have been taken: the buttons come back only on what the server says now, so the same yes is never given to another question. */
  const act = async (run: (known: AgentRequestState) => Promise<AgentRequestState>, changes: Partial<BuilderConversation> = {}) => {
    if (!state) return;
    clearProblems();
    setWorking(true);
    try {
      if (unsure) {
        const now = await readAgain(state);
        if (!now) return;
        if (placeOf(now) !== placeOf(state)) {
          show(now, { changed: asksOther(state, now) });
          return;
        }
      }
      show(await run(state), changes);
    } catch (error) {
      const now = await readAgain(state);
      if (now && placeOf(now) !== placeOf(state)) {
        clearProblems();
        show(now, { ...changes, changed: isAxiosError(error) && getProblemCode(error.response?.data) === QUESTION_CHANGED && asksOther(state, now) });
      } else patch(key, { unsure: !now });
    } finally {
      setWorking(false);
    }
  };

  const forget = () => {
    setKept(null);
    drop(key);
  };
  const cancel = async () => {
    if (!state || state.status === 'done') {
      forget();
      return true;
    }
    clearProblems();
    setWorking(true);
    try {
      const now = await confirm.mutateAsync({ id: state.id, confirm: { choice: 'cancel' } })
        .catch((error: unknown) => (GONE.has(getHttpStatus(error)) ? null : readAgain(state).then((read) => read ?? state)));
      if (!now || (now.status === 'done' && !now.result)) {
        forget();
        return true;
      }
      if (now.status === 'done') clearProblems();
      else setNotCancelled(true);
      // Nobody answered: the request stays as it was known, and is read again before anything else is sent.
      if (now === state) patch(key, { unsure: true });
      else if (placeOf(now) !== placeOf(state)) show(now);
      return false;
    } finally {
      setWorking(false);
    }
  };
  const leave = () => {
    if (state && state.status !== 'done') agentsApi.requests.confirm(state.id, { choice: 'cancel' }).catch(() => undefined);
    forget();
  };
  const busy = working || actions.some((action) => action.isPending);
  const reason = failed ? getProblemMessage(failed.error, t) ?? t('agents.builder.error') : null;

  return {
    request,
    state,
    stage: opening ? 'opening' : stageOf(state, state || !(draft || request.text) ? view : 'write'),
    choice,
    draft: draft || (request.text ?? ''),
    busy,
    problem: busy || reason === null ? null : notCancelled ? { title: t('agents.builder.notCancelled'), detail: reason } : { title: reason },
    changed,
    resumed: resumed && state !== null,
    setDraft: (text) => patch(key, { draft: text }),
    begin,
    answer: (text) => void act(({ id, question }) => answer.mutateAsync({ id, answer: text, questionId: question?.id })),
    sendFile: (chosen) => void act(({ id, question }) => file.mutateAsync({ id, file: chosen, questionId: question?.id })),
    see: (next) => {
      clearProblems();
      patch(key, { view: next });
    },
    decide: (next) => void act(({ id }) => confirm.mutateAsync({ id, confirm: { choice: next } }), { choice: next }),
    tryIt: () => {
      if (state?.status === 'proposal') void act(({ id }) => confirm.mutateAsync({ id, confirm: { choice } }));
      else {
        clearProblems();
        patch(key, { view: null });
      }
    },
    activate: (autonomy) => void act(({ id }) => confirm.mutateAsync({ id, confirm: { choice, ...(autonomy ? { autonomy } : {}) } })),
    cancel,
    leave,
    restart: () => {
      clearProblems();
      setResumed(false);
      leave();
    },
  };
}

/** CasaZen said yes, or said no without another way to offer: the person has nothing left to go on with. */
const hasEnded = ({ status, gap }: AgentRequestState) => status === 'done' || (status === 'notPossible' && !gap?.alternative);

/** Whether a conversation on a new job is still going on, here or before a reload: words that start another one would take its place. */
export function useRequestOpen(): () => boolean {
  const profile = useCommercialProfile();
  const key = conversationKey(profile?.org?.id, profile?.id, undefined);
  return () => {
    const conversation = useBuilderStore.getState().conversations[key];
    if (conversation?.state) return !hasEnded(conversation.state);
    return Boolean(conversation?.draft) || savedRequest(key) !== null;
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
