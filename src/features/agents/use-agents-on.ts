import { useContext } from 'react';
import { WorkspaceContext } from '@/contexts/workspace-context';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { AGENTS_READ_PERMISSION, AGENTS_WRITE_PERMISSION } from './agents-paths';

/** What the other pages of CasaZen may show of the agents. With the engine off everything is false, and every page stays as it was. */
export function useAgentsOn(): { on: boolean; canWrite: boolean; builder: boolean; suggestions: boolean; improvements: boolean } {
  const { flags } = useFeatureFlags();
  // Cards of other areas use it too, where there may be no workspace: there is nothing to show then.
  const may = useContext(WorkspaceContext)?.hasPermission;
  const on = Boolean(flags.agentEngine && may?.('short-rent', AGENTS_READ_PERMISSION));
  const canWrite = on && Boolean(may?.('short-rent', AGENTS_WRITE_PERMISSION));
  const builder = canWrite && Boolean(flags.agentBuilder);
  return { on, canWrite, builder, suggestions: builder && Boolean(flags.automationSuggestions), improvements: on && Boolean(flags.agentImprovement) };
}
