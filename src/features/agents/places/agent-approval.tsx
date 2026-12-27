import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { approvalKindOf, approvalTypeLabel, asksAgain, finalTextOf, originErrorMessage } from '@/features/approvals/lib/approval-model';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { useAgentOverview } from '@/queries/agents.queries';
import type { ApprovalQueueItem } from '@/types/approval-queue.types';
import { mayAnswer } from '../agents-model';
import { AGENTS_PATH, agentRunPath } from '../agents-paths';
import { useAgentsOn } from '../use-agents-on';

interface AgentApprovalProps {
  item: ApprovalQueueItem;
  failure: string | null;
  busy: boolean;
  approving: boolean;
  onApprove: (item: ApprovalQueueItem) => void;
  onReject: (item: ApprovalQueueItem) => void;
}

/** A step of a flow, or what a connected assistant asks for. The words are the ones of who asks: there is no text to edit, only a yes or a no. */
export function AgentApproval({ item, failure, busy, approving, onApprove, onReject }: AgentApprovalProps) {
  const { t, i18n } = useTranslation();
  const { canWrite } = useAgentsOn();
  const run = useAgentOverview().data?.questions.find(({ question }) => question?.id === item.itemId);
  // A yes given here is the answer to the job, and the server takes it only from who may give it there. What a connected assistant asks has no job.
  const forOthers = run !== undefined && !mayAnswer(run.question, canWrite);
  // The queue keeps its words in Italian; the question of the job says the same in the language of who reads.
  const words = run?.question ? [run.question.title, run.question.detail ?? ''].join('\n') : finalTextOf(item);
  const [title, ...rest] = words.split('\n').filter((line) => line.trim() !== '');
  const kind = approvalTypeLabel(approvalKindOf(item), t);
  const expires = formatRomeDateTime(item.expiresAt, i18n.language, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  return (
    <article className="space-y-3 rounded-xl border bg-card p-4 md:p-5" data-testid="approval-item" data-item-id={item.id} data-item-type={item.itemType}>
      <div className="space-y-1">
        <h2 className="text-lg font-semibold leading-snug tracking-tight wrap-anywhere">{title ?? kind}</h2>
        <p className="text-sm text-(--stone-700) wrap-anywhere" data-testid="approval-item-flow">
          {[run?.flowName ?? kind, run?.subject?.label, `${t('approval.expires')}: ${expires}`].filter(Boolean).join(' · ')}
        </p>
      </div>
      {rest.length > 0 ? <p className="whitespace-pre-wrap text-sm wrap-anywhere">{rest.join('\n')}</p> : null}
      {failure ? <Alert variant="danger" title={t('approval.action.originFailed')} data-testid="approval-item-failure">{originErrorMessage(failure, t)}</Alert> : null}
      {forOthers ? <p className="text-sm text-(--stone-700)" data-testid="approval-item-for-others">{t('apiErrors.codes.agentAnswerNotAllowed')}</p> : null}
      <div className="flex flex-wrap items-center gap-2">
        {forOthers ? null : (
          <>
            <Button size="sm" className="min-h-11" onClick={() => onApprove(item)} loading={approving} disabled={busy && !approving}>{t(failure && !asksAgain(failure) ? 'approval.action.retry' : 'approval.action.approve')}</Button>
            <Button variant="danger-outline" size="sm" className="min-h-11" onClick={() => onReject(item)} disabled={busy}>{t('approval.action.reject')}</Button>
          </>
        )}
        {run ? <Button asChild variant="outline" size="sm" className="min-h-11 sm:ml-auto"><Link to={agentRunPath(AGENTS_PATH, run.id)}>{t('agents.question.see')}</Link></Button> : null}
      </div>
    </article>
  );
}
