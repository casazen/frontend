import { useAgentImprovements, useAgentNotices, useAgentSuggestions } from '@/queries/agents.queries';
import { useAgentsOn } from '../use-agents-on';
import { isHandedOver, isProposed, type AgentNews } from './nudge-model';

/** In Notifiche: what changed in the flows and what could be handed over, until the person answers. */
export function useAgentNews(wanted: boolean): AgentNews[] {
  const { on, canWrite, improvements: canImprove, suggestions: canSuggest } = useAgentsOn();
  const notices = useAgentNotices(wanted && on).data ?? [];
  const suggestions = useAgentSuggestions(wanted && canSuggest).data ?? [];
  const improvements = useAgentImprovements(wanted && canImprove && canWrite).data ?? [];
  if (!on) return [];
  const handed = notices.filter(isHandedOver);
  return [
    ...(handed.length > 0 ? [{ kind: 'handedOver' as const, notices: handed }] : []),
    ...notices.filter((notice) => !isHandedOver(notice)).map((notice) => ({ kind: 'notice' as const, notice })),
    ...(canImprove && canWrite ? improvements.filter(({ canDecide }) => canDecide).map((improvement) => ({ kind: 'improvement' as const, improvement })) : []),
    ...(canSuggest ? suggestions.filter(isProposed).map((suggestion) => ({ kind: 'suggestion' as const, suggestion })) : []),
  ];
}
