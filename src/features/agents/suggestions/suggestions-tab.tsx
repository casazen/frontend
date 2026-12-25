import { Link } from 'react-router-dom';
import { Lightbulb } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { Button } from '@/components/ui/button';
import { useAgentSettings, useAgentSuggestions } from '@/queries/agents.queries';
import type { AgentSuggestion } from '@/types/agents.types';
import { agentTabPath } from '../agents-paths';
import { useAgentsStore } from '../agents-store';
import { ActionRow, ActionRows } from '../components/action-rows';
import { LINK_BUTTON } from '../components/agent-looks';
import { ListLoading } from '../components/list-states';
import { isProposed } from '../nudges/nudge-model';
import { useSuggestion } from '../nudges/use-suggestion';
import { useAgentAccess, useAgentsBase } from '../use-agents-base';

/** What CasaZen noticed. Nothing is lost: what was put off or refused stays here and can come back. */
export default function SuggestionsTab() {
  const { t } = useTranslation();
  const base = useAgentsBase();
  const { canWrite } = useAgentAccess();
  const suggestions = useAgentSuggestions();
  const settings = useAgentSettings();

  if (suggestions.isError && !suggestions.data) return <ErrorState title={t('agents.suggestion.loadError')} error={suggestions.error} onRetry={() => void suggestions.refetch()} testId="agent-suggestions-error" />;
  if (!suggestions.data) return <ListLoading testId="agent-suggestions-loading" />;

  const fresh = suggestions.data.filter(isProposed);
  const aside = suggestions.data.filter(({ status }) => status === 'snoozed' || status === 'dismissed');

  return (
    <div className="space-y-5" data-testid="agent-suggestions">
      {settings.data?.suggestionsEnabled === false ? (
        <p role="status" className="flex flex-wrap items-center gap-x-3 rounded-lg bg-warning-soft px-4 py-2 text-sm text-warning-foreground">
          {t('agents.suggestion.off')} <Link className={LINK_BUTTON} to={agentTabPath(base, 'rules')}>{t('agents.memory.toRules')}</Link>
        </p>
      ) : null}
      {fresh.length > 0 ? (
        <section aria-labelledby="agent-suggestions-new" className="space-y-3">
          <h2 id="agent-suggestions-new" className="font-sans text-lg font-semibold tracking-normal">{t('agents.suggestion.toHandOver')}</h2>
          <ActionRows>{fresh.map((suggestion) => <FreshRow key={suggestion.id} suggestion={suggestion} canWrite={canWrite} />)}</ActionRows>
        </section>
      ) : (
        <EmptyState icon={Lightbulb} title={t('agents.suggestion.empty.title')} description={t('agents.suggestion.empty.text')} />
      )}
      {aside.length > 0 ? (
        <section aria-labelledby="agent-suggestions-aside" className="space-y-3">
          <h2 id="agent-suggestions-aside" className="font-sans text-lg font-semibold tracking-normal">{t('agents.suggestion.aside')}</h2>
          <ActionRows>{aside.map((suggestion) => <AsideRow key={suggestion.id} suggestion={suggestion} canWrite={canWrite} />)}</ActionRows>
        </section>
      ) : null}
    </div>
  );
}

function FreshRow({ suggestion, canWrite }: { suggestion: AgentSuggestion; canWrite: boolean }) {
  const { t } = useTranslation();
  const open = useAgentsStore((store) => store.open);
  const answer = useSuggestion(suggestion);
  return (
    <ActionRow testId={`agent-suggestion-${suggestion.id}`} title={suggestion.title} detail={suggestion.detail}>
      {canWrite ? (
        <>
          <Button type="button" variant="outline" disabled={answer.busy} onClick={answer.later}>{t('agents.suggestion.notNow')}</Button>
          <Button type="button" disabled={answer.busy} onClick={() => open({ kind: 'suggestion', suggestion })}>{t('agents.question.see')}</Button>
        </>
      ) : null}
    </ActionRow>
  );
}

function AsideRow({ suggestion, canWrite }: { suggestion: AgentSuggestion; canWrite: boolean }) {
  const { t } = useTranslation();
  const open = useAgentsStore((store) => store.open);
  const answer = useSuggestion(suggestion);
  return (
    <ActionRow testId={`agent-suggestion-${suggestion.id}`} title={suggestion.title} detail={t(suggestion.status === 'dismissed' ? 'agents.suggestion.refused' : 'agents.suggestion.putOff')}>
      {canWrite ? (
        <>
          <Button type="button" variant="outline" disabled={answer.busy} onClick={answer.again} aria-label={t('agents.suggestion.againOne', { title: suggestion.title })}>{t('agents.suggestion.again')}</Button>
          <Button type="button" variant="outline" disabled={answer.busy} onClick={() => open({ kind: 'suggestion', suggestion })}>{t('agents.question.see')}</Button>
        </>
      ) : null}
    </ActionRow>
  );
}
