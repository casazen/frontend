import { useTranslation } from 'react-i18next';
import { useAgentFlow } from '@/queries/agents.queries';
import { isDecision } from './builder-model';
import type { Builder } from './use-builder';

export function useBuilderTitle({ request, state, stage }: Builder): string {
  const { t } = useTranslation();
  const { intent, flowId } = request;
  const owner = useAgentFlow(intent === 'askAuthor' ? flowId ?? '' : '').data?.owner?.name;
  const start = request.requestId ? t('agents.builder.askedChange') : intent === 'new' ? t('agents.handOver') : intent === 'askAuthor' ? (owner ? t('agents.askChange', { name: owner }) : t('agents.builder.ask.askAuthor')) : t(`agents.builder.ask.${intent}`);
  if (!state) return start;
  switch (stage) {
    case 'question': return isDecision(state) ? state.question?.text ?? start : start;
    case 'match':
    case 'covered': return t('agents.builder.alreadyThere', { name: state.match?.name });
    case 'gap': return t('agents.builder.notAllOfIt');
    case 'test': return t('agents.builder.wouldHaveDone');
    case 'autonomy': return t('agents.autonomy.question');
    case 'done': return start;
    default: return intent === 'addStep' ? start : state.proposal?.name ?? start;
  }
}
