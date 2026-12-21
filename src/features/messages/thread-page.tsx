import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useMutation } from '@tanstack/react-query';
import { messageHubApi } from '@/api/message-hub.api';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarDays, Link2, SearchX } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { MessageThread } from '@/components/shared/message-thread';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { FROM_DESKTOP_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { useOnlineStatus } from '@/hooks/use-online-status';
import { usePageVisible } from '@/hooks/use-page-visible';
import { usePageTitle } from '@/hooks/use-page-title';
import { useWorkspace } from '@/hooks/use-workspace';
import { getHttpStatus } from '@/lib/api-errors';
import { WhatsAppContextPanel } from './components/whatsapp-context-panel';
import { withListReturn } from '@/lib/list-return';
import { MESSAGES_PATH } from '@/lib/message-hub-routes';
import { useMarkHubThreadRead, useMessageThread, useSendHubReply } from '@/queries/use-message-thread';
import { useProperties } from '@/queries/use-properties';
import { PropertyNameWithThumb } from '@/features/properties/components/property-thumb';
import { StayPathStrip } from '@/features/stay-journey/stay-path-strip';
import type { MessageHubMessage, MessageHubThreadDetail } from '@/types';
import { BookingCard } from './components/booking-card';
import { ChannelBadge } from './components/channel-badge';
import { DraftPanel } from './components/draft-panel';
import { GuestAvatar } from './components/guest-avatar';
import { InboxPane } from './components/inbox-pane';
import { MessageBubble, type BubbleActions } from './components/message-bubble';
import { ReplyComposer } from './components/reply-composer';
import { guestProfilePath } from './lib/guest-profile';
import { isReviewThreadKey } from './lib/review-model';
import { buildThreadItems, resendKeyOf, resentMessageIds, type HubThreadItem } from './lib/thread-items';
import { ReviewThreadView } from './review-thread-page';

function cannotReplyKey(reason: string | null | undefined): string {
  if (reason === 'mapping_not_confirmed') return 'messages.actions.mappingNotConfirmed';
  if (reason === 'whatsapp_window_closed') return 'messages.whatsApp.windowClosed';
  if (reason === 'whatsapp_disconnected') return 'messages.whatsApp.disconnected';
  if (reason === 'thread_closed') return 'messages.actions.threadClosed';
  // The chat of the listing is not in the license of the channel manager yet: a reply would be refused, so the box says it instead of failing (E23/F01/US01/T03).
  if (reason === 'chat_not_licensed') return 'messages.actions.chatNotLicensed';
  return 'messages.actions.cannotReply';
}

function ThreadSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-busy="true" className="space-y-3" data-testid="messages-thread-loading">
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className="space-y-3">
        <Skeleton className="h-64 w-full rounded-xl motion-reduce:animate-none" />
        <Skeleton className="h-28 w-full rounded-xl motion-reduce:animate-none" />
      </div>
    </div>
  );
}

function CannotReply({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-lg border bg-muted/40 p-3 text-sm" role="status" data-testid="thread-cannot-reply">
      {children}
    </div>
  );
}

interface ConversationProps {
  threadKey: string;
  thread: MessageHubThreadDetail;
  title: string;
  listPath: string;
  bookingDetails?: ReactNode;
  historyControl?: ReactNode;
  items: HubThreadItem[];
  actions: BubbleActions;
  resent: ReadonlySet<string>;
  canWrite: boolean;
  draft: string;
  onDraft: (value: string) => void;
  onSend: (text: string) => void;
  busy: boolean;
}

/** The middle column: where the conversation comes from, its messages oldest first, and the box that answers it, or why there is none. */
function Conversation({ threadKey, thread, title, listPath, bookingDetails, historyControl, items, actions, resent, canWrite, draft, onDraft, onSend, busy }: ConversationProps) {
  const { t, i18n } = useTranslation();
  const online = useOnlineStatus();
  const hostLanguage = i18n.language.startsWith('en') ? 'en' : 'it';
  const name = thread.guestName?.trim() || thread.booking?.guestName || t('messages.thread.sender.guest');
  const { allowedActions } = thread;
  const stateWord = thread.state === 'Closed' ? t('messages.thread.closed') : thread.state === 'Archived' ? t('messages.thread.archived') : null;
  const properties = useProperties({ mode: 'short' });
  const propertyPhotos = Array.isArray(properties.data) ? properties.data.find((property) => property.id === thread.propertyId)?.photoUrls : undefined;

  return (
    <section className="flex min-h-0 min-w-0 flex-col lg:border-l" aria-label={t('messages.thread.title')} data-testid="messages-conversation">
      <header className="shrink-0 space-y-2 border-b px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
          <Link to={listPath} aria-label={t('messages.thread.backToList')} title={t('messages.thread.backToList')}
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden">
            <ArrowLeft className="size-5" aria-hidden="true" />
          </Link>
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
            <span className="hidden sm:inline-flex"><GuestAvatar name={thread.guestName ?? thread.booking?.guestName} /></span>
            <div className="min-w-0">
              <h1 className="break-words text-xl font-semibold tracking-tight">{title}</h1>
              {thread.contactNumber && <p dir="ltr" className="text-sm text-muted-foreground">{thread.contactNumber}</p>}
              {thread.visitorEmail ? <p className="break-all text-sm text-muted-foreground">{thread.visitorEmail}</p> : null}
              {thread.propertyName ? <p className="text-sm text-muted-foreground"><PropertyNameWithThumb name={thread.propertyName} photoUrls={propertyPhotos} /></p> : null}
            </div>
          </div>
          {bookingDetails}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <ChannelBadge channel={thread.channel} origin={thread.booking?.origin} />
          {thread.businessNumber && <span className="inline-flex items-center gap-1 text-muted-foreground">{t('messages.whatsApp.line')} <bdi className="font-medium tabular-nums text-foreground">{thread.businessNumber}</bdi></span>}
          {thread.kind === 'Request' && thread.source !== 'WhatsApp' ? (
            <Badge variant="secondary" data-testid="thread-request-label">
              {t('messages.thread.request')}
            </Badge>
          ) : null}
          {stateWord ? <span>{stateWord}</span> : null}
          {thread.unassigned ? <span>{t('messages.thread.unassigned')}</span> : null}
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-2 bg-muted/45 p-3 sm:p-4">
        {thread.anonymized ? (
          <p className="text-sm text-muted-foreground" data-testid="thread-anonymized">
            {t('messages.actions.anonymized')}
          </p>
        ) : null}
        {historyControl ?? (thread.hasEarlierMessages ? <p className="text-xs text-muted-foreground">{t('messages.thread.earlier')}</p> : null)}

        <MessageThread
          items={items}
          label={t('messages.thread.logLabel', { name })}
          emptyText={t('messages.thread.empty')}
          className={thread.source === 'WhatsApp'
            ? 'min-h-24 max-h-none flex-1 overscroll-contain rounded-xl border-transparent bg-transparent p-1 sm:p-2'
            : 'max-h-[min(30rem,55dvh)] min-h-48 flex-1 rounded-xl border-transparent bg-transparent p-1 sm:p-2 lg:max-h-none lg:min-h-0 lg:overscroll-contain'}
          renderItem={(item) => (
            <MessageBubble item={item} threadKey={threadKey} hostLanguage={hostLanguage} canWrite={canWrite && (thread.source !== 'WhatsApp' || allowedActions.canReply)} resent={resent} actions={actions} />
          )}
        />
      </div>

      <div className="shrink-0 space-y-3 border-t bg-muted/15 p-3 sm:p-5 lg:max-h-[55%] lg:overflow-y-auto lg:overscroll-contain">
        {!allowedActions.canReply ? (
          <CannotReply>
            <p>{t(cannotReplyKey(allowedActions.reason))}</p>
          </CannotReply>
        ) : !canWrite ? (
          <CannotReply>
            <p>{t('messages.actions.readOnly')}</p>
          </CannotReply>
        ) : (
          <>
            {/* The draft of the assistant (E05/F05/US04): only with the flag `messageAssistant` and the permission to decide approvals; it renders nothing otherwise. */}
            {(thread.source === 'Direct' || thread.source === 'Ota') ? <DraftPanel threadKey={threadKey} canAsk /> : null}
            <ReplyComposer
              threadKey={threadKey}
              withChannelTemplates={thread.source === 'Ota'}
              value={draft}
              onChange={onDraft}
              onSend={onSend}
              busy={busy}
              disabledReason={online ? null : t('messages.composer.offline')}
              contactDetailsAllowed={allowedActions.contactDetailsAllowed}
            />
          </>
        )}
      </div>
    </section>
  );
}

const bookingPath = (bookingId: string) => `/app/short-rent/bookings/${encodeURIComponent(bookingId)}`;

function ThreadView({ threadKey }: { threadKey: string }) {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  const { flags } = useFeatureFlags();
  const { search } = useLocation();
  const navigate = useNavigate();
  const canWrite = hasPermission('short-rent', 'booking.write');
  const visible = usePageVisible();
  const withList = useMediaQuery(FROM_DESKTOP_QUERY);
  const laptop = useMediaQuery('(width >= 80rem)');
  const thread = useMessageThread(threadKey);
  const { mutate: markAsRead } = useMarkHubThreadRead(threadKey);
  const { pending, send, retry, discard } = useSendHubReply(threadKey);
  const [draft, setDraft] = useState('');
  const [resent, setResent] = useState<ReadonlySet<string>>(() => new Set());
  const data = thread.data;
  // A refused message offered again loses its «Riprova» at once (`resent`, this page) and for good (a later message of the host with the
  // same text: the conversation opened again lists it), and the key of the send is made from the message: a second click, from this page
  // or from another one, never writes it twice.
  const [earlier, setEarlier] = useState<MessageHubMessage[]>([]);
  const [historyComplete, setHistoryComplete] = useState(false);
  const history = useMutation({
    mutationFn: (before: string) => messageHubApi.earlierWhatsApp(threadKey, before),
    onSuccess: page => {
      if (page.length === 0) setHistoryComplete(true);
      else setEarlier(previous => [...page, ...previous]);
    },
  });
  const messages = useMemo(() => {
    if (!earlier.length) return data?.messages;
    return [...new Map([...earlier, ...(data?.messages ?? [])].map(m => [m.id, m])).values()];
  }, [earlier, data?.messages]);
  const alreadyResent = useMemo(() => new Set([...resent, ...resentMessageIds(messages ?? [])]), [resent, messages]);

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

  const busy = pending.some((message) => message.status === 'sending');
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
      })
    : [];

  const title = data ? data.guestName?.trim() || data.booking?.guestName || (data.kind === 'Request' ? t('messages.thread.request') : t('messages.thread.title')) : t('messages.thread.title');
  usePageTitle(title);
  const listPath = search ? `${MESSAGES_PATH}${search}` : withListReturn(MESSAGES_PATH);

  let content: ReactNode;
  if (thread.isPending) {
    content = <ThreadSkeleton label={t('messages.thread.loading')} />;
  } else if (!data) {
    const status = getHttpStatus(thread.error);
    content =
      status === 404 || status === 400 ? (
        <EmptyState
          icon={SearchX}
          title={t('messages.thread.notFound')}
          description={t('messages.thread.notFoundHint')}
          action={{ label: t('messages.thread.backToList'), href: withListReturn(MESSAGES_PATH) }}
        />
      ) : (
        <ErrorState testId="messages-thread-error" title={t('messages.thread.loadError')} error={thread.error} onRetry={() => void thread.refetch()} />
      );
  } else {
    const isWhatsApp = data.source === 'WhatsApp';
    const contextColumn = isWhatsApp || flags.inboxTwoColumns;
    const withBookingPane = contextColumn && laptop;
    const stayBookingId = flags.inboxTwoColumns && flags.stayJourney ? data.booking?.bookingId : undefined;
    const DetailIcon = isWhatsApp ? Link2 : CalendarDays;
    const detailsTitle = t(isWhatsApp ? 'messages.whatsApp.context.title' : 'messages.bookingCard.details');
    const booking = isWhatsApp ? (
      <WhatsAppContextPanel threadKey={threadKey} canWrite={canWrite} canSaveLead={hasPermission('short-rent', 'guest.write')}
        canReadProperties={hasPermission('short-rent', 'property.read')} canRequestService={hasPermission('short-rent', 'servicerequest.write')} />
    ) : data.booking ? (
      <div className="space-y-3">
        {stayBookingId ? (
          <StayPathStrip bookingId={stayBookingId} onOpenStep={(step) => navigate(`${bookingPath(stayBookingId)}?step=${step}`)} />
        ) : null}
        <BookingCard
          card={data.booking}
          bookingPath={bookingPath(data.booking.bookingId)}
          profilePath={guestProfilePath(data.customer?.guestId, hasPermission, flags)}
        />
      </div>
    ) : (
      <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground" data-testid="booking-card-none">
        {t('messages.bookingCard.none')}
      </p>
    );
    content = (
      <div className={`grid min-h-0 min-w-0 flex-1 overflow-hidden rounded-2xl border bg-card lg:min-h-[26rem] lg:grid-cols-[minmax(16rem,30%)_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)] ${contextColumn ? 'xl:grid-cols-[minmax(15rem,25%)_minmax(0,1fr)_minmax(16rem,25%)]' : ''}`} data-testid="messages-workspace">
        {withList ? (
          <aside aria-label={t('messages.inbox.title')} className="flex min-h-0 min-w-0 flex-col">
            <InboxPane selectedKey={threadKey} compact canWrite={canWrite} />
          </aside>
        ) : null}
        <Conversation
          threadKey={threadKey}
          thread={data}
          title={title}
          listPath={listPath}
          bookingDetails={withBookingPane ? null : (
            <Dialog>
              <DialogTrigger asChild>
                <Button type="button" variant="outline" size="sm" aria-label={detailsTitle} title={detailsTitle} className="min-h-11 min-w-11 shrink-0">
                  <DetailIcon className="size-4" aria-hidden="true" />
                  <span className="sm:hidden">{isWhatsApp ? t('messages.whatsApp.context.linked') : detailsTitle}</span>
                  <span className="hidden sm:inline">{detailsTitle}</span>
                </Button>
              </DialogTrigger>
              <DialogContent aria-describedby={undefined} className="sm:max-h-[85dvh] sm:overflow-y-auto">
                <DialogHeader><DialogTitle>{detailsTitle}</DialogTitle></DialogHeader>
                {booking}
              </DialogContent>
            </Dialog>
          )}
          historyControl={data.source === 'WhatsApp' && data.hasEarlierMessages ? (
            <div>
              {!historyComplete && <Button variant="ghost" disabled={history.isPending} onClick={() => messages?.[0] && history.mutate(messages[0].id)}>
                {t('messages.whatsApp.earlier')}
              </Button>}
              {history.isError && <p role="alert">{t('messages.thread.loadError')}</p>}
            </div>
          ) : undefined}
          items={items}
          actions={actions}
          resent={alreadyResent}
          canWrite={canWrite}
          draft={draft}
          onDraft={setDraft}
          onSend={(text) => {
            send(text);
            setDraft('');
          }}
          busy={busy}
        />
        {withBookingPane ? <aside aria-label={detailsTitle} className="min-h-0 min-w-0 overflow-y-auto border-l bg-muted/25 p-4">{booking}</aside> : null}
      </div>
    );
  }

  return (
    <AppShell>
      <div className="flex min-h-0 flex-1 flex-col gap-4" data-chat-viewport={data?.source === 'WhatsApp' ? '' : undefined} data-app-viewport data-testid="messages-thread-page">
        {!data ? <PageHeader title={title} crumbs="auto" /> : null}
        {thread.isError && data ? (
          <p className="text-sm text-destructive" role="alert">
            {t('messages.thread.refreshError')}
          </p>
        ) : null}
        {content}
      </div>
    </AppShell>
  );
}

/**
 * `/app/short-rent/messages/:threadKey`: one conversation (NF-61, NF-63, NF-64). The messages in the middle, oldest first, with the inbox beside them on desktop. Booking details open on demand at every width. A conversation with no booking yet is a «Richiesta», and offers
 * only what its channel allows. It reads again when it opens, on return to the window and every minute while visible, and marks the
 * guest's messages as read once it is in front of the host.
 *
 * The state of the page (the draft, what was sent again) belongs to the conversation: another one starts clean.
 *
 * A key that starts with `otareview:` or `review:` is not a conversation but a review of a guest (E05/F06/US02, NF-69): the page is then `ReviewThreadView`, with its own reading and its own
 * actions. The endpoints of a conversation answer 404 to such a key, so none of them is asked.
 */
export function ThreadPage() {
  const { threadKey = '' } = useParams<{ threadKey: string }>();
  if (isReviewThreadKey(threadKey)) return <ReviewThreadView key={threadKey} threadKey={threadKey} />;
  return <ThreadView key={threadKey} threadKey={threadKey} />;
}
