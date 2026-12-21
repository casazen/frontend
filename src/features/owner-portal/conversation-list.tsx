import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { cn } from '@/lib/utils';
import { useOwnerConversations } from '@/queries/ownerPortal';
import { ownerPortalPaths } from './paths';
import { PortalLoading, PortalReadProblem } from './portal-parts';

const WHEN: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' };

export function ConversationList({ selectedId, compact = false }: { selectedId?: string; compact?: boolean }) {
  const { t, i18n } = useTranslation();
  const conversations = useOwnerConversations();

  if (conversations.isLoading) return <PortalLoading label={t('ownerPortal.inbox.loading')} />;
  if (conversations.isError) {
    return (
      <PortalReadProblem
        error={conversations.error}
        failedTitle={t('ownerPortal.inbox.error')}
        onRetry={() => void conversations.refetch()}
        testId="owner-conversations-error"
      />
    );
  }
  if (!conversations.data || conversations.data.length === 0) {
    return (
      <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground" data-testid="owner-conversations-empty">
        {t('ownerPortal.inbox.empty')}
      </p>
    );
  }
  return (
    <ul className={compact ? 'space-y-2' : 'space-y-3'} data-testid="owner-conversations">
      {conversations.data.map((conversation) => (
        <li
          key={conversation.id}
          className={cn(
            'relative min-w-0 rounded-md border bg-card focus-within:ring-2 focus-within:ring-ring hover:bg-muted/40',
            compact ? 'p-3' : 'p-4',
            conversation.id === selectedId && 'border-[var(--resident-active)] bg-[var(--resident-tint)]',
          )}
        >
          <Link
            to={ownerPortalPaths.conversation(conversation.id)}
            aria-current={conversation.id === selectedId ? 'page' : undefined}
            className="block min-h-11 break-words font-medium after:absolute after:inset-0 after:content-[''] focus-visible:outline-none"
          >
            {conversation.subject}
          </Link>
          <p className="mt-1 text-sm text-muted-foreground">
            {t(`ownerPortal.inbox.topic.${conversation.topic}`)} · {t('ownerPortal.inbox.lastMessage', { when: formatRomeDateTime(conversation.lastMessageAt, i18n.language, WHEN) })}
          </p>
        </li>
      ))}
    </ul>
  );
}
