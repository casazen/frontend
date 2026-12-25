import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import i18n from '@/i18n/config';
import { guestExtraRequestsApi } from '@/api/guest-extra-requests.api';
import { notificationsApi, type InAppNotification } from '@/api/notifications.api';
import { AppShellContext } from '@/components/layout/app-shell-context';
import type { AppContextKey } from '@/config/route-manifest';
import { guestRequest } from '@/features/guest-requests/__tests__/guest-request-fixtures';
import { UNREAD_COUNT_KEY } from '@/queries/use-notifications';
import { agentsApi } from '@/api/agents.api';
import type { ContextBootstrapDto } from '@/api/contexts';
import { DEFAULT_FEATURE_FLAGS, type FeatureFlags } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { WorkspaceContext, type WorkspaceContextValue } from '@/contexts/workspace-context';
import { useAgentsStore } from '@/features/agents/agents-store';
import { SUGGESTIONS, UPDATED } from '@/test/agents-create-fixtures';
import { SHORT_RENT_ROLE_PERMISSIONS, workspacePredicateOf } from '@/test/host-roles';
import { contextOf } from '@/test/org-contexts';
import { NotificationBell } from '../notification-bell';
import type { NotificationsChange } from '../realtime-client';

const auth = vi.hoisted(() => ({
  value: { isAuthenticated: true, kind: 'auth0', user: { sub: 'auth0|u1' }, getAccessToken: async () => 'token' } as Record<string, unknown>,
}));
const realtime = vi.hoisted(() => ({
  state: 'connected' as 'connected' | 'connecting' | 'disconnected',
  options: undefined as { onNewNotification?: (change: NotificationsChange) => void } | undefined,
}));
const toastMock = vi.hoisted(() => vi.fn());

vi.mock('@/hooks/use-auth', () => ({ useAuth: () => auth.value }));
vi.mock('../use-notifications-realtime', () => ({
  useNotificationsRealtime: (options: { onNewNotification?: (change: NotificationsChange) => void }) => {
    realtime.options = options;
    return realtime.state;
  },
}));
vi.mock('sonner', () => ({ toast: toastMock }));
vi.mock('@/api/agents.api', () => ({ agentsApi: { notices: { list: vi.fn() }, suggestions: { list: vi.fn() }, improvements: { list: vi.fn() } } }));
vi.mock('@/api/notifications.api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/notifications.api')>()),
  notificationsApi: { list: vi.fn(), unreadCount: vi.fn(), markRead: vi.fn(), markAllRead: vi.fn() },
}));

const NOW = new Date().toISOString();
const note = (id: string, type: string, entityId: string | null, readAt: string | null = null): InAppNotification => ({ id, type, entityId, createdAt: NOW, readAt });

function Where() {
  const location = useLocation();
  return <output data-testid="where">{`${location.pathname}${location.search}`}</output>;
}

function renderBell(context: AppContextKey = 'short-rent', checkinQueue = false, flags: Partial<FeatureFlags> = {}, contexts: ContextBootstrapDto[] = []) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const view = render(
    <QueryClientProvider client={client}>
      <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, checkinQueue, ...flags }, isLoading: false }}>
        <WorkspaceContext.Provider value={contexts.length > 0 ? { contexts, hasPermission: workspacePredicateOf(contexts) } as unknown as WorkspaceContextValue : undefined}>
          <MemoryRouter initialEntries={['/app/short-rent']}>
            <AppShellContext.Provider value={{ contextKey: context }}>
              <NotificationBell />
              <Where />
            </AppShellContext.Provider>
          </MemoryRouter>
        </WorkspaceContext.Provider>
      </FeatureFlagsContext.Provider>
    </QueryClientProvider>,
  );
  return { client, ...view };
}

describe('NotificationBell (UI-12)', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    realtime.state = 'connected';
    auth.value = { isAuthenticated: true, kind: 'auth0', user: { sub: 'auth0|u1' }, getAccessToken: async () => 'token' };
    vi.mocked(notificationsApi.unreadCount).mockResolvedValue({ count: 3 });
    vi.mocked(notificationsApi.markRead).mockResolvedValue(undefined);
    vi.mocked(notificationsApi.markAllRead).mockResolvedValue(undefined);
    vi.mocked(notificationsApi.list).mockResolvedValue({
      items: [note('n1', 'guest-message', 'b-1'), note('n2', 'service-request-taken', 'sr-1'), note('n3', 'new-booking', 'b-2', NOW), note('n4', 'brand-new', 'x')],
      totalCount: 4,
      page: 1,
      pageSize: 20,
    });
    await i18n.changeLanguage('it');
  });

  afterEach(() => cleanup());

  it('NotificationBell_SignedOutOrNotAuth0_RendersNothingAndAsksNothing', () => {
    auth.value = { isAuthenticated: false, kind: 'auth0', user: undefined, getAccessToken: async () => undefined };
    const { container } = renderBell();
    expect(container.querySelector('[data-testid="notification-bell"]')).toBeNull();
    expect(notificationsApi.unreadCount).not.toHaveBeenCalled();

    cleanup();
    auth.value = { isAuthenticated: true, kind: 'anonymous', user: undefined, getAccessToken: async () => undefined };
    renderBell();
    expect(screen.queryByTestId('notification-bell')).not.toBeInTheDocument();
  });

  it('NotificationBell_UnreadNotifications_ShowsTheCountInTheBadgeAndInTheName', async () => {
    renderBell();
    expect(await screen.findByRole('button', { name: 'Notifiche, 3 da leggere' })).toBeInTheDocument();
    expect(screen.getByTestId('notification-badge')).toBe(screen.getByText('3', { exact: true }));
    expect(screen.getByTestId('notification-badge')).not.toHaveClass('sr-only');
  });

  it('NotificationBell_NothingUnread_HasNoBadge', async () => {
    vi.mocked(notificationsApi.unreadCount).mockResolvedValue({ count: 0 });
    renderBell();
    expect(await screen.findByRole('button', { name: 'Notifiche' })).toBeInTheDocument();
    await waitFor(() => expect(notificationsApi.unreadCount).toHaveBeenCalled());
    expect(screen.queryByTestId('notification-badge')).not.toBeInTheDocument();
  });

  it('NotificationBell_MoreThan99_CapsTheBadgeButNotTheName', async () => {
    vi.mocked(notificationsApi.unreadCount).mockResolvedValue({ count: 250 });
    renderBell();
    expect(await screen.findByRole('button', { name: 'Notifiche, 250 da leggere' })).toBeInTheDocument();
    expect(screen.getByTestId('notification-badge')).toHaveTextContent('99+');
  });

  it('NotificationBell_Opened_ListsTheNotificationsWithASentenceEachAndTheUnreadDot', async () => {
    renderBell();
    fireEvent.click(await screen.findByTestId('notification-bell'));

    const rows = await screen.findAllByTestId('notification-row');
    expect(rows).toHaveLength(4);
    expect(within(rows[0]).getByText('Un ospite ti ha scritto un messaggio.')).toBeInTheDocument();
    expect(within(rows[0]).getByText('Da leggere')).toBeInTheDocument();
    expect(within(rows[1]).getByText('Un fornitore ha preso in carico la tua richiesta.')).toBeInTheDocument();
    expect(within(rows[2]).queryByText('Da leggere')).not.toBeInTheDocument();
    expect(within(rows[3]).getByText('Hai una nuova notifica.')).toBeInTheDocument();
  });

  it('NotificationBell_GuestExtra_ShowsTheExtraAndThePropertyOrTheAmountButNotTheGuest', async () => {
    const get = vi.spyOn(guestExtraRequestsApi, 'get').mockImplementation(async (id) =>
      id === 'req-paid' ? guestRequest({ id, name: 'Transfer da Malpensa', amount: 80, status: 'Paid', tab: 'done' }) : guestRequest({ id }));
    vi.mocked(notificationsApi.list).mockResolvedValue({
      items: [note('g1', 'guest-extra-requested', 'req-1'), note('g2', 'guest-extra-paid', 'req-paid')],
      totalCount: 2, page: 1, pageSize: 20,
    });
    renderBell();
    fireEvent.click(await screen.findByTestId('notification-bell'));

    const rows = await screen.findAllByTestId('notification-row');
    expect(await within(rows[0]).findByText(/^Early check-in · Casa Ortensia ·/)).toBeInTheDocument();
    expect(await within(rows[1]).findByText(/^Transfer da Malpensa · 80\s€ ·/)).toBeInTheDocument();
    expect(rows[0]).not.toHaveTextContent('Lukas');
    get.mockRestore();
  });

  it('NotificationBell_English_ShowsTheSentencesInEnglish', async () => {
    await i18n.changeLanguage('en');
    renderBell();
    fireEvent.click(await screen.findByTestId('notification-bell'));
    expect(await screen.findByText('A guest sent you a message.')).toBeInTheDocument();
  });

  it('NotificationBell_ClickOnAGuestMessage_MarksItReadAndOpensTheMessagesOfTheBooking', async () => {
    renderBell();
    fireEvent.click(await screen.findByTestId('notification-bell'));
    fireEvent.click((await screen.findAllByTestId('notification-row'))[0]);

    await waitFor(() => expect(notificationsApi.markRead).toHaveBeenCalledWith('n1'));
    expect(screen.getByTestId('where')).toHaveTextContent('/app/short-rent/bookings/b-1?tab=messages');
    expect(screen.queryByTestId('notification-panel')).not.toBeInTheDocument();
  });

  it('NotificationBell_ClickOnAReadOne_NavigatesWithoutMarkingAgain', async () => {
    renderBell();
    fireEvent.click(await screen.findByTestId('notification-bell'));
    fireEvent.click((await screen.findAllByTestId('notification-row'))[2]);

    expect(screen.getByTestId('where')).toHaveTextContent('/app/short-rent/bookings/b-2');
    expect(notificationsApi.markRead).not.toHaveBeenCalled();
  });

  it('NotificationBell_ServiceRequestForASupplier_OpensTheRequestInTheInbox', async () => {
    renderBell('supplier');
    fireEvent.click(await screen.findByTestId('notification-bell'));
    fireEvent.click((await screen.findAllByTestId('notification-row'))[1]);
    expect(screen.getByTestId('where')).toHaveTextContent('/app/supplier/inbox/sr-1');
  });

  it('NotificationBell_ClickOnATicinoNotification_MarksItReadAndOpensTheLayerOfThePropertyOverTheCockpit', async () => {
    vi.mocked(notificationsApi.list).mockResolvedValue({ items: [note('t1', 'ticino-notification-overdue', 'p-1')], totalCount: 1, page: 1, pageSize: 20 });
    renderBell();
    fireEvent.click(await screen.findByTestId('notification-bell'));
    const row = (await screen.findAllByTestId('notification-row'))[0];
    expect(within(row).getByText('Sono passate le 24 ore per notificare alla polizia cantonale gli ospiti di un arrivo in Ticino.')).toBeInTheDocument();
    fireEvent.click(row);

    await waitFor(() => expect(notificationsApi.markRead).toHaveBeenCalledWith('t1'));
    expect(screen.getByTestId('where')).toHaveTextContent('/app/short-rent/compliance?detail=ticino:p-1');
    expect(screen.queryByTestId('notification-panel')).not.toBeInTheDocument();
  });

  it('NotificationBell_UnknownType_MarksItReadAndStaysWhereItIs', async () => {
    renderBell();
    fireEvent.click(await screen.findByTestId('notification-bell'));
    fireEvent.click((await screen.findAllByTestId('notification-row'))[3]);
    await waitFor(() => expect(notificationsApi.markRead).toHaveBeenCalledWith('n4'));
    expect(screen.getByTestId('where')).toHaveTextContent('/app/short-rent');
    expect(screen.getByTestId('where')).not.toHaveTextContent('bookings');
  });

  it('NotificationBell_MarkAll_CallsTheApiAndEmptiesTheBadge', async () => {
    const { client } = renderBell();
    fireEvent.click(await screen.findByTestId('notification-bell'));
    vi.mocked(notificationsApi.unreadCount).mockResolvedValue({ count: 0 });
    fireEvent.click(screen.getByRole('button', { name: 'Segna tutte come lette' }));

    await waitFor(() => expect(notificationsApi.markAllRead).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(client.getQueryData(UNREAD_COUNT_KEY)).toBe(0));
    await waitFor(() => expect(screen.queryByTestId('notification-badge')).not.toBeInTheDocument());
  });

  it('NotificationBell_MoreOnTheServer_LoadsTheNextPage', async () => {
    vi.mocked(notificationsApi.list)
      .mockResolvedValueOnce({ items: [note('n1', 'new-booking', 'b-1')], totalCount: 2, page: 1, pageSize: 1 })
      .mockResolvedValueOnce({ items: [note('n2', 'guest-message', 'b-2')], totalCount: 2, page: 2, pageSize: 1 });
    renderBell();
    fireEvent.click(await screen.findByTestId('notification-bell'));
    fireEvent.click(await screen.findByTestId('notifications-load-more'));

    await waitFor(() => expect(screen.getAllByTestId('notification-row')).toHaveLength(2));
    expect(notificationsApi.list).toHaveBeenLastCalledWith({ page: 2, pageSize: 20 });
    expect(screen.queryByTestId('notifications-load-more')).not.toBeInTheDocument();
  });

  it('NotificationBell_NoNotifications_SaysSo', async () => {
    vi.mocked(notificationsApi.list).mockResolvedValue({ items: [], totalCount: 0, page: 1, pageSize: 20 });
    renderBell();
    fireEvent.click(await screen.findByTestId('notification-bell'));
    expect(await screen.findByTestId('notifications-empty')).toBeInTheDocument();
  });

  it('NotificationBell_ListFails_ShowsAnErrorWithRetry', async () => {
    vi.mocked(notificationsApi.list).mockRejectedValueOnce(new Error('boom'));
    renderBell();
    fireEvent.click(await screen.findByTestId('notification-bell'));
    expect(await screen.findByText('Non riusciamo a caricare le notifiche.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Riprova' }));
    expect(await screen.findAllByTestId('notification-row')).toHaveLength(4);
  });

  it('NotificationBell_CountGrows_AnnouncesItInAPoliteLiveRegionButNotOnLoad', async () => {
    const { client } = renderBell();
    await screen.findByRole('button', { name: 'Notifiche, 3 da leggere' });
    const live = screen.getByTestId('notifications-live');
    expect(live).toHaveAttribute('aria-live', 'polite');
    expect(live).toHaveTextContent('');

    client.setQueryData(UNREAD_COUNT_KEY, 5);
    await waitFor(() => expect(live).toHaveTextContent('5 notifiche da leggere'));
  });

  it('NotificationBell_SocketDown_PollsTheCountEveryMinute', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      realtime.state = 'disconnected';
      renderBell();
      await screen.findByTestId('notification-bell');
      const calls = vi.mocked(notificationsApi.unreadCount).mock.calls.length;
      await vi.advanceTimersByTimeAsync(60_500);
      expect(vi.mocked(notificationsApi.unreadCount).mock.calls.length).toBeGreaterThan(calls);
    } finally {
      vi.useRealTimers();
    }
  });

  it('NotificationBell_SocketUp_DoesNotPoll', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      realtime.state = 'connected';
      renderBell();
      await screen.findByTestId('notification-bell');
      const calls = vi.mocked(notificationsApi.unreadCount).mock.calls.length;
      await vi.advanceTimersByTimeAsync(180_000);
      expect(vi.mocked(notificationsApi.unreadCount).mock.calls.length).toBe(calls);
    } finally {
      vi.useRealTimers();
    }
  });

  describe('the pop-up of a new notification', () => {
    const arrives = (change: NotificationsChange) => act(() => realtime.options?.onNewNotification?.(change));

    type ToastOptions = { id: string; duration: number; action?: { label: string; onClick: () => void } };
    const lastToast = () => {
      const [message, options] = toastMock.mock.lastCall as [string, ToastOptions];
      return { message, options };
    };

    it('NotificationBell_GuestCompletesTheCheckIn_ShowsAPopUpWithAnOpenButtonThatGoesToTheBooking', async () => {
      renderBell();
      await screen.findByTestId('notification-bell');

      arrives({ unreadCount: 4, type: 'guest-checkin-completed', entityId: 'b-1' });

      const { message, options } = lastToast();
      expect(message).toBe('Un ospite ha completato il check-in online.');
      expect(options.action?.label).toBe('Apri');
      expect(options.duration).toBeGreaterThanOrEqual(5_000);
      expect(screen.getByTestId('where')).toHaveTextContent('/app/short-rent');
      act(() => options.action?.onClick());
      expect(screen.getByTestId('where')).toHaveTextContent('/app/short-rent/bookings/b-1?tab=guest');
    });

    it.each([
      ['ticino-notification-due', 'Gli ospiti di un arrivo in Ticino vanno notificati alla polizia cantonale entro 24 ore.'],
      ['ticino-notification-overdue', 'Sono passate le 24 ore per notificare alla polizia cantonale gli ospiti di un arrivo in Ticino.'],
      ['ticino-notification-declared', 'Qualcuno del tuo team ha aggiornato la notifica alla polizia di un arrivo in Ticino.'],
    ])('NotificationBell_%s_ShowsAPopUpWithAnOpenButtonThatOpensTheLayerOfTheProperty', async (type, sentence) => {
      renderBell();
      await screen.findByTestId('notification-bell');

      arrives({ unreadCount: 4, type, entityId: 'p-1' });

      expect(lastToast().message).toBe(sentence);
      expect(lastToast().options.action?.label).toBe('Apri');
      act(() => lastToast().options.action?.onClick());
      expect(screen.getByTestId('where')).toHaveTextContent('/app/short-rent/compliance?detail=ticino:p-1');
    });

    it('NotificationBell_English_TheSentenceAndTheButtonAreInEnglish', async () => {
      await i18n.changeLanguage('en');
      renderBell();
      await screen.findByTestId('notification-bell');

      arrives({ unreadCount: 1, type: 'guest-checkin-completed', entityId: 'b-1' });

      expect(lastToast().message).toBe('A guest completed the online check-in.');
      expect(lastToast().options.action?.label).toBe('Open');
    });

    it('NotificationBell_ASupplier_TheButtonOpensTheRequestInTheInbox', async () => {
      renderBell('supplier');
      await screen.findByTestId('notification-bell');

      arrives({ unreadCount: 1, type: 'service-request-created', entityId: 'sr-9' });
      act(() => lastToast().options.action?.onClick());

      expect(screen.getByTestId('where')).toHaveTextContent('/app/supplier/inbox/sr-9');
    });

    it('NotificationBell_ATypeItDoesNotKnow_ShowsTheGenericSentenceWithNoButton', async () => {
      renderBell();
      await screen.findByTestId('notification-bell');

      arrives({ unreadCount: 1, type: 'from-the-future', entityId: 'x-1' });

      expect(lastToast().message).toBe('Hai una nuova notifica.');
      expect(lastToast().options.action).toBeUndefined();
    });

    it('NotificationBell_TheSameEventTwice_IsOnePopUp_AnotherEventIsAnother', async () => {
      renderBell();
      await screen.findByTestId('notification-bell');

      arrives({ unreadCount: 1, type: 'guest-message', entityId: 'b-1' });
      const first = lastToast().options.id;
      arrives({ unreadCount: 2, type: 'guest-message', entityId: 'b-1' });
      expect(lastToast().options.id).toBe(first);
      arrives({ unreadCount: 3, type: 'guest-message', entityId: 'b-2' });
      expect(lastToast().options.id).not.toBe(first);
    });

    it('NotificationBell_AChangeWithNoType_ShowsNothing', async () => {
      renderBell();
      await screen.findByTestId('notification-bell');

      arrives({ unreadCount: 0, type: null, entityId: null });

      expect(toastMock).not.toHaveBeenCalled();
    });
  });

  it('NotificationBell_Keyboard_OpensWithEnterAndClosesWithEscape', async () => {
    renderBell();
    const bell = await screen.findByTestId('notification-bell');
    bell.focus();
    fireEvent.click(bell);
    expect(await screen.findByTestId('notification-panel')).toBeInTheDocument();
    fireEvent.keyDown(screen.getByTestId('notification-panel'), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByTestId('notification-panel')).not.toBeInTheDocument());
  });

  it('NotificationBell_CheckinQueueAlerts_EndWithTheLinkToCheckInAndIdentity', async () => {
    vi.mocked(notificationsApi.list).mockResolvedValue({ items: [note('c1', 'checkin.incomplete_48h', 'b-1')], totalCount: 1, page: 1, pageSize: 20 });
    renderBell('short-rent', true);
    fireEvent.click(await screen.findByTestId('notification-bell'));
    fireEvent.click(await screen.findByRole('button', { name: 'Vedi check-in e identità' }));
    expect(screen.getByTestId('where')).toHaveTextContent('/app/short-rent/check-ins');
  });

  it('NotificationBell_CheckinQueueOff_HasNoLinkToTheQueue', async () => {
    vi.mocked(notificationsApi.list).mockResolvedValue({ items: [note('c1', 'checkin.incomplete_48h', 'b-1')], totalCount: 1, page: 1, pageSize: 20 });
    renderBell();
    fireEvent.click(await screen.findByTestId('notification-bell'));
    await screen.findAllByTestId('notification-row');
    expect(screen.queryByTestId('notifications-check-ins')).not.toBeInTheDocument();
  });

  describe('with Agenti AI', () => {
    const contexts = [contextOf('short-rent', 'property_owner', [...SHORT_RENT_ROLE_PERMISSIONS.property_owner])];
    const flags = { agentEngine: true, agentBuilder: true, automationSuggestions: true, agentFlowUpdates: true };

    beforeEach(() => {
      vi.mocked(agentsApi.notices.list).mockResolvedValue([UPDATED]);
      vi.mocked(agentsApi.suggestions.list).mockResolvedValue(SUGGESTIONS);
    });

    it('lists what changed and what can be handed over, each with its panel', async () => {
      renderBell('short-rent', false, flags, contexts);
      fireEvent.click(await screen.findByTestId('notification-bell'));
      const news = await screen.findByTestId('agent-news');
      await waitFor(() => expect(within(news).getAllByRole('listitem')).toHaveLength(3));
      expect(news).toHaveTextContent('«Pulizie tra i soggiorni» è stato aggiornato');
      fireEvent.click(within(news).getByRole('button', { name: /Scrivi spesso a chi arriva tardi/ }));
      expect(useAgentsStore.getState().panel).toEqual({ kind: 'suggestion', suggestion: SUGGESTIONS[0] });
    });

    it('asks nothing about the agents with the engine off', async () => {
      renderBell('short-rent', false, {}, contexts);
      fireEvent.click(await screen.findByTestId('notification-bell'));
      await waitFor(() => expect(notificationsApi.list).toHaveBeenCalled());
      expect(agentsApi.notices.list).not.toHaveBeenCalled();
      expect(screen.queryByTestId('agent-news')).not.toBeInTheDocument();
    });
  });
});
