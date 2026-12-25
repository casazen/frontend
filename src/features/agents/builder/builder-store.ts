import { create } from 'zustand';
import type { AgentRequestState } from '@/types/agents.types';
import type { BuilderChoice, BuilderView } from './builder-model';

export interface BuilderConversation {
  state: AgentRequestState | null;
  /** What the person typed before sending the request. */
  draft: string;
  /** Whether the work is a new flow or a change to one that is there. */
  choice: BuilderChoice;
  /** The part being looked at, when it is not the one the server is on. */
  view: BuilderView | null;
  /** Left and opened again: only then there is something to start over. */
  left: boolean;
  /** The last answer got lost and the server could not say whether it arrived: nothing else is sent before reading the request again. */
  unsure: boolean;
  /** The question on the screen is not the one the person had answered. */
  changed: boolean;
}

export interface SavedRequest {
  id: string;
  choice: BuilderChoice;
}

interface BuilderStore {
  conversations: Record<string, BuilderConversation>;
  patch: (key: string, changes: Partial<BuilderConversation>) => void;
  drop: (key: string) => void;
}

const NEW: BuilderConversation = { state: null, draft: '', choice: 'create', view: null, left: false, unsure: false, changed: false };
const PREFIX = 'casazen:agents:request';
const SAVED = /^(?:(create|modify|separate):)?(.+)$/;

/** `about` is the flow being changed, or the request of a colleague; without it the conversation is a new job. */
export function conversationKey(orgId: string | undefined, userId: string | undefined, about: string | undefined): string {
  return [orgId ?? '-', userId ?? '-', about ?? 'new'].join(':');
}

function save(key: string, request: SavedRequest | null) {
  try {
    if (request) window.sessionStorage.setItem(`${PREFIX}:${key}`, `${request.choice}:${request.id}`);
    else window.sessionStorage.removeItem(`${PREFIX}:${key}`);
  } catch {
    // Without storage the conversation still lasts until the page is reloaded.
  }
}

export function savedRequest(key: string): SavedRequest | null {
  try {
    const [, choice = 'create', id] = SAVED.exec(window.sessionStorage.getItem(`${PREFIX}:${key}`) ?? '') ?? [];
    return id ? { id, choice: choice as BuilderChoice } : null;
  } catch {
    return null;
  }
}

/** The conversations in progress, so a panel closed by mistake opens where it was. The browser keeps only the id of the request and whether it changes a flow, which the server does not say again: the words stay in memory. */
export const useBuilderStore = create<BuilderStore>((set, get) => ({
  conversations: {},
  patch: (key, changes) => {
    const next = { ...NEW, ...get().conversations[key], ...changes };
    if (changes.state !== undefined) save(key, next.state && next.state.status !== 'done' ? { id: next.state.id, choice: next.choice } : null);
    set(({ conversations }) => ({ conversations: { ...conversations, [key]: next } }));
  },
  drop: (key) => {
    save(key, null);
    set(({ conversations }) => ({ conversations: Object.fromEntries(Object.entries(conversations).filter(([other]) => other !== key)) }));
  },
}));

export function useConversation(key: string): BuilderConversation {
  return useBuilderStore((store) => store.conversations[key]) ?? NEW;
}

export function openRequest(key: string, state: AgentRequestState, choice: BuilderChoice = 'create'): void {
  useBuilderStore.getState().patch(key, { state, draft: '', choice, view: null, left: false, unsure: false, changed: false });
}
