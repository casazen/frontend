import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertCircle, Loader2, MessageSquare, RefreshCw } from 'lucide-react';
import { MessageThread, type ThreadItem } from '@/components/shared/message-thread';
import { Button } from '@/components/ui/button';
import { usePageVisible } from '@/hooks/use-page-visible';
import { useWorkspace } from '@/hooks/use-workspace';
import { getProblemMessage } from '@/lib/api-errors';
import { messagesOfBookingPath } from '@/lib/message-hub-routes';
import { cn } from '@/lib/utils';
import { useBookingThread, useMarkThreadRead } from '@/queries/use-booking-messages';
import { type Booking } from '@/types';

interface BookingMessagesSectionProps {
  booking: Booking;
  expanded?: boolean;
}

function MessagesLink({ bookingId }: { bookingId: string }) {
  const { t } = useTranslation();
  return (
    <Button asChild variant="outline" size="sm" className="w-fit">
      <Link to={messagesOfBookingPath(bookingId)} data-testid="booking-messages-hub-link">
        <MessageSquare className="size-4" aria-hidden="true" />
        {t('booking.messages.openHub')}
      </Link>
    </Button>
  );
}

export function BookingMessagesSection({ booking, expanded = false }: BookingMessagesSectionProps) {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  const canWrite = hasPermission('short-rent', 'booking.write');
  const canOpenMessages = hasPermission('short-rent', 'booking.read');
  const thread = useBookingThread(booking.id);
  const { mutate: markAsRead } = useMarkThreadRead(booking.id);
  // The newest message already marked, so that a failed mark is not repeated at every render.
  const unread = thread.data?.unreadCount ?? 0;
  const newest = thread.data?.messages.at(-1)?.id ?? null;
  const marked = useRef<string | null>(null);
  const visible = usePageVisible();
  useEffect(() => {
    if (!canWrite || !visible || unread === 0 || newest === null || marked.current === newest) return;
    marked.current = newest;
    markAsRead();
  }, [canWrite, visible, unread, newest, markAsRead]);

  const guestName = [booking.guest.firstName, booking.guest.lastName].filter(Boolean).join(' ').trim() || t('booking.messages.guestFallback');
  const firstName = booking.guest.firstName?.trim() || guestName;
  const you = t('booking.messages.you');
  const items: ThreadItem[] = [
    ...(thread.data?.messages ?? []).map((message) => ({
      id: message.id,
      mine: message.sender === 'Host',
      author: message.sender === 'Host' ? you : guestName,
      text: message.text,
      at: message.createdAt,
    })),
  ];

  if (thread.isPending) {
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status" data-testid="booking-messages-loading">
        <Loader2 className="h-4 w-4 animate-spin" />
        {t('booking.messages.loading')}
      </p>
    );
  }

  if (thread.isError || !thread.data) {
    return (
      <div className="flex gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-3" role="alert" data-testid="booking-messages-error">
        <AlertCircle className="mt-0.5 h-5 w-5 flex-shrink-0 text-destructive" />
        <div className="space-y-2">
          <p className="text-sm text-destructive">{getProblemMessage(thread.error, t) ?? t('booking.messages.loadError')}</p>
          <Button type="button" variant="outline" size="sm" onClick={() => void thread.refetch()}>
            <RefreshCw className="mr-2 h-4 w-4" />
            {t('booking.messages.retry')}
          </Button>
        </div>
      </div>
    );
  }

  if (thread.data.state === 'Unavailable') {
    return (
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground" data-testid="booking-messages-unavailable">
          {t('booking.messages.unavailable')}
        </p>
        {canOpenMessages ? <MessagesLink bookingId={booking.id} /> : null}
      </div>
    );
  }

  return (
    <div className={cn('space-y-3', expanded && 'lg:flex lg:min-h-0 lg:flex-1 lg:flex-col lg:gap-3 lg:space-y-0')} data-testid="booking-messages">
      <MessageThread
        items={items}
        label={t('booking.messages.logLabel', { name: guestName })}
        emptyText={t('booking.messages.empty', { name: firstName })}
        className={expanded ? 'lg:min-h-0 lg:max-h-none lg:flex-1 lg:overscroll-contain' : undefined}
      />

      {thread.data.state === 'Closed' ? (
        <div className="space-y-1 rounded-lg border bg-muted/40 p-3" data-testid="booking-messages-closed">
          <p className="font-medium">{t('booking.messages.closedTitle')}</p>
          <p className="text-sm text-muted-foreground">{t('booking.messages.closedDescription')}</p>
        </div>
      ) : canWrite ? null : (
        <p className="text-sm text-muted-foreground" data-testid="booking-messages-read-only">
          {t('booking.messages.readOnly')}
        </p>
      )}
      {canOpenMessages && <MessagesLink bookingId={booking.id} />}
    </div>
  );
}
