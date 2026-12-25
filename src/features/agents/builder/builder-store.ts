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
}

interface BuilderStore {
  conversations: Record<string, BuilderConversation>;
  patch: (key: string, changes: Partial<BuilderConversation>) => void;
  drop: (key: string) => void;
}

const NEW: BuilderConversation = { state: null, draft: '', choice: 'create', view: null, left: false };
const PREFIX = 'casazen:agents:request';

/** `about` is the flow being changed, or the request of a colleague; without it the conversation is a new job. */
export function conversationKey(orgId: string | undefined, userId: string | undefined, about: string | undefined): string {
  return [orgId ?? '-', userId ?? '-', about ?? 'new'].join(':');
}

function save(key: string, id: string | null) {
  try {
    if (id) window.sessionStorage.setItem(`${PREFIX}:${key}`, id);
    else window.sessionStorage.removeItem(`${PREFIX}:${key}`);
  } catch {
    // Without storage the conversation still lasts until the page is reloaded.
  }
}

export function savedRequestId(key: string): string | null {
  try {
    return window.sessionStorage.getItem(`${PREFIX}:${key}`);
  } catch {
    return null;
  }
}

/** The conversations in progress, so a panel closed by mistake opens where it was. The browser keeps only the id of the request: the words stay in memory. */
export const useBuilderStore = create<BuilderStore>((set) => ({
  conversations: {},
  patch: (key, changes) => {
    if (changes.state !== undefined) save(key, changes.state && changes.state.status !== 'done' ? changes.state.id : null);
    set(({ conversations }) => ({ conversations: { ...conversations, [key]: { ...NEW, ...conversations[key], ...changes } } }));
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
  useBuilderStore.getState().patch(key, { state, draft: '', choice, view: null, left: false });
}
