import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Mail, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { MessageList, ReplyForm } from '@/features/owner-portal/conversation-thread';
import { PortalLoading, PortalNotice, PortalPageHeading, PortalReadProblem, TOUCH } from '@/features/owner-portal/portal-parts';
import { ownerPortalPaths } from '@/features/owner-portal/paths';
import { ConversationList } from '@/features/owner-portal/conversation-list';
import { useOwnerPortalLayout } from '@/features/owner-portal/owner-portal-layout-model';
import { useOwnerConversations, useOwnerMessages } from '@/queries/ownerPortal';

/**
 * One conversation of the inbox (`/portale-proprietari/messaggi/:conversationId`, the link of the e-mail that tells the owner the agency wrote: the id only). It reads the messages
 * and the list of conversations (for the subject), shows the thread and the reply form. A conversation that is not the person's own, or that does not exist, is the same
 * «not found» (the server answers 404 for both): the page never says which. No polling: the thread is read when it opens and when the window comes back, and «Aggiorna» reads it again.
 */
export function OwnerConversation() {
  const { t } = useTranslation();
  const { conversationId } = useParams<{ conversationId: string }>();
  const messages = useOwnerMessages(conversationId);
  const conversations = useOwnerConversations();
  const conversation = conversations.data?.find((item) => item.id === conversationId);
  const layout = useOwnerPortalLayout();

  const back = (
    <Button asChild variant="ghost" className={`${TOUCH} -ml-3`}>
      <Link to={ownerPortalPaths.messages}>
        <ArrowLeft aria-hidden="true" className="h-4 w-4" />
        {t('ownerPortal.inbox.thread.back')}
      </Link>
    </Button>
  );

  if (!conversationId) return <PortalNotice state="unavailable" testId="owner-conversation-missing" />;

  const thread = (
    <div className="min-w-0 space-y-6">
      <div className="space-y-2">
        {back}
        <PortalPageHeading
          icon={Mail}
          title={conversation?.subject ?? t('ownerPortal.inbox.thread.title')}
          description={conversation ? t(`ownerPortal.inbox.topic.${conversation.topic}`) : undefined}
          actions={
            <Button type="button" variant="outline" className={TOUCH} onClick={() => void messages.refetch()} loading={messages.isFetching && !messages.isLoading}>
              <RefreshCw aria-hidden="true" className="h-4 w-4" />
              {t('ownerPortal.inbox.thread.refresh')}
            </Button>
          }
        />
      </div>

      {messages.isLoading ? (
        <PortalLoading label={t('ownerPortal.inbox.loading')} />
      ) : messages.isError ? (
        <PortalReadProblem
          error={messages.error}
          failedTitle={t('ownerPortal.inbox.thread.error')}
          onRetry={() => void messages.refetch()}
          testId="owner-messages-error"
        />
      ) : messages.data ? (
        <>
          {messages.data.length === 0 ? (
            <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground" data-testid="owner-messages-empty">
              {t('ownerPortal.inbox.thread.empty')}
            </p>
          ) : (
            <MessageList conversationId={conversationId} messages={messages.data} />
          )}
          <ReplyForm conversationId={conversationId} />
        </>
      ) : null}
    </div>
  );

  if (!layout) return thread;
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(16rem,22rem)_minmax(0,1fr)]" data-testid="owner-messages-split">
      <aside aria-label={t('ownerPortal.inbox.listTitle')} className="hidden lg:block">
        <ConversationList selectedId={conversationId} compact />
      </aside>
      {thread}
    </div>
  );
}
