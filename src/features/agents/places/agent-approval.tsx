import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { approvalKindOf, approvalTypeLabel, asksAgain, finalTextOf, originErrorMessage } from '@/features/approvals/lib/approval-model';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { useAgentOverview } from '@/queries/agents.queries';
import type { ApprovalQueueItem } from '@/types/approval-queue.types';
import { AGENTS_PATH, agentRunPath } from '../agents-paths';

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
  const run = useAgentOverview().data?.questions.find(({ question }) => question?.id === item.itemId);
  const [title, ...rest] = finalTextOf(item).split('\n').filter((line) => line.trim() !== '');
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
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" className="min-h-11" onClick={() => onApprove(item)} loading={approving} disabled={busy && !approving}>{t(failure && !asksAgain(failure) ? 'approval.action.retry' : 'approval.action.approve')}</Button>
        <Button variant="danger-outline" size="sm" className="min-h-11" onClick={() => onReject(item)} disabled={busy}>{t('approval.action.reject')}</Button>
        {run ? <Button asChild variant="outline" size="sm" className="min-h-11 sm:ml-auto"><Link to={agentRunPath(AGENTS_PATH, run.id)}>{t('agents.question.see')}</Link></Button> : null}
      </div>
    </article>
  );
}
