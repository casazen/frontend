import { useMemo, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Clock, Inbox, SearchX, Sparkles, Star, Wrench } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ListPagination } from '@/components/shared/list-view/list-pagination';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { UnreadMessagesBadge } from '@/components/shared/unread-messages-badge';
import { Badge } from '@/components/ui/badge';
import { SkeletonList } from '@/components/ui/skeleton';
import { useNow } from '@/hooks/use-now';
import { messageThreadPath } from '@/lib/message-hub-routes';
import { cn } from '@/lib/utils';
import type { MessageHubPage, MessageHubThread } from '@/types';
import { hideCheckInLink } from '../lib/automatic-message';
import { awaitsReply, hasInboxFilters, sentForYou, type InboxState } from '../lib/inbox-state';
import { PropertyNameWithThumb } from '@/features/properties/components/property-thumb';
import { formatListTime, formatStayRange } from '../lib/thread-format';
import { ChannelBadge } from './channel-badge';
import { GuestAvatar } from './guest-avatar';
import { DraftPanel } from './draft-panel';
import { ReviewRow } from './review-row';

interface ThreadRowProps {
  thread: MessageHubThread;
  selected: boolean;
  inlineDraft: boolean;
  /** The query string the row keeps, so that the page of the conversation draws the same list. */
  search: string;
  now: Date;
  showNeedsReply: boolean;
  showSentForYou: boolean;
  compact: boolean;
  canWrite: boolean;
  propertyPhotos?: ReadonlyMap<string, readonly string[]>;
}

function ThreadRow({ thread, selected, inlineDraft, search, now, showNeedsReply, showSentForYou, compact, canWrite, propertyPhotos }: ThreadRowProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language;
  const guest = thread.guestName?.trim() || t('messages.thread.sender.guest');
  const origin = thread.lastMessageOrigin;
  const prefix =
    origin === 'Person'
      ? t('messages.thread.sender.you')
      : origin === 'Assistant'
        ? t('messages.thread.sender.assistant')
        : origin === 'Automation'
          ? t('messages.thread.sender.automation')
          : null;
  const start = thread.preview?.trim();
  const text = start && origin === 'Automation' && !canWrite ? hideCheckInLink(start, t('messages.thread.linkHidden')) : start;
  const body = text || (thread.previewAttachment ? t(`messages.whatsApp.media.${thread.previewAttachment}`) : '');
  const preview = body ? (prefix ? `${prefix}: ${body}` : body) : t(thread.source === 'WhatsApp' ? 'messages.whatsApp.contentUnavailable' : 'messages.thread.fileOnly');
  const stay = formatStayRange(thread.checkInDate, thread.checkOutDate, locale);
  const unread = thread.unreadCount > 0;
  const sentBy = showSentForYou && thread.kind !== 'Review' ? sentForYou(thread) : null;
  const needsReply = showSentForYou ? awaitsReply(thread) : thread.needsReply;
  const stateWord = thread.state === 'Closed' ? t('messages.thread.closed') : thread.state === 'Archived' ? t('messages.thread.archived') : null;

  return (
    <li>
      <Link
        to={`${messageThreadPath(thread.threadKey)}${search}`}
        aria-current={selected ? 'true' : undefined}
        data-testid="message-thread-row"
        data-thread-key={thread.threadKey}
        className={cn(
          'group relative grid min-h-11 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 rounded-sm px-3 py-2.5 outline-none transition-colors hover:bg-muted/65 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
          !compact && 'xl:grid-cols-[auto_minmax(12rem,1.35fr)_minmax(12rem,1fr)_6rem_auto] xl:gap-x-4 xl:px-5',
          selected && 'bg-primary-soft before:absolute before:inset-y-4 before:left-0 before:w-1 before:rounded-full before:bg-primary',
        )}
      >
        <GuestAvatar name={thread.guestName} className={cn('self-start', thread.source === 'WhatsApp' && 'bg-success-soft text-success-foreground')} />
        <div className="min-w-0 self-start">
          <p className={cn('truncate tracking-tight', unread ? 'font-bold' : 'font-semibold')}>{guest}</p>
          <p className={cn('mt-0.5 line-clamp-2 break-words text-sm leading-5', unread ? 'font-medium text-foreground' : 'text-muted-foreground')}>{preview}</p>
        </div>
        <div className={cn('col-start-3 row-start-1 flex flex-col items-end gap-1 self-start', !compact && 'xl:col-start-4 xl:self-center')}>
          <time dateTime={thread.lastMessageAt} className="whitespace-nowrap text-xs tabular-nums text-muted-foreground">{formatListTime(thread.lastMessageAt, locale, now)}</time>
          <UnreadMessagesBadge count={thread.unreadCount} />
        </div>
        <div className={cn('col-span-2 col-start-2 mt-1.5 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground', !compact && 'xl:col-span-1 xl:col-start-3 xl:row-start-1 xl:mt-0')}>
          <ChannelBadge channel={thread.channel} origin={thread.bookingOrigin} />
          {thread.businessNumber && <span className="whitespace-nowrap tabular-nums"><span className="sr-only">{t('messages.whatsApp.sender')} </span><bdi>{thread.businessNumber}</bdi></span>}
          {thread.supplierName ? (
            <Badge variant="secondary" className="max-w-full gap-1" data-testid="thread-supplier-label">
              <Wrench className="size-3 shrink-0" aria-hidden="true" />
              <span className="truncate">{t('messages.suppliers.label', { name: thread.supplierName })}</span>
            </Badge>
          ) : null}
          {thread.bookingCode ? (
            <span>{thread.bookingCode}</span>
          ) : !thread.bookingId && thread.source !== 'WhatsApp' ? (
            <Badge variant="secondary" data-testid="thread-request-label">
              {t('messages.thread.request')}
            </Badge>
          ) : null}
          {thread.unassigned ? (
            <span>{t('messages.thread.unassigned')}</span>
          ) : thread.propertyName ? (
            <PropertyNameWithThumb name={thread.propertyName} photoUrls={thread.propertyId ? propertyPhotos?.get(thread.propertyId) : undefined} />
          ) : null}
          {!compact && stay ? <span>{stay}</span> : null}
          {stateWord ? <span>{stateWord}</span> : null}
          {showNeedsReply && needsReply ? <Badge variant="warning">{t('messages.filter.toRespond')}</Badge> : null}
          {sentBy ? (
            <Badge variant="outline" className="gap-1 border-info-border bg-info-soft text-info-foreground" data-testid="thread-sent-for-you">
              {sentBy === 'assistant' ? <Sparkles className="size-3" aria-hidden="true" /> : <Clock className="size-3" aria-hidden="true" />}
              {t(sentBy === 'assistant' ? 'messages.thread.sentByAssistant' : 'messages.thread.sentAutomatically')}
            </Badge>
          ) : null}
        </div>
        {!compact && <ChevronRight aria-hidden="true" className="col-start-5 row-start-1 hidden size-4 text-muted-foreground xl:block" />}
      </Link>
      {inlineDraft && (
          <DraftPanel threadKey={thread.threadKey} canAsk={false} inline />
        )}
    </li>
  );
}

interface ThreadListProps {
  page: MessageHubPage | undefined;
  loading: boolean;
  error: unknown;
  onRetry: () => void;
  state: InboxState;
  search: string;
  selectedKey?: string;
  draftKey?: string;
  compact?: boolean;
  onChange: (changes: Partial<InboxState>) => void;
  noConversation?: ReactNode;
  canWrite?: boolean;
  propertyPhotos?: ReadonlyMap<string, readonly string[]>;
  showSentForYou?: boolean;
}

/**
 * The rows of the messages, with what the person needs when there are none (NF-61): the words while it loads, a retry when it fails
 * (never an empty list for an error), the page empty because nothing waits for an answer, or because the search finds nothing, each in
 * simple words with the one thing to do about it. Pagination at the bottom when there is more than a page.
 */
export function ThreadList({ draftKey, page, loading, error, onRetry, state, search, selectedKey, compact = false, onChange, noConversation, canWrite = false, propertyPhotos, showSentForYou = false }: ThreadListProps) {
  const { t } = useTranslation();
  const nowMs = useNow();
  const now = useMemo(() => new Date(nowMs), [nowMs]);

  if (loading) return <SkeletonList items={compact ? 4 : 5} label={t('messages.inbox.loading')} />;
  if (error && !page) return <ErrorState testId="messages-error" title={t('messages.loadError')} error={error} onRetry={onRetry} />;

  const items = page?.items ?? [];
  if (items.length === 0) {
    const className = compact ? 'py-8' : undefined;
    if (state.bookingId && noConversation) return <>{noConversation}</>;
    const reviews = state.view === 'reviews';
    if (hasInboxFilters(state)) {
      return (
        <EmptyState
          className={className}
          icon={SearchX}
          title={reviews ? t('reviews.hub.noMatch') : t('messages.empty.noMatch')}
          description={reviews ? t('reviews.hub.noMatchHint') : t('messages.empty.noMatchHint')}
          action={{ label: t('messages.filter.clear'), onClick: () => onChange({ channel: null, propertyId: null, bookingId: null, q: '' }) }}
        />
      );
    }
    if (reviews) {
      return <EmptyState className={className} icon={Star} title={t('reviews.hub.empty')} description={t('reviews.hub.emptyHint')} />;
    }
    if (state.view === 'suppliers') {
      return <EmptyState className={className} icon={Wrench} title={t('messages.suppliers.empty')} description={t('messages.suppliers.emptyHint')} />;
    }
    if (state.view === 'toRespond') {
      return (
        <EmptyState
          className={className}
          icon={Inbox}
          title={t('messages.empty.toRespond')}
          description={t('messages.empty.toRespondHint')}
          action={{ label: t('messages.empty.showAll'), onClick: () => onChange({ view: 'all' }) }}
        />
      );
    }
    return (
      <EmptyState
        className={className}
        icon={Inbox}
        title={state.view === 'unread' ? t('messages.empty.unread') : t('messages.empty.all')}
        description={state.view === 'unread' ? t('messages.empty.unreadHint') : t('messages.empty.allHint')}
      />
    );
  }

  return (
    <div className="space-y-4" data-testid="message-thread-list">
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {t('messages.loadError')}
        </p>
      ) : null}
      <ul aria-label={t('messages.inbox.listLabel')} className="divide-y divide-border/65">
        {items.map((thread) =>
          thread.kind === 'Review' ? (
            <ReviewRow key={thread.threadKey} thread={thread} selected={thread.threadKey === selectedKey} search={search} now={now} compact={compact} propertyPhotos={propertyPhotos} />
          ) : (
            <ThreadRow
              key={thread.threadKey}
              inlineDraft={draftKey === thread.threadKey}
              thread={thread}
              selected={thread.threadKey === selectedKey}
              search={search}
              now={now}
              showNeedsReply={state.view !== 'toRespond'}
              showSentForYou={showSentForYou}
              compact={compact}
              canWrite={canWrite}
              propertyPhotos={propertyPhotos}
            />
          ),
        )}
      </ul>
      {page ? <ListPagination page={page.page} pageSize={page.pageSize} totalCount={page.totalCount} onPageChange={(next) => onChange({ page: next })} /> : null}
    </div>
  );
}
