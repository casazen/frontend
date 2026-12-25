import { CalendarClock, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import type { AgentSuggestion } from '@/types/agents.types';
import { LINK_BUTTON } from '../components/agent-looks';
import { AgentPanel, CasaZenSays } from '../components/agent-panel';
import { NodeFlow } from '../components/agent-parts';
import { useSuggestion } from './use-suggestion';

export function SuggestionPanel({ suggestion, onClose }: { suggestion: AgentSuggestion; onClose: () => void }) {
  const { t } = useTranslation();
  const answer = useSuggestion(suggestion, onClose);
  return (
    <AgentPanel
      title={suggestion.title}
      busy={answer.busy}
      onClose={onClose}
      testId="agent-suggestion-panel"
      footer={(
        <>
          <Button type="button" variant="outline" disabled={answer.busy} onClick={answer.later}>{t('agents.suggestion.notNow')}</Button>
          <Button type="button" disabled={answer.busy} loading={answer.accepting} onClick={answer.tryIt} data-testid="agent-suggestion-try">{t('agents.try')}</Button>
        </>
      )}
    >
      <CasaZenSays>{suggestion.detail}</CasaZenSays>
      <NodeFlow
        nodes={[
          { tone: 'when', icon: CalendarClock, title: t('agents.suggestion.when'), content: suggestion.when },
          { tone: 'does', icon: Sparkles, title: t('agents.suggestion.what'), content: suggestion.what },
        ]}
      />
      <button type="button" className={LINK_BUTTON} disabled={answer.busy} onClick={answer.never}>{t('agents.suggestion.never')}</button>
    </AgentPanel>
  );
}
