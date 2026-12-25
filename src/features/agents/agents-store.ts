import { create } from 'zustand';
import type { AgentFlowSummary, AgentImprovement, AgentNotice, AgentSuggestion } from '@/types/agents.types';
import type { RunnableCase } from './agents-model';
import type { AgentBuilderRequest } from './agents-screens';

export type RunnableFlow = Pick<AgentFlowSummary, 'id' | 'name' | 'usesAi' | 'autonomy'>;

export type AgentsPanel =
  | { kind: 'build'; request: AgentBuilderRequest }
  | { kind: 'run'; flow: RunnableFlow; subject: RunnableCase }
  | { kind: 'suggestion'; suggestion: AgentSuggestion }
  | { kind: 'improvement'; improvement: AgentImprovement }
  | { kind: 'notice'; notice: AgentNotice }
  | { kind: 'handedOver'; notices: readonly AgentNotice[] }
  | { kind: 'portal'; connectionId?: string; details?: boolean };

interface AgentsStore {
  panel: AgentsPanel | null;
  /** The suggestion that has just arrived: only then it is said, the others wait in their tab. */
  announced: string | null;
  open: (panel: AgentsPanel) => void;
  close: () => void;
  announce: (suggestionId: string | null) => void;
}

/** One panel of the agents at a time, over whatever page is open. */
export const useAgentsStore = create<AgentsStore>((set) => ({
  panel: null,
  announced: null,
  open: (panel) => set({ panel }),
  close: () => set({ panel: null }),
  announce: (announced) => set({ announced }),
}));
