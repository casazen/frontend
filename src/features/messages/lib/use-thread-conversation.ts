import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAgentsOn } from '@/features/agents/use-agents-on';
import { usePageVisible } from '@/hooks/use-page-visible';
import { useMarkHubThreadRead, useMessageThread, useSendHubReply } from '@/queries/use-message-thread';
import type { MessageHubMessage } from '@/types';
import type { BubbleActions } from '../components/message-bubble';
import { buildThreadItems, resendKeyOf, resentMessageIds, type SenderLabels } from './thread-items';

const NONE: readonly MessageHubMessage[] = [];

interface ThreadConversationOptions {
  canWrite: boolean;
  earlier?: readonly MessageHubMessage[];
  labels?: Partial<SenderLabels>;
}

/** One conversation as the host works on it: its messages, what is being sent, the draft and the ways on from a message that did not go. */
export function useThreadConversation(threadKey: string, { canWrite, earlier = NONE, labels }: ThreadConversationOptions) {
  const { t } = useTranslation();
  const agents = useAgentsOn().on;
  const visible = usePageVisible();
  const thread = useMessageThread(threadKey);
  const { mutate: markAsRead } = useMarkHubThreadRead(threadKey);
  const { pending, send, retry, discard } = useSendHubReply(threadKey);
  const [draft, setDraft] = useState('');
  const [resent, setResent] = useState<ReadonlySet<string>>(() => new Set());
  const [arrivedUnread, setArrivedUnread] = useState<ReadonlySet<string> | null>(null);
  const data = thread.data;

  const messages = useMemo(() => {
    if (!earlier.length) return data?.messages;
    return [...new Map([...earlier, ...(data?.messages ?? [])].map((message) => [message.id, message])).values()];
  }, [earlier, data?.messages]);
  // A refused message offered again loses its «Riprova» at once (`resent`, this page) and for good (a later message of the host with the
  // same text: the conversation opened again lists it), and the key of the send is made from the message: a second click, from this page
  // or from another one, never writes it twice.
  const alreadyResent = useMemo(() => new Set([...resent, ...resentMessageIds(messages ?? [])]), [resent, messages]);

  // Opening the conversation marks it as read: what was new when it opened stays marked until the page is left.
  if (data && arrivedUnread === null) {
    const inbound = data.messages.filter((message) => message.direction === 'Inbound');
    setArrivedUnread(new Set(data.unreadCount > 0 ? inbound.slice(-data.unreadCount).map((message) => message.id) : []));
  }

  // The guest's messages are marked as read once the host has the conversation in front of it (the page visible, and the right to write:
  // marking is a write); the newest one already marked is remembered, so that a failed mark is not repeated at every render.
  const unread = data?.unreadCount ?? 0;
  const newest = data?.messages.at(-1)?.id ?? null;
  const marked = useRef<string | null>(null);
  useEffect(() => {
    if (!canWrite || !visible || unread === 0 || newest === null || marked.current === newest) return;
    marked.current = newest;
    markAsRead();
  }, [canWrite, visible, unread, newest, markAsRead]);

  const actions: BubbleActions = {
    onResend: (message) => {
      setResent((all) => new Set(all).add(message.id));
      send(message.text, resendKeyOf(message.id));
    },
    onCheck: () => void thread.refetch(),
    checking: thread.isFetching,
    onRetryPending: retry,
    onEditPending: (item) => {
      setDraft(draft.trim() ? `${item.text}\n\n${draft}` : item.text);
      discard(item.key);
    },
  };
  const items = data
    ? buildThreadItems({ ...data, messages: messages ?? [] }, pending, {
        guest: t('messages.thread.sender.guest'),
        you: t('messages.thread.sender.you'),
        assistant: t('messages.thread.sender.assistant'),
        automation: t('messages.thread.sender.automation'),
        agent: agents ? (name) => t('agents.places.agentNamed', { name }) : undefined,
        ...labels,
      })
    : [];

  return {
    thread,
    messages,
    items,
    actions,
    resent: alreadyResent,
    unreadOnOpen: arrivedUnread ?? new Set<string>(),
    draft,
    setDraft,
    busy: pending.some((message) => message.status === 'sending'),
    sendDraft: (text: string) => {
      send(text);
      setDraft('');
    },
  };
}
