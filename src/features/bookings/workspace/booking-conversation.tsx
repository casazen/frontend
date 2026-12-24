import type { CSSProperties, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { ExternalLink, MessageSquare } from 'lucide-react';
import { InfoCard } from '@/components/shared/calm';
import { ErrorState } from '@/components/shared/error-state';
import { MessageThread } from '@/components/shared/message-thread';
import { NoticeBar } from '@/components/shared/notice-bar';
import { StatusPill } from '@/components/shared/status/status-pill';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { DraftPanel } from '@/features/messages/components/draft-panel';
import { ContactOptionsPanel } from '@/features/messages/components/contact-options-panel';
import { MessageBubble } from '@/features/messages/components/message-bubble';
import { ReplyComposer } from '@/features/messages/components/reply-composer';
import { cannotReplyKey } from '@/features/messages/lib/cannot-reply';
import { channelIcon, channelLabel } from '@/features/messages/lib/channels';
import { formatMessageDay } from '@/features/messages/lib/thread-format';
import { useThreadConversation } from '@/features/messages/lib/use-thread-conversation';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { useOnlineStatus } from '@/hooks/use-online-status';
import { messagesOfBookingPath } from '@/lib/message-hub-routes';
import { romeDateOf, todayInRome } from '@/lib/stay-dates';
import { useContactOptions } from '@/queries/use-message-thread';
import { useUiStore } from '@/store/ui-store';
import { LISTING_LANGUAGES, type Booking } from '@/types';
import { BookingMessagesSection } from '../components/booking-messages-section';

interface BookingConversationProps {
  booking: Booking;
  canWrite: boolean;
  aside?: ReactNode;
}

const CARD = 'lg:min-h-0 lg:flex-1 max-md:border-0 max-md:bg-transparent max-md:[&>header]:flex-nowrap max-md:[&>header]:px-0 max-md:[&>header>div:last-child]:shrink-0';
const BODY = 'gap-0 p-0 max-md:gap-0 max-md:p-0 sm:px-0 lg:min-h-0 lg:flex-1';

/** The conversation of a booking is answered from here when it has a thread; without one, the ways the channel leaves to write to the guest. */
export function BookingConversation({ booking, canWrite, aside }: BookingConversationProps) {
  const { t } = useTranslation();
  const options = useContactOptions(booking.id);
  if (options.data?.threadKey) return <ThreadConversation key={options.data.threadKey} threadKey={options.data.threadKey} booking={booking} canWrite={canWrite} aside={aside} />;
  return (
    <InfoCard divided icon={MessageSquare} title={t('bookingWorkspace.messages.conversation')} className={CARD} aside={aside} bodyClassName="lg:min-h-0 lg:flex-1">
      {options.isPending ? <ConversationSkeleton /> : (
        <>
          <BookingMessagesSection booking={booking} expanded />
          {options.data?.channel === 'Email' ? <ContactOptionsPanel bookingId={booking.id} canWrite={canWrite} /> : null}
        </>
      )}
    </InfoCard>
  );
}

function ConversationSkeleton() {
  const { t } = useTranslation();
  return (
    <div role="status" aria-busy="true" className="space-y-3 p-4 sm:p-5" data-testid="booking-messages-loading">
      <span className="sr-only">{t('booking.messages.loading')}</span>
      <Skeleton aria-hidden="true" className="ml-auto h-16 w-3/4" />
      <Skeleton aria-hidden="true" className="h-16 w-3/4" />
    </div>
  );
}

function guestLanguageName(language: string | undefined, locale: string): string | null {
  if (!language) return null;
  try {
    return new Intl.DisplayNames([locale], { type: 'language' }).of(language) ?? null;
  } catch {
    return null;
  }
}

function ThreadConversation({ threadKey, booking, canWrite, aside }: BookingConversationProps & { threadKey: string }) {
  const { t, i18n } = useTranslation();
  const online = useOnlineStatus();
  const phone = useMediaQuery(PHONE_QUERY);
  const { thread, items, actions, resent, unreadOnOpen, draft, setDraft, busy, sendDraft } = useThreadConversation(threadKey, {
    canWrite,
    labels: { automation: t('bookingWorkspace.messages.automatic') },
  });
  const bottomBar = useUiStore((state) => state.bottomBarVisible);
  const data = thread.data;
  const name = data?.guestName?.trim() || [booking.guest.firstName, booking.guest.lastName].filter(Boolean).join(' ') || t('booking.messages.guestFallback');
  const firstName = booking.guest.firstName?.trim() || name;
  const language = guestLanguageName(booking.guestLanguage?.language, i18n.language);
  const today = todayInRome();
  const dayOf = (at: string | null) => (at ? romeDateOf(at) : today);
  const channel = data ? t('bookingWorkspace.messages.channel', { channel: channelLabel(data.channel, t) }) : '';

  return (
    <InfoCard divided icon={MessageSquare} title={phone && data ? `${t('bookingWorkspace.messages.conversation')} · ${channelLabel(data.channel, t)}` : t('bookingWorkspace.messages.conversation')} className={CARD} bodyClassName={BODY} data-testid="booking-messages"
      status={data ? <StatusPill tone="info" icon={channelIcon(data.channel)} className="max-md:hidden" data-testid="channel-badge">{channel}</StatusPill> : undefined}
      aside={(
        <>
        {aside}
        <Button asChild variant="ghost" size="icon" className="size-9 pointer-coarse:size-11">
          <Link to={messagesOfBookingPath(booking.id)} aria-label={t('booking.messages.openHub')} title={t('booking.messages.openHub')} data-testid="booking-messages-hub-link">
            <ExternalLink aria-hidden="true" className="size-4" />
          </Link>
        </Button>
        </>
      )}>
      {thread.isPending ? <ConversationSkeleton /> : !data ? (
        <ErrorState bare testId="booking-messages-error" title={t('messages.thread.loadError')} error={thread.error} onRetry={() => void thread.refetch()} />
      ) : (
        <>
          {thread.isError ? <NoticeBar tone="danger" className="m-4 mb-0">{t('messages.thread.refreshError')}</NoticeBar> : null}
          <MessageThread
            items={items}
            label={t('messages.thread.logLabel', { name })}
            emptyText={t('booking.messages.empty', { name: firstName })}
            className="max-h-none min-h-48 space-y-4 rounded-none border-0 bg-transparent px-4 py-5 max-md:space-y-3 max-md:overflow-visible max-md:px-0 max-md:py-3 sm:px-5 md:max-lg:max-h-[60dvh] lg:flex-1 lg:overscroll-contain"
            renderItem={(item, previous) => (
              <>
                {!previous || dayOf(previous.at) !== dayOf(item.at) ? (
                  <p className="mx-auto w-fit rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-foreground/70 max-md:bg-transparent">
                    {dayOf(item.at) === today
                      ? t('bookingWorkspace.messages.today', { day: formatMessageDay(item.at ?? new Date().toISOString(), i18n.language) })
                      : formatMessageDay(item.at as string, i18n.language)}
                  </p>
                ) : null}
                <MessageBubble layout="booking" item={item} threadKey={threadKey} hostLanguage={i18n.language.startsWith('en') ? 'en' : 'it'} canWrite={canWrite}
                  resent={resent} actions={actions} unread={unreadOnOpen.has(item.id)} />
              </>
            )}
          />
          <div
            className="shrink-0 border-t border-[var(--stone-100)] p-4 max-md:sticky max-md:bottom-(--actions-bottom) max-md:z-30 max-md:-mx-4 max-md:border-border max-md:bg-card max-md:px-3 max-md:py-2.5 md:p-5 lg:max-h-[60%] lg:overflow-y-auto"
            style={{ '--actions-bottom': bottomBar ? 'calc(var(--bottom-nav-height) + env(safe-area-inset-bottom, 0px))' : 'env(safe-area-inset-bottom, 0px)' } as CSSProperties}
          >
            {!data.allowedActions.canReply ? (
              <NoticeBar tone="neutral"><span data-testid="booking-messages-closed">{t(cannotReplyKey(data.allowedActions.reason))}</span></NoticeBar>
            ) : !canWrite ? (
              <p className="text-sm text-muted-foreground" data-testid="booking-messages-read-only">{t('booking.messages.readOnly')}</p>
            ) : (
              <ReplyComposer
                threadKey={threadKey}
                withChannelTemplates={data.source === 'Ota'}
                value={draft}
                onChange={setDraft}
                onSend={sendDraft}
                busy={busy}
                disabledReason={online ? null : t('messages.composer.offline')}
                contactDetailsAllowed={data.allowedActions.contactDetailsAllowed}
                booking={{
                  channel,
                  language: LISTING_LANGUAGES.find((code) => code === booking.guestLanguage?.language),
                  placeholder: language
                    ? t('bookingWorkspace.messages.placeholderLanguage', { name: firstName, language: language })
                    : t('bookingWorkspace.messages.placeholder', { name: firstName }),
                  assistant: data.source === 'Direct' || data.source === 'Ota' ? <DraftPanel threadKey={threadKey} canAsk inToolbar /> : null,
                }}
              />
            )}
          </div>
        </>
      )}
    </InfoCard>
  );
}
