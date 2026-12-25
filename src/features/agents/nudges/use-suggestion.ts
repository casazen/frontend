import { useAcceptAgentSuggestion, useDismissAgentSuggestion, useSnoozeAgentSuggestion } from '@/queries/agents.queries';
import { useCurrentUser } from '@/queries/use-users';
import type { AgentSuggestion } from '@/types/agents.types';
import { useAgentsStore } from '../agents-store';
import { conversationKey, openRequest } from '../builder/builder-store';

/** What a person can answer to a suggestion. A yes turns nothing on: it opens the trial. */
export function useSuggestion(suggestion: AgentSuggestion, onAnswered?: () => void) {
  const { user, org } = useCurrentUser();
  const open = useAgentsStore((store) => store.open);
  const accept = useAcceptAgentSuggestion();
  const snooze = useSnoozeAgentSuggestion();
  const dismiss = useDismissAgentSuggestion();
  const { id } = suggestion;
  const answered = (sent: Promise<unknown>) => { sent.then(() => onAnswered?.(), () => undefined); };

  return {
    busy: accept.isPending || snooze.isPending || dismiss.isPending,
    accepting: accept.isPending,
    tryIt: () => {
      accept.mutateAsync(id).then((state) => {
        openRequest(conversationKey(org?.id, user?.id, undefined), state);
        open({ kind: 'build', request: { intent: 'new' } });
      }, () => undefined);
    },
    later: () => answered(snooze.mutateAsync(id)),
    never: () => answered(dismiss.mutateAsync({ id, forever: true })),
    again: () => answered(dismiss.mutateAsync({ id, forever: false })),
  };
}
