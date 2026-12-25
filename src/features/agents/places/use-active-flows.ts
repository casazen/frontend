import { useAgentFlows } from '@/queries/agents.queries';
import { useAgentsOn } from '../use-agents-on';

/** How many flows work by themselves. With the agents off nothing is asked. */
export function useActiveFlows(): { on: boolean; active: number } {
  const { on } = useAgentsOn();
  const { data } = useAgentFlows(on);
  return { on, active: (data ?? []).filter(({ status }) => status === 'active').length };
}
