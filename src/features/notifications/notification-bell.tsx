import { useContext, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Bell, CheckCheck, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import type { InAppNotification } from '@/api/notifications.api';
import { useAppShell } from '@/components/layout/app-shell-context';
import { formatAbsolute, formatRelative } from '@/components/shared/timeline/timeline-time';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { isGuidedDemo } from '@/lib/guided-demo/session';
import { getDemoProfileKey, isDemoMode } from '@/config/demo.config';
import { WorkspaceContext } from '@/contexts/workspace-context';
import { useAuth } from '@/hooks/use-auth';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { cn } from '@/lib/utils';
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotificationList,
  useUnreadNotificationCount,
} from '@/queries/use-notifications';
import { AgentNewsList } from '@/features/agents/nudges/agent-news-list';
import { useAgentNews } from '@/features/agents/nudges/use-agent-news';
import { useGuestRequestNotificationDetail } from '@/features/guest-requests/components/guest-request-notification-detail';
import { GUEST_REQUESTS_PATH } from '@/features/guest-requests/guest-request-model';
import { badgeText, guestExtraTone, isCheckinQueueType, isGuestExtraType, notificationKind, notificationRoute, type GuestExtraTone } from './notification-model';
import type { NotificationsChange } from './realtime-client';

const CHECK_INS_PATH = '/app/short-rent/check-ins';
import { useNotificationsRealtime } from './use-notifications-realtime';
import { useMovedPagePath } from '@/hooks/use-moved-page-path';

const NEW_NOTIFICATION_TOAST_MS = 8_000;

const GUEST_EXTRA_TILE: Record<GuestExtraTone, string> = {
  pending: 'bg-primary-soft text-primary-text',
  paid: 'bg-success-soft text-success-foreground',
  closed: 'bg-muted text-muted-foreground',
};

function relativeTime(createdAt: string, locale: string): string {
  const at = new Date(createdAt);
  if (Number.isNaN(at.getTime())) return '';
  const now = new Date();
  return formatRelative(at, now, locale) ?? formatAbsolute(at, now, locale);
}

interface RowProps {
  notification: InAppNotification;
  onOpen: (notification: InAppNotification) => void;
}

function NotificationRow({ notification, onOpen }: RowProps) {
  const { t, i18n } = useTranslation();
  const { icon: Icon, textKey } = notificationKind(notification.type);
  const unread = notification.readAt === null;
  const when = relativeTime(notification.createdAt, i18n.language);
  const tone = guestExtraTone(notification.type);
  const detail = useGuestRequestNotificationDetail(notification.type, tone ? notification.entityId : null);
  const tile = tone ? GUEST_EXTRA_TILE[tone] : unread ? 'bg-primary-soft text-primary-text' : 'bg-muted text-muted-foreground';

  return (
    <li>
      <button
        type="button"
        data-testid="notification-row"
        data-unread={unread || undefined}
        onClick={() => onOpen(notification)}
        className={cn(
          'flex min-h-14 w-full items-start gap-3 px-4 py-3 text-left text-sm outline-none transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
          unread && 'bg-primary-soft/40',
        )}
      >
        <span className={cn("mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl", tile)}>
          <Icon aria-hidden="true" className="size-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className={cn('block break-words', unread && 'font-semibold')}>{t(textKey)}</span>
          {detail || when ? (
            <span className="block text-xs text-foreground/70">
              {detail}
              {detail && when ? ' · ' : null}
              {when ? <time dateTime={notification.createdAt}>{when}</time> : null}
            </span>
          ) : null}
        </span>
        {unread ? (
          <span className="mt-1 inline-flex shrink-0 items-center gap-1 rounded-full bg-primary-soft px-2 py-1 text-xs font-medium text-primary-text">
            <span aria-hidden="true" className="block size-1.5 rounded-full bg-primary" />
            <span>{t('notifications.unreadDot')}</span>
          </span>
        ) : null}
      </button>
    </li>
  );
}

export function NotificationBell() {
  const { isAuthenticated, kind, user, getAccessToken } = useAuth();
  const userId = user && 'sub' in user && typeof user.sub === 'string' ? user.sub : null;
  if (isAuthenticated && kind === 'demo' && isGuidedDemo() && ['short-stay', 'dual'].includes(getDemoProfileKey())) {
    return <LiveNotificationBell userId="guided-demo" getAccessToken={getAccessToken} readOnly />;
  }
  if (!isAuthenticated || kind !== 'auth0' || isDemoMode || userId === null) return null;
  return <LiveNotificationBell userId={userId} getAccessToken={getAccessToken} />;
}

function LiveNotificationBell({ userId, getAccessToken, readOnly = false }: { readOnly?: boolean; userId: string; getAccessToken: () => Promise<string | undefined> }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const shell = useAppShell();
  const hasPermission = useContext(WorkspaceContext)?.hasPermission;
  const { pathOf } = useMovedPagePath();
  const [open, setOpen] = useState(false);

  const announceNew = (change: NotificationsChange) => {
    if (change.type === null || open) return;
    const found = notificationRoute({ type: change.type, entityId: change.entityId }, shell?.contextKey ?? null, hasPermission);
    const route = found && pathOf(found);
    toast(t(notificationKind(change.type).textKey), {
      id: `notification:${change.type}:${change.entityId ?? ''}`,
      duration: NEW_NOTIFICATION_TOAST_MS,
      action: route ? { label: t('notifications.toastOpen'), onClick: () => void navigate(route) } : undefined,
    });
  };

  const channel = useNotificationsRealtime({ enabled: !readOnly, userId, getAccessToken, onNewNotification: announceNew });
  const count = useUnreadNotificationCount({ pollWhileDisconnected: !readOnly && channel !== 'connected' });
  const unread = count.data ?? 0;
  const list = useNotificationList(open);
  const agentNews = useAgentNews(open && !readOnly);
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();

  const [seen, setSeen] = useState<number | null>(null);
  const [announcement, setAnnouncement] = useState('');
  if (count.isSuccess && unread !== seen) {
    setSeen(unread);
    if (seen !== null && unread > seen) setAnnouncement(t('notifications.unreadLive', { count: unread }));
    else if (unread === 0) setAnnouncement('');
  }

  const checkinQueue = useFeatureFlags().flags.checkinQueue;
  const items = useMemo(() => list.data?.pages.flatMap((page) => (Array.isArray(page?.items) ? page.items : [])) ?? [], [list.data]);

  const days = useMemo(() => {
    const date = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'long' });
    const groups = new Map<string, InAppNotification[]>();
    for (const item of items) {
      const at = new Date(item.createdAt);
      const day = Number.isNaN(at.getTime()) ? '' : date.format(at);
      const group = groups.get(day);
      if (group) group.push(item);
      else groups.set(day, [item]);
    }
    return Array.from(groups);
  }, [items, i18n.language]);

  const openNotification = (notification: InAppNotification) => {
    if (!readOnly && notification.readAt === null) markRead.mutate(notification.id);
    setOpen(false);
    const route = notificationRoute(notification, shell?.contextKey ?? null, hasPermission);
    if (route) void navigate(pathOf(route));
  };

  const label = unread > 0 ? t('notifications.bellWithCount', { count: unread }) : t('notifications.bell');

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            data-testid="notification-bell"
            aria-label={label}
            className="relative flex size-11 items-center justify-center rounded-lg text-foreground outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring md:size-10"
          >
            <Bell aria-hidden="true" className="size-5 max-md:size-[22px]" />
            {unread > 0 ? (
              <span
                data-testid="notification-badge"
                aria-hidden="true"
                className={cn(
                  'pointer-events-none absolute -top-0.5 right-0 inline-flex max-md:right-1 max-md:top-1 max-md:h-[18px] max-md:min-w-[18px] max-md:text-[11px] h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-semibold leading-none tabular-nums ring-2 ring-background',
                  shell?.contextKey === 'admin' ? 'bg-[var(--terra-600)] text-white' : 'bg-primary text-primary-foreground',
                )}
              >
                {badgeText(unread)}
              </span>
            ) : null}
          </button>
        </PopoverTrigger>
        <PopoverContent align="end" aria-label={t('notifications.title')} className="flex max-h-[min(36rem,calc(100dvh-6rem))] w-[28rem] flex-col overflow-hidden rounded-2xl p-0" data-testid="notification-panel">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
            <h2 className="text-xl font-semibold tracking-tight">{t('notifications.title')}</h2>
            {!readOnly && <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={unread === 0 || markAll.isPending}
              onClick={() => markAll.mutate()}
              data-testid="notifications-mark-all"
            >
              <CheckCheck aria-hidden="true" className="mr-1.5 size-4" />
              {t('notifications.markAllRead')}
            </Button>}
          </div>
          {markAll.isError ? (
            <p role="alert" className="border-b px-4 py-2 text-sm text-destructive">
              {t('notifications.markAllReadError')}
            </p>
          ) : null}
          <div className="min-h-0 flex-1 overflow-y-auto">
            <AgentNewsList news={agentNews} onOpen={() => setOpen(false)} />
            {list.isPending ? (
              <p role="status" className="flex items-center gap-2 px-4 py-6 text-sm text-foreground/70">
                <Loader2 aria-hidden="true" className="size-4 animate-spin" />
                {t('notifications.loading')}
              </p>
            ) : list.isError && items.length === 0 ? (
              <div role="alert" className="space-y-2 px-4 py-6 text-sm">
                <p className="text-destructive">{t('notifications.loadError')}</p>
                <Button type="button" variant="outline" size="sm" onClick={() => void list.refetch()}>
                  {t('notifications.retry')}
                </Button>
              </div>
            ) : items.length === 0 && agentNews.length === 0 ? (
              <p className="px-4 py-6 text-sm text-foreground/70" data-testid="notifications-empty">
                {t('notifications.empty')}
              </p>
            ) : (
              <div>
                {days.map(([day, notifications]) => (
                  <section key={day}>
                    {day && <h3 className="bg-muted px-4 py-2 text-xs font-semibold text-foreground">{day}</h3>}
                    <ul aria-label={day || t('notifications.listLabel')} className="divide-y">
                      {notifications.map(notification => <NotificationRow key={notification.id} notification={notification} onOpen={openNotification} />)}
                    </ul>
                  </section>
                ))}
              </div>
            )}
            {list.hasNextPage ? (
              <div className="border-t p-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="w-full"
                  disabled={list.isFetchingNextPage}
                  onClick={() => void list.fetchNextPage()}
                  data-testid="notifications-load-more"
                >
                  {list.isFetchingNextPage ? t('notifications.loadingMore') : t('notifications.loadMore')}
                </Button>
              </div>
            ) : null}
          </div>
          {items.some((item) => isGuestExtraType(item.type)) || (checkinQueue && items.some((item) => isCheckinQueueType(item.type))) ? (
            <div className="space-y-1 border-t p-2">
              {items.some((item) => isGuestExtraType(item.type)) ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="w-full font-semibold text-primary-text"
                data-testid="notifications-guest-requests"
                onClick={() => {
                  setOpen(false);
                  void navigate(GUEST_REQUESTS_PATH);
                }}
              >
                {t('notifications.allGuestRequests')}
              </Button>
              ) : null}
              {checkinQueue && items.some((item) => isCheckinQueueType(item.type)) ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="w-full font-semibold text-primary-text"
                  data-testid="notifications-check-ins"
                  onClick={() => {
                    setOpen(false);
                    void navigate(CHECK_INS_PATH);
                  }}
                >
                  {t('notifications.allCheckIns')}
                </Button>
              ) : null}
            </div>
          ) : null}
        </PopoverContent>
      </Popover>
      <span role="status" aria-live="polite" aria-atomic="true" className="sr-only" data-testid="notifications-live">
        {announcement}
      </span>
    </>
  );
}
