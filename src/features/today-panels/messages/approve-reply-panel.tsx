import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { approvalQueueApi } from '@/api/approvalQueue.api';
import { messageHubApi } from '@/api/message-hub.api';
import { Textarea } from '@/components/ui/textarea';
import {
  approvalOutcome, editProblem, editFieldsOf, failureCodeOf, finalTextOf, isMessageDraft, isReviewReply, MESSAGE_TEXT_MAX_LENGTH, originActionErrorOf, originErrorMessage, REJECTION_REASON_MAX_LENGTH,
} from '@/features/approvals/lib/approval-model';
import { getProblemMessage } from '@/lib/api-errors';
import { REVIEW_REPLY_MAX_LENGTH } from '@/types/review.types';
import type { ApprovalQueueItem } from '@/types/approval-queue.types';
import { usePanel, usePanelAction } from '../panel-context';
import { PanelField } from '../panel-field';
import { PanelFrame } from '../panel-frame';
import { PanelNote } from '../panel-parts';
import { MessageQuote } from './message-quote';

export default function ApproveReplyPanel() {
  const { t } = useTranslation();
  const { item } = usePanel();
  const id = item.row.source?.activity?.entityId ?? '';
  const queue = useQuery({ queryKey: ['today-panels', 'approval', id], queryFn: () => approvalQueueApi.getPending(), gcTime: 0, staleTime: Infinity });
  if (!queue.data) return <PanelFrame loading={!queue.isError} failed={queue.isError && { error: getProblemMessage(queue.error, t), onRetry: () => void queue.refetch() }} />;
  const draft = queue.data.find((candidate) => candidate.id === id);
  if (!draft) return <PanelFrame><PanelNote>{t('panels.replies.approve.decided')}</PanelNote></PanelFrame>;
  if (!isMessageDraft(draft) && !isReviewReply(draft)) return <PanelFrame><PanelNote>{t('panels.replies.approve.onPage')}</PanelNote></PanelFrame>;
  return <Decide draft={draft} />;
}

function Decide({ draft }: { draft: ApprovalQueueItem }) {
  const { t } = useTranslation();
  const { item } = usePanel();
  const action = usePanelAction();
  const [saved, setSaved] = useState(finalTextOf(draft));
  const [text, setText] = useState(saved);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const thread = useQuery({
    queryKey: ['today-panels', 'thread', draft.threadKey], queryFn: () => messageHubApi.getThread(draft.threadKey ?? ''), enabled: Boolean(draft.threadKey), gcTime: 0, staleTime: Infinity, retry: false,
  });
  const asked = thread.data?.messages.findLast((message) => message.direction === 'Inbound');
  const guest = thread.data?.guestName ?? thread.data?.booking?.guestName ?? item.stay?.guestName ?? t('dashboard.todo.RespondToGuest.guestFallback');
  const problem = editProblem(draft, editFieldsOf(draft, text));
  const failure = failureCodeOf(draft);

  const approve = () => void action.run(async () => {
    const written = text.trim();
    if (written !== saved.trim()) {
      await approvalQueueApi.edit(draft.id, written);
      setSaved(written);
    }
    const outcome = approvalOutcome(await approvalQueueApi.approve(draft.id));
    return outcome.tone === 'warning'
      ? { title: t('panels.replies.approve.toVerify'), body: t(outcome.key) }
      : { title: t('panels.replies.approve.done', { name: guest }), body: t(outcome.key) };
  }, {
    message: (error) => {
      const code = originActionErrorOf(error);
      return code === undefined ? undefined : originErrorMessage(code, t);
    },
    fallback: t('approval.action.approveFailed'),
  });
  const reject = () => void action.run(async () => {
    await approvalQueueApi.reject(draft.id, { reason: reason.trim() });
    return { title: t('panels.replies.approve.rejected'), body: t('panels.replies.approve.rejectedBody') };
  }, { fallback: t('approval.action.rejectFailed') });

  if (rejecting) {
    return (
      <PanelFrame action={action} submitLabel={t('panels.replies.approve.reject')} submitVariant="destructive" onSubmit={reject}
        others={[{ label: t('panels.guests.back'), onClick: () => { action.setError(null); setRejecting(false); } }]}>
        <PanelNote><p className="whitespace-pre-wrap">{t('panels.frame.quote', { text })}</p></PanelNote>
        <PanelField key="reason" label={t('panels.replies.approve.reason')} needed={!reason.trim()}>
          <Textarea rows={3} autoFocus value={reason} maxLength={REJECTION_REASON_MAX_LENGTH} onChange={(event) => setReason(event.target.value)} />
        </PanelField>
      </PanelFrame>
    );
  }
  return (
    <PanelFrame action={action} submitLabel={t('panels.replies.approve.submit')} onSubmit={approve} others={[{ label: t('panels.replies.approve.reject'), onClick: () => { action.setError(null); setRejecting(true); } }]}>
      {asked ? <MessageQuote author={guest} message={asked} /> : thread.isError ? <PanelNote>{t('panels.replies.approve.noMessage')}</PanelNote> : null}
      {failure ? <PanelNote tone="warn">{originErrorMessage(failure, t)}</PanelNote> : null}
      <PanelField label={t(draft.isAiGenerated ? 'panels.replies.approve.written' : 'panels.replies.approve.text')} hint={t('panels.replies.approve.editable')} needed={problem !== null}
        error={problem ? t(problem.key, { max: problem.max }) : undefined}>
        <Textarea rows={6} value={text} maxLength={isReviewReply(draft) ? REVIEW_REPLY_MAX_LENGTH : MESSAGE_TEXT_MAX_LENGTH} onChange={(event) => setText(event.target.value)} />
      </PanelField>
    </PanelFrame>
  );
}
