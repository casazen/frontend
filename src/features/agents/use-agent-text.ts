import { useTranslation } from 'react-i18next';
import type { AgentFlowSummary } from '@/types/agents.types';
import { flowAuthor, type AgentText } from './agents-model';

export function useAgentText() {
  const { t } = useTranslation();
  return (text: AgentText | string | null): string => (text === null ? '' : typeof text === 'string' ? text : t(text.key, text.values));
}

export function useAuthorText() {
  const { t } = useTranslation();
  return (flow: AgentFlowSummary, userId: string | null | undefined): string => {
    const author = flowAuthor(flow, userId);
    return author === 'others' ? t('agents.list.byPerson', { name: flow.createdBy?.name }) : t(author === 'me' ? 'agents.list.byYou' : 'agents.list.byCasaZen');
  };
}
