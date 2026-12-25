import { Workflow } from 'lucide-react';
import { AGENTS_PATH, agentFlowPath } from '@/features/agents/agents-paths';
import { agentFlowsQuery } from '@/queries/agents.queries';
import { normalizeText } from '../search';
import type { RemoteCommandSource } from '../types';
import { openablePage } from './availability';

const SHOWN = 5;

/** The flows of «Agenti AI», found by their name or by what they do. */
export const flowsSource: RemoteCommandSource = {
  async search(query, { context }) {
    if (!context.flags.agentEngine || !context.queryClient || !openablePage(context, AGENTS_PATH)) return [];
    const flows = await context.queryClient.fetchQuery(agentFlowsQuery());
    const words = normalizeText(query).split(' ').filter(Boolean);
    return flows
      .filter((flow) => {
        const text = normalizeText(`${flow.name} ${flow.goal}`);
        return words.length > 0 && words.every((word) => text.includes(word));
      })
      .slice(0, SHOWN)
      .map((flow) => ({ id: `flow:${flow.id}`, kind: 'flow', label: flow.name, subtitle: flow.goal || undefined, icon: Workflow, to: agentFlowPath(AGENTS_PATH, flow.id), area: 'short-rent' }));
  },
};
