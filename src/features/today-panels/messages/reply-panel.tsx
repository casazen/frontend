import { useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { messageHubApi } from '@/api/message-hub.api';
import { Textarea } from '@/components/ui/textarea';
import { TranslateButton } from '@/features/messages/components/translate-button';
import { resendKeyOf } from '@/features/messages/lib/thread-items';
import { getProblemMessage, translateErrorCode } from '@/lib/api-errors';
import { messageThreadPath } from '@/lib/message-hub-routes';
import { newIdempotencyKey } from '@/queries/use-thread-send';
import { GUEST_MESSAGE_MAX_LENGTH, type MessageHubMessage, type MessageHubThreadDetail } from '@/types';
import { KnownPanelError, knownPanelMessage } from '../known-panel-error';
import { usePanel, usePanelAction } from '../panel-context';
import { PanelField } from '../panel-field';
import { PanelFrame } from '../panel-frame';
import { PanelNote } from '../panel-parts';
import { threadKeyOf } from './thread-key';
import { MessageQuote } from './message-quote';

const LINK = 'inline-flex min-h-11 items-center text-sm font-semibold text-primary-text underline underline-offset-3';

export default function ReplyPanel() {
  const { t } = useTranslation();
  const { item } = usePanel();
  const threadKey = threadKeyOf(item) ?? '';
  const thread = useQuery({ queryKey: ['today-panels', 'thread', threadKey], queryFn: () => messageHubApi.getThread(threadKey), gcTime: 0, staleTime: Infinity });
  if (!thread.data) return <PanelFrame loading={!thread.isError} failed={thread.isError && { error: getProblemMessage(thread.error, t), onRetry: () => void thread.refetch() }} />;
  return <Reply threadKey={threadKey} thread={thread.data} />;
}

/** What the guest wrote after the last thing that reached them: a reply the channel refused did not answer anything. */
function unanswered(messages: readonly MessageHubMessage[]): MessageHubMessage[] {
  const answered = messages.findLastIndex((message) => message.direction === 'Outbound' && message.deliveryState !== 'Error');
  return messages.slice(answered + 1).filter((message) => message.direction === 'Inbound');
}

function Reply({ threadKey, thread }: { threadKey: string; thread: MessageHubThreadDetail }) {
  const { t, i18n } = useTranslation();
  const { item, setDirty } = usePanel();
  const action = usePanelAction();
  const last = thread.messages.at(-1);
  const refused = last?.direction === 'Outbound' && last.deliveryState === 'Error' ? last : null;
  const [text, setText] = useState(refused?.text ?? '');
  const [unverified, setUnverified] = useState(last?.direction === 'Outbound' && last.deliveryState === 'ManualVerify');
  const attempt = useRef(refused ? { text: refused.text.trim(), key: resendKeyOf(refused.id) } : null);
  const guest = thread.guestName ?? thread.booking?.guestName ?? item.stay?.guestName ?? t('dashboard.todo.RespondToGuest.guestFallback');
  const written = text.trim();
  const same = refused !== null && written === refused.text.trim();
  const waiting = unanswered(thread.messages);
  const conversation = <Link to={messageThreadPath(threadKey)} className={LINK}>{t('panels.replies.reply.open')}</Link>;

  const send = () => void action.run(async () => {
    if (attempt.current?.text !== written) attempt.current = { text: written, key: newIdempotencyKey() };
    const answer = await messageHubApi.reply(threadKey, written, attempt.current.key);
    if (answer.state === 'Error') {
      attempt.current = null;
      throw new KnownPanelError(translateErrorCode(answer.errorCode, t) ?? t('messages.state.errorHint'));
    }
    if (answer.state === 'ManualVerify') {
      setUnverified(true);
      return;
    }
    return { title: t('panels.replies.reply.sent', { name: guest }), body: answer.state === 'Sent' ? undefined : t('panels.replies.reply.queued') };
  }, { message: knownPanelMessage });

  const quotes = waiting.map((message) => (
    <MessageQuote key={message.id} author={guest} message={message}>
      <TranslateButton threadKey={threadKey} source={{ messageId: message.id }} targetLanguage={i18n.language.slice(0, 2)} label={t('messages.thread.translate')} />
    </MessageQuote>
  ));
  if (unverified) return <PanelFrame>{quotes}<PanelNote tone="warn" testId="reply-unverified">{t('messages.state.needsVerificationHint')}</PanelNote>{conversation}</PanelFrame>;
  if (!thread.allowedActions.canReply) return <PanelFrame>{quotes}<PanelNote tone="warn">{t('panels.replies.reply.closed')}</PanelNote>{conversation}</PanelFrame>;

  return (
    <PanelFrame action={action} submitLabel={t(same ? 'panels.replies.reply.resend' : 'messages.composer.send')} onSubmit={send} links={conversation}>
      {quotes}
      {refused ? (
        <PanelNote tone="warn" testId="reply-refused">
          <p className="font-semibold">{t(refused.origin === 'Assistant' ? 'panels.replies.reply.refusedAi' : 'panels.replies.reply.refused')}</p>
          <p>{t('panels.replies.reply.refusedHint')}</p>
        </PanelNote>
      ) : null}
      <PanelField label={t('messages.composer.label')} needed={!written}>
        <Textarea rows={5} value={text} maxLength={GUEST_MESSAGE_MAX_LENGTH} placeholder={t('messages.composer.placeholder')} onChange={(event) => setText(event.target.value)} />
      </PanelField>
      {written ? (
        <div className="space-y-2">
          <TranslateButton threadKey={threadKey} source={{ text: written }} targetLanguage="en" label={t('panels.replies.reply.translate')} onUse={(translated) => { setText(translated); setDirty(true); }} />
        </div>
      ) : null}
    </PanelFrame>
  );
}
