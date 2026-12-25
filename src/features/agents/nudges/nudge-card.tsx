import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Sparkles } from 'lucide-react';
import { Button, type ButtonProps } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useUiStore } from '@/store/ui-store';
import type { AgentSuggestion } from '@/types/agents.types';
import { useAgentsStore } from '../agents-store';
import { LINK_BUTTON } from '../components/agent-looks';
import { CasaZenSays } from '../components/agent-panel';
import { FactList } from '../components/agent-parts';
import { useAgentText } from '../use-agent-text';
import { noticeKind, noticeText, type Nudge } from './nudge-model';
import { useSuggestion } from './use-suggestion';

export function AiButton({ className, ...props }: ButtonProps) {
  return <Button type="button" className={cn('min-h-11 bg-(--ametista-700) text-white hover:bg-[#4a2894]', className)} {...props} />;
}

/** In the corner, over the bar of a phone. It takes no focus and blocks nothing: the work goes on under it. */
function Corner({ children, testId }: { children: ReactNode; testId: string }) {
  const { t } = useTranslation();
  const primary = useUiStore((state) => state.mobilePrimaryVisible);
  return (
    <aside
      role="status"
      aria-label={t('agents.nudge.label')}
      data-testid={testId}
      className={cn(
        'fixed z-40 animate-in fade-in slide-in-from-bottom-4 rounded-lg border border-[#c9b9ec] bg-card p-4 shadow-[0_12px_32px_rgb(23_44_46/.22)] duration-300 motion-reduce:animate-none max-md:inset-x-3 md:bottom-8 md:right-8 md:w-[400px]',
        primary
          ? 'max-md:bottom-[calc(var(--bottom-nav-height)+var(--mobile-primary-height)+env(safe-area-inset-bottom,0px)+0.75rem)]'
          : 'max-md:bottom-[calc(var(--bottom-nav-height)+env(safe-area-inset-bottom,0px)+0.75rem)]',
      )}
    >
      {children}
    </aside>
  );
}

function Toaster({ title, detail, children, testId }: { title: string; detail?: string; children: ReactNode; testId: string }) {
  return (
    <Corner testId={testId}>
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-md bg-(--ametista-100) text-(--ametista-700)"><Sparkles className="size-4" /></span>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-semibold wrap-anywhere">{title}</p>
          {detail ? <p className="mt-0.5 text-sm text-(--stone-700) wrap-anywhere">{detail}</p> : null}
          <div className="mt-3 flex flex-wrap gap-2">{children}</div>
        </div>
      </div>
    </Corner>
  );
}

interface NudgeCardProps {
  nudge: Nudge;
  /** Out of the way for now: what it says stays in Notifiche and in the page of the agents. */
  onPutAway: () => void;
  onSeen: () => void;
}

export function NudgeCard({ nudge, onPutAway, onSeen }: NudgeCardProps) {
  if (nudge.kind === 'suggestion') return <SuggestionNudge suggestion={nudge.suggestion} onPutAway={onPutAway} />;
  return <NoticeNudge nudge={nudge} onPutAway={onPutAway} onSeen={onSeen} />;
}

function NoticeNudge({ nudge, onPutAway, onSeen }: NudgeCardProps & { nudge: Exclude<Nudge, { kind: 'suggestion' }> }) {
  const { t } = useTranslation();
  const open = useAgentsStore((store) => store.open);
  const say = useAgentText();
  const notices = nudge.kind === 'notice' ? [nudge.notice] : nudge.notices;
  const { title, detail } = noticeText(notices);
  const see = () => {
    onPutAway();
    open(nudge.kind === 'notice' ? { kind: 'notice', notice: nudge.notice } : { kind: 'handedOver', notices: nudge.notices });
  };
  return (
    <Toaster title={say(title)} detail={say(detail)} testId="agent-nudge-notice">
      <AiButton onClick={see}>{t(nudge.kind === 'notice' && noticeKind(nudge.notice) === 'updated' ? 'agents.notice.whatChanges' : 'agents.question.see')}</AiButton>
      <Button type="button" variant="outline" className="min-h-11" onClick={onSeen}>{t('agents.understood')}</Button>
    </Toaster>
  );
}

function SuggestionNudge({ suggestion, onPutAway }: { suggestion: AgentSuggestion; onPutAway: () => void }) {
  const { t } = useTranslation();
  const open = useAgentsStore((store) => store.open);
  const answer = useSuggestion(suggestion, onPutAway);
  const see = () => {
    onPutAway();
    open({ kind: 'suggestion', suggestion });
  };

  if (suggestion.kind === 'toaster') {
    return (
      <Toaster title={suggestion.title} detail={t('agents.suggestion.shallI')} testId="agent-nudge-toaster">
        <AiButton disabled={answer.busy} onClick={see}>{t('agents.question.see')}</AiButton>
        <Button type="button" variant="outline" className="min-h-11" disabled={answer.busy} onClick={answer.later}>{t('agents.suggestion.notNow')}</Button>
      </Toaster>
    );
  }
  const inline = suggestion.kind === 'inline';
  return (
    <Corner testId={inline ? 'agent-nudge-inline' : 'agent-nudge-popup'}>
      <div className="space-y-4">
        <p className="text-[17px] font-semibold leading-snug wrap-anywhere">{suggestion.title}</p>
        {inline ? <FactList facts={[{ term: t('agents.suggestion.when'), value: suggestion.when }, { term: t('agents.suggestion.what'), value: suggestion.what }]} /> : null}
        <CasaZenSays>{suggestion.detail}</CasaZenSays>
        <div className="flex flex-wrap gap-2">
          {inline
            ? <AiButton loading={answer.accepting} disabled={answer.busy} onClick={answer.tryIt}>{t('agents.suggestion.fromNowOn')}</AiButton>
            : <AiButton disabled={answer.busy} onClick={see}>{t('agents.suggestion.seeHow')}</AiButton>}
          <Button type="button" variant="outline" className="min-h-11" disabled={answer.busy} onClick={answer.later}>{t(inline ? 'agents.suggestion.onlyThisTime' : 'agents.suggestion.notNow')}</Button>
        </div>
        {inline ? null : <button type="button" className={LINK_BUTTON} disabled={answer.busy} onClick={answer.never}>{t('agents.suggestion.never')}</button>}
      </div>
    </Corner>
  );
}
