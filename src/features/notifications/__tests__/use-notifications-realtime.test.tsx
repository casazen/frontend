import { describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { createElement } from 'react';
import { getInvoiceData } from '@/api/invoice-data.api';
import { COMPLIANCE_KEY } from '@/features/compliance/use-compliance';
import { ORG_DOMAIN_QUERY_KEY } from '@/features/settings/domain/use-org-domain';
import { INTERNAL_ACTIVITIES_KEY } from '@/lib/query-client';
import { COMPLIANCE_ARCHIVE_KEY } from '@/queries/compliance-archive';
import { COMPLIANCE_HEALTH_KEY } from '@/queries/compliance-health';
import { ACCOUNTANT_PACKAGE_KEY } from '@/queries/use-accountant-package';
import { AGENT_HEALTH_KEY } from '@/queries/use-agent-health';
import { ADMIN_ASSIST_KEY } from '@/queries/use-admin-onboarding-assist';
import { ALLOGGIATI_KEY } from '@/queries/use-alloggiati';
import { ASSIST_REQUESTS_KEY } from '@/queries/use-onboarding-assist';
import { PANEL_STEPS_KEY } from '@/queries/use-onboarding-panel-step';
import { BOOKING_THREAD_QUERY, HOST_THREADS_QUERY, UNREAD_MESSAGES_QUERY } from '@/queries/use-booking-messages';
import { BOOKINGS_KEY } from '@/queries/use-bookings';
import { CHECKIN_SESSION_KEY } from '@/queries/use-checkin';
import { CHECKIN_LINK_DELIVERY_KEY } from '@/queries/use-checkin-link-delivery';
import { DASHBOARD_KEY } from '@/queries/use-dashboard';
import { FISCAL_DOCUMENTS_KEY } from '@/queries/use-fiscal-documents';
import { INVOICE_DATA_KEY, useInvoiceData } from '@/queries/use-invoice-data';
import { NOTIFICATIONS_QUERY, UNREAD_COUNT_KEY } from '@/queries/use-notifications';
import { PAYMENTS_KEY } from '@/queries/use-payments';
import { PROPERTIES_KEY } from '@/queries/use-properties';
import { SCHEDULED_MESSAGES_KEY } from '@/queries/use-scheduled-messages';
import { GUEST_REGISTER_KEY } from '@/queries/guestRegister';
import { SWISS_NOTIFICATION_KEY, TICINO_POLICE_KEY } from '@/queries/swissCompliance';
import { TOURIST_TAX_SUMMARY_KEY } from '@/queries/use-tourist-tax-summary';
import { VERIFICATION_KEY } from '@/queries/verification';
import { BOOKING_EXTRAS_KEY, GUEST_EXTRA_REQUESTS_KEY } from '@/queries/use-guest-extra-requests';
import type { PendingAlert } from '@/types/alert';
import type { AgentRealtimeEvent } from '../agent-events';
import type { NotificationsChange, RealtimeClient, RealtimeState } from '../realtime-client';
import { applyNotificationsChange, useNotificationsRealtime } from '../use-notifications-realtime';

// The section «Dati di fatturazione» of an open booking reads its data through this module: nothing goes to the network.
vi.mock('@/api/invoice-data.api', () => ({ getInvoiceData: vi.fn(), saveInvoiceData: vi.fn() }));

function fakeClient(initial: RealtimeState = 'disconnected') {
  let state = initial;
  const stateListeners = new Set<(s: RealtimeState) => void>();
  const changeListeners = new Set<(c: NotificationsChange) => void>();
  const alertListeners = new Set<(a: PendingAlert) => void>();
  const agentListeners = new Set<(e: AgentRealtimeEvent) => void>();
  const client: RealtimeClient & {
    emit: (c: NotificationsChange) => void;
    emitAgent: (e: AgentRealtimeEvent) => void;
    emitAlert: (a: PendingAlert) => void;
    setState: (s: RealtimeState) => void;
  } = {
    connect: vi.fn(() => {
      state = 'connecting';
    }),
    disconnect: vi.fn(() => {
      state = 'disconnected';
    }),
    getState: () => state,
    onState: (l) => {
      stateListeners.add(l);
      return () => stateListeners.delete(l);
    },
    onChange: (l) => {
      changeListeners.add(l);
      return () => changeListeners.delete(l);
    },
    onAlert: (l) => {
      alertListeners.add(l);
      return () => alertListeners.delete(l);
    },
    onAgentEvent: (l) => {
      agentListeners.add(l);
      return () => agentListeners.delete(l);
    },
    emitAgent: (e) => agentListeners.forEach((l) => l(e)),
    emit: (c) => changeListeners.forEach((l) => l(c)),
    emitAlert: (a) => alertListeners.forEach((l) => l(a)),
    setState: (s) => {
      state = s;
      stateListeners.forEach((l) => l(s));
    },
  };
  return client;
}

function setup() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: React.ReactNode }) => createElement(QueryClientProvider, { client: queryClient }, children);
  return { queryClient, wrapper };
}

const getAccessToken = async () => 'token';

describe('useNotificationsRealtime', () => {
  it('useNotificationsRealtime_Enabled_ConnectsAndDisconnectsOnUnmount', () => {
    const { wrapper } = setup();
    const client = fakeClient();
    const { unmount } = renderHook(() => useNotificationsRealtime({ enabled: true, userId: 'u1', getAccessToken, client }), { wrapper });

    expect(client.connect).toHaveBeenCalledTimes(1);
    unmount();
    expect(client.disconnect).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['signed out', { enabled: true, userId: null }],
    ['a guest or public page', { enabled: false, userId: 'u1' }],
  ])('useNotificationsRealtime_%s_NeverConnects', (_name, options) => {
    const { wrapper } = setup();
    const client = fakeClient();
    renderHook(() => useNotificationsRealtime({ ...options, getAccessToken, client }), { wrapper });
    expect(client.connect).not.toHaveBeenCalled();
  });

  it('useNotificationsRealtime_UserChanges_ClosesTheChannelAndOpensANewOne', () => {
    const { wrapper } = setup();
    const client = fakeClient();
    const { rerender } = renderHook(({ userId }) => useNotificationsRealtime({ enabled: true, userId, getAccessToken, client }), {
      wrapper,
      initialProps: { userId: 'u1' as string | null },
    });
    rerender({ userId: null });
    expect(client.disconnect).toHaveBeenCalledTimes(1);
    rerender({ userId: 'u2' });
    expect(client.connect).toHaveBeenCalledTimes(2);
  });

  it('asks again only for what an agent changed', () => {
    const { queryClient, wrapper } = setup();
    const client = fakeClient();
    const keys = { run: ['agents', 'runs', 'detail', 'run-1'], overview: ['agents', 'overview'], notices: ['agents', 'notices'], suggestions: ['agents', 'suggestions'] };
    const reset = () => Object.values(keys).forEach((key) => queryClient.setQueryData(key, {}));
    const stale = () => Object.entries(keys).filter(([, key]) => queryClient.getQueryState(key)?.isInvalidated).map(([name]) => name);
    const { unmount } = renderHook(() => useNotificationsRealtime({ enabled: true, userId: 'u1', getAccessToken, client }), { wrapper });

    reset();
    client.emitAgent({ kind: 'question', runId: 'run-1' });
    expect(stale()).toEqual(['run', 'overview']);
    reset();
    client.emitAgent({ kind: 'notice', id: 'notice-1' });
    expect(stale()).toEqual(['notices']);
    reset();
    client.emitAgent({ kind: 'suggestion', id: 'suggestion-1' });
    expect(stale()).toEqual(['overview', 'suggestions']);
    reset();
    unmount();
    client.emitAgent({ kind: 'run', runId: 'run-1', flowId: null });
    expect(stale()).toEqual([]);
  });

  it('refreshes two independent sessions and recovers the missed work after reconnect, without dismissing it on read', () => {
    const keys = [[INTERNAL_ACTIVITIES_KEY, 'count'], [INTERNAL_ACTIVITIES_KEY, 'list', 'open'], [DASHBOARD_KEY, 'today'], ['alerts', 'pending']];
    const start = () => {
      const { queryClient, wrapper } = setup();
      const client = fakeClient();
      for (const key of keys) queryClient.setQueryData(key, 1);
      queryClient.setQueryData(UNREAD_COUNT_KEY, 2);
      renderHook(() => useNotificationsRealtime({ enabled: true, userId: 'u1', getAccessToken, client }), { wrapper });
      act(() => client.setState('connected'));
      return { queryClient, client };
    };
    const first = start();
    const second = start();
    act(() => {
      for (const { client } of [first, second]) client.emit({ unreadCount: 0, type: null, entityId: null });
    });
    for (const { queryClient } of [first, second]) {
      expect(queryClient.getQueryData(UNREAD_COUNT_KEY)).toBe(0);
      for (const key of keys) expect(queryClient.getQueryState(key)?.isInvalidated).toBe(false);
    }
    act(() => {
      second.client.setState('connecting');
      first.client.emit({ unreadCount: 1, type: 'guest-checkin-completed', entityId: 'booking-1' });
    });
    expect(first.queryClient.getQueryData(UNREAD_COUNT_KEY)).toBe(1);
    expect(second.queryClient.getQueryData(UNREAD_COUNT_KEY)).toBe(0);
    for (const key of keys) {
      expect(first.queryClient.getQueryState(key)?.isInvalidated).toBe(true);
      expect(second.queryClient.getQueryState(key)?.isInvalidated).toBe(false);
    }
    act(() => second.client.setState('connected'));
    for (const key of [...keys, UNREAD_COUNT_KEY]) expect(second.queryClient.getQueryState(key)?.isInvalidated).toBe(true);
  });

  it('useNotificationsRealtime_ChangeArrives_SetsTheCountAndInvalidatesWhatItFeeds', () => {
    const { queryClient, wrapper } = setup();
    queryClient.setQueryData(UNREAD_COUNT_KEY, 1);
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const client = fakeClient();
    renderHook(() => useNotificationsRealtime({ enabled: true, userId: 'u1', getAccessToken, client }), { wrapper });

    act(() => client.emit({ unreadCount: 4, type: 'guest-message', entityId: 'booking-1' }));

    expect(queryClient.getQueryData(UNREAD_COUNT_KEY)).toBe(4);
    const keys = invalidate.mock.calls.map(([filters]) => (filters as { queryKey: unknown[] }).queryKey);
    expect(keys).toContainEqual([NOTIFICATIONS_QUERY]);
    expect(keys).toContainEqual([HOST_THREADS_QUERY]);
    expect(keys).toContainEqual([UNREAD_MESSAGES_QUERY]);
    expect(keys).toContainEqual([BOOKING_THREAD_QUERY, 'booking-1']);
  });

  it('useNotificationsRealtime_GuestExtraRequestArrives_ReadsTheRequestsAgainAndNotABookingWithTheRequestId', () => {
    const { queryClient, wrapper } = setup();
    queryClient.setQueryData(UNREAD_COUNT_KEY, 0);
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const client = fakeClient();
    renderHook(() => useNotificationsRealtime({ enabled: true, userId: 'host-1', getAccessToken, client }), { wrapper });

    act(() => client.emit({ unreadCount: 1, type: 'guest-extra-requested', entityId: 'req-1' }));

    const keys = invalidate.mock.calls.map(([filters]) => (filters as { queryKey: unknown[] }).queryKey);
    expect(keys).toContainEqual([GUEST_EXTRA_REQUESTS_KEY]);
    expect(keys).toContainEqual([BOOKING_EXTRAS_KEY]);
    expect(keys).not.toContainEqual([BOOKINGS_KEY, 'req-1']);
  });

  it('reads the health of the agents again on an alarm, and not a booking with the id of the alarm', () => {
    const { queryClient } = setup();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');

    applyNotificationsChange(queryClient, { unreadCount: 1, type: 'staff-agents-alert', entityId: 'alarm-1' });

    const keys = invalidate.mock.calls.map(([filters]) => (filters as { queryKey: unknown[] }).queryKey);
    expect(keys).toContainEqual([AGENT_HEALTH_KEY]);
    expect(keys).not.toContainEqual([BOOKING_THREAD_QUERY, 'alarm-1']);
  });

  it('useNotificationsRealtime_ReconnectAfterAGap_ReadsEverythingAgain', () => {
    const { queryClient, wrapper } = setup();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const client = fakeClient();
    renderHook(() => useNotificationsRealtime({ enabled: true, userId: 'u1', getAccessToken, client }), { wrapper });

    act(() => client.setState('connected'));
    expect(invalidate).not.toHaveBeenCalled();

    act(() => client.setState('connecting'));
    act(() => client.setState('connected'));
    const keys = invalidate.mock.calls.map(([filters]) => (filters as { queryKey: unknown[] }).queryKey);
    expect(keys).toContainEqual([NOTIFICATIONS_QUERY]);
    expect(keys).toContainEqual([BOOKING_THREAD_QUERY]);
  });

  it('useNotificationsRealtime_ReconnectAfterAGap_AlsoReadsAgainWhatACheckInChanges', () => {
    const { queryClient, wrapper } = setup();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const client = fakeClient();
    renderHook(() => useNotificationsRealtime({ enabled: true, userId: 'u1', getAccessToken, client }), { wrapper });

    act(() => client.setState('connected'));
    act(() => client.setState('connecting'));
    act(() => client.setState('connected'));

    const keys = invalidate.mock.calls.map(([filters]) => (filters as { queryKey: unknown[] }).queryKey);
    expect(keys).toContainEqual([BOOKINGS_KEY]);
    expect(keys).toContainEqual([CHECKIN_SESSION_KEY]);
    expect(keys).toContainEqual([INVOICE_DATA_KEY]);
    expect(keys).toContainEqual([COMPLIANCE_ARCHIVE_KEY, 'report']);
  });

  it('useNotificationsRealtime_ReconnectAfterAGap_AlsoReadsAgainWhereTheCheckInLinkStandsAndTheTodoList', () => {
    const { queryClient, wrapper } = setup();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const client = fakeClient();
    renderHook(() => useNotificationsRealtime({ enabled: true, userId: 'u1', getAccessToken, client }), { wrapper });

    act(() => client.setState('connected'));
    act(() => client.setState('connecting'));
    act(() => client.setState('connected'));

    const keys = invalidate.mock.calls.map(([filters]) => (filters as { queryKey: unknown[] }).queryKey);
    expect(keys).toContainEqual([CHECKIN_LINK_DELIVERY_KEY]);
    expect(keys).toContainEqual([INTERNAL_ACTIVITIES_KEY]);
  });

  it('useNotificationsRealtime_ReconnectAfterAGap_AlsoReadsAgainTheVerificationsOfTheOperator', () => {
    const { queryClient, wrapper } = setup();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const client = fakeClient();
    renderHook(() => useNotificationsRealtime({ enabled: true, userId: 'u1', getAccessToken, client }), { wrapper });

    act(() => client.setState('connected'));
    act(() => client.setState('connecting'));
    act(() => client.setState('connected'));

    const keys = invalidate.mock.calls.map(([filters]) => (filters as { queryKey: unknown[] }).queryKey);
    expect(keys).toContainEqual([VERIFICATION_KEY]);
  });

  it('useNotificationsRealtime_ReconnectAfterAGap_AlsoReadsAgainTheStaffQueueOfTheRequestsOfHelp', () => {
    const { queryClient, wrapper } = setup();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const client = fakeClient();
    renderHook(() => useNotificationsRealtime({ enabled: true, userId: 'u1', getAccessToken, client }), { wrapper });

    act(() => client.setState('connected'));
    act(() => client.setState('connecting'));
    act(() => client.setState('connected'));

    const keys = invalidate.mock.calls.map(([filters]) => (filters as { queryKey: unknown[] }).queryKey);
    expect(keys).toContainEqual([...ADMIN_ASSIST_KEY]);
  });

  it('useNotificationsRealtime_ReconnectAfterAGap_AlsoReadsAgainTheRequestsOfHelpOfTheHostAndTheirSteps', () => {
    const { queryClient, wrapper } = setup();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const client = fakeClient();
    renderHook(() => useNotificationsRealtime({ enabled: true, userId: 'u1', getAccessToken, client }), { wrapper });

    act(() => client.setState('connected'));
    act(() => client.setState('connecting'));
    act(() => client.setState('connected'));

    const keys = invalidate.mock.calls.map(([filters]) => (filters as { queryKey: unknown[] }).queryKey);
    expect(keys).toContainEqual([...ASSIST_REQUESTS_KEY]);
    expect(keys).toContainEqual([...PANEL_STEPS_KEY]);
  });

  it('useNotificationsRealtime_ReconnectAfterAGap_AlsoReadsAgainTheFiscalDocuments', () => {
    const { queryClient, wrapper } = setup();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const client = fakeClient();
    renderHook(() => useNotificationsRealtime({ enabled: true, userId: 'u1', getAccessToken, client }), { wrapper });

    act(() => client.setState('connected'));
    act(() => client.setState('connecting'));
    act(() => client.setState('connected'));

    const keys = invalidate.mock.calls.map(([filters]) => (filters as { queryKey: unknown[] }).queryKey);
    expect(keys).toContainEqual([...FISCAL_DOCUMENTS_KEY]);
    expect(keys).toContainEqual([TOURIST_TAX_SUMMARY_KEY]);
  });

  it('useNotificationsRealtime_ReconnectAfterAGap_AlsoReadsAgainTheScheduledMessagesAndTheTodoList', () => {
    const { queryClient, wrapper } = setup();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const client = fakeClient();
    renderHook(() => useNotificationsRealtime({ enabled: true, userId: 'u1', getAccessToken, client }), { wrapper });

    act(() => client.setState('connected'));
    act(() => client.setState('connecting'));
    act(() => client.setState('connected'));

    const keys = invalidate.mock.calls.map(([filters]) => (filters as { queryKey: unknown[] }).queryKey);
    expect(keys).toContainEqual([SCHEDULED_MESSAGES_KEY]);
    expect(keys).toContainEqual([INTERNAL_ACTIVITIES_KEY]);
  });

  it('useNotificationsRealtime_ScheduledMessageIssueArrives_TellsTheBellAndReadsTheTimelineOfThatBookingAndTheTodoListOnly', () => {
    const { queryClient, wrapper } = setup();
    queryClient.setQueryData(UNREAD_COUNT_KEY, 0);
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const client = fakeClient();
    const onNewNotification = vi.fn();
    renderHook(() => useNotificationsRealtime({ enabled: true, userId: 'host-1', getAccessToken, client, onNewNotification }), { wrapper });

    const change = { unreadCount: 1, type: 'scheduled-message-issue', entityId: 'b-1' };
    act(() => client.emit(change));

    expect(onNewNotification).toHaveBeenCalledWith(change);
    const keys = invalidate.mock.calls.map(([filters]) => (filters as { queryKey: unknown[] }).queryKey);
    expect(keys).toContainEqual([SCHEDULED_MESSAGES_KEY, 'b-1']);
    expect(keys).toContainEqual([INTERNAL_ACTIVITIES_KEY]);
    expect(keys).not.toContainEqual([SCHEDULED_MESSAGES_KEY]);
    for (const root of [BOOKINGS_KEY, CHECKIN_SESSION_KEY, CHECKIN_LINK_DELIVERY_KEY, ALLOGGIATI_KEY, COMPLIANCE_KEY]) expect(keys, root).not.toContainEqual([root]);
  });

  it('applyNotificationsChange_ScheduledMessageIssue_AnOpenTimelineShowsTheNewStateWithoutAReload_AndTheTimelineOfAnotherBookingIsLeftAlone', async () => {
    const { queryClient, wrapper } = setup();
    const readThisBooking = vi.fn().mockResolvedValue([]);
    const readAnotherBooking = vi.fn().mockResolvedValue([]);
    renderHook(
      () => ({
        mine: useQuery({ queryKey: [SCHEDULED_MESSAGES_KEY, 'b-1'], queryFn: readThisBooking }),
        other: useQuery({ queryKey: [SCHEDULED_MESSAGES_KEY, 'b-2'], queryFn: readAnotherBooking }),
      }),
      { wrapper },
    );
    await waitFor(() => expect(readThisBooking).toHaveBeenCalledTimes(1));

    act(() => applyNotificationsChange(queryClient, { unreadCount: 1, type: 'scheduled-message-issue', entityId: 'b-1' }));

    await waitFor(() => expect(readThisBooking).toHaveBeenCalledTimes(2));
    expect(readAnotherBooking).toHaveBeenCalledTimes(1);
  });

  it.each(['ticino-notification-due', 'ticino-notification-overdue', 'ticino-notification-declared'])(
    'useNotificationsRealtime_%sArrives_TellsTheBellAndReadsTheCockpitTheDaysOfThatPropertyAndThePropertiesOnly',
    (type) => {
      const { queryClient, wrapper } = setup();
      queryClient.setQueryData(UNREAD_COUNT_KEY, 0);
      const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
      const client = fakeClient();
      const onNewNotification = vi.fn();
      renderHook(() => useNotificationsRealtime({ enabled: true, userId: 'host-1', getAccessToken, client, onNewNotification }), { wrapper });

      const change = { unreadCount: 1, type, entityId: 'p-1' };
      act(() => client.emit(change));

      expect(onNewNotification).toHaveBeenCalledWith(change);
      const keys = invalidate.mock.calls.map(([filters]) => (filters as { queryKey: unknown[] }).queryKey);
      expect(keys).toContainEqual([COMPLIANCE_KEY]);
      expect(keys).toContainEqual([TICINO_POLICE_KEY, 'p-1']);
      expect(keys).toContainEqual([PROPERTIES_KEY]);
      expect(keys).not.toContainEqual([BOOKING_THREAD_QUERY, 'p-1']);
      expect(keys).not.toContainEqual([TICINO_POLICE_KEY]);
      for (const root of [BOOKINGS_KEY, CHECKIN_SESSION_KEY, ALLOGGIATI_KEY, DASHBOARD_KEY, SCHEDULED_MESSAGES_KEY]) expect(keys, root).not.toContainEqual([root]);
    },
  );

  it.each(['swiss-notification-due', 'swiss-notification-overdue', 'swiss-notification-declared'])(
    'useNotificationsRealtime_%sArrives_TellsTheBellAndReadsTheCockpitTheDaysOfThatPropertyAndThePropertiesOnly',
    (type) => {
      const { queryClient, wrapper } = setup();
      queryClient.setQueryData(UNREAD_COUNT_KEY, 0);
      const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
      const client = fakeClient();
      const onNewNotification = vi.fn();
      renderHook(() => useNotificationsRealtime({ enabled: true, userId: 'host-1', getAccessToken, client, onNewNotification }), { wrapper });

      const change = { unreadCount: 1, type, entityId: 'p-1' };
      act(() => client.emit(change));

      expect(onNewNotification).toHaveBeenCalledWith(change);
      const keys = invalidate.mock.calls.map(([filters]) => (filters as { queryKey: unknown[] }).queryKey);
      expect(keys).toContainEqual([COMPLIANCE_KEY]);
      expect(keys).toContainEqual([SWISS_NOTIFICATION_KEY, 'p-1']);
      expect(keys).toContainEqual([PROPERTIES_KEY]);
      expect(keys).not.toContainEqual([BOOKING_THREAD_QUERY, 'p-1']);
      expect(keys).not.toContainEqual([SWISS_NOTIFICATION_KEY]);
      expect(keys).not.toContainEqual([TICINO_POLICE_KEY]);
      for (const root of [BOOKINGS_KEY, CHECKIN_SESSION_KEY, ALLOGGIATI_KEY, DASHBOARD_KEY, SCHEDULED_MESSAGES_KEY]) expect(keys, root).not.toContainEqual([root]);
    },
  );

  it('useNotificationsRealtime_ReconnectAfterAGap_AlsoReadsAgainTheAssistedNotification', () => {
    const { queryClient, wrapper } = setup();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const client = fakeClient();
    renderHook(() => useNotificationsRealtime({ enabled: true, userId: 'u1', getAccessToken, client }), { wrapper });

    act(() => client.setState('connected'));
    act(() => client.setState('connecting'));
    act(() => client.setState('connected'));

    const keys = invalidate.mock.calls.map(([filters]) => (filters as { queryKey: unknown[] }).queryKey);
    expect(keys).toContainEqual([COMPLIANCE_KEY]);
    expect(keys).toContainEqual([SWISS_NOTIFICATION_KEY]);
    expect(keys).toContainEqual([PROPERTIES_KEY]);
  });

  it('useNotificationsRealtime_ReconnectAfterAGap_AlsoReadsAgainTheTicinoNotification', () => {
    const { queryClient, wrapper } = setup();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const client = fakeClient();
    renderHook(() => useNotificationsRealtime({ enabled: true, userId: 'u1', getAccessToken, client }), { wrapper });

    act(() => client.setState('connected'));
    act(() => client.setState('connecting'));
    act(() => client.setState('connected'));

    const keys = invalidate.mock.calls.map(([filters]) => (filters as { queryKey: unknown[] }).queryKey);
    expect(keys).toContainEqual([COMPLIANCE_KEY]);
    expect(keys).toContainEqual([TICINO_POLICE_KEY]);
    expect(keys).toContainEqual([PROPERTIES_KEY]);
  });

  it.each(['domain-verified', 'owner-login-ready', 'owner-login-failed'])('useNotificationsRealtime_%sArrives_TellsTheBellAndReadsTheDomainSettingsOnly', (type) => {
    const { queryClient, wrapper } = setup();
    queryClient.setQueryData(UNREAD_COUNT_KEY, 0);
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const client = fakeClient();
    const onNewNotification = vi.fn();
    renderHook(() => useNotificationsRealtime({ enabled: true, userId: 'admin-1', getAccessToken, client, onNewNotification }), { wrapper });

    const change = { unreadCount: 1, type, entityId: 'org-1' };
    act(() => client.emit(change));

    expect(onNewNotification).toHaveBeenCalledWith(change);
    const keys = invalidate.mock.calls.map(([filters]) => (filters as { queryKey: unknown[] }).queryKey);
    expect(keys).toContainEqual([ORG_DOMAIN_QUERY_KEY]);
    expect(keys).not.toContainEqual([BOOKING_THREAD_QUERY, 'org-1']);
    expect(keys).not.toContainEqual([BOOKING_THREAD_QUERY]);
    for (const root of [BOOKINGS_KEY, CHECKIN_SESSION_KEY, ALLOGGIATI_KEY, DASHBOARD_KEY, COMPLIANCE_KEY, PROPERTIES_KEY]) expect(keys, root).not.toContainEqual([root]);
  });

  it('useNotificationsRealtime_ReconnectAfterAGap_AlsoReadsAgainTheDomainSettings', () => {
    const { queryClient, wrapper } = setup();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const client = fakeClient();
    renderHook(() => useNotificationsRealtime({ enabled: true, userId: 'u1', getAccessToken, client }), { wrapper });

    act(() => client.setState('connected'));
    act(() => client.setState('connecting'));
    act(() => client.setState('connected'));

    const keys = invalidate.mock.calls.map(([filters]) => (filters as { queryKey: unknown[] }).queryKey);
    expect(keys).toContainEqual([ORG_DOMAIN_QUERY_KEY]);
  });

  it('useNotificationsRealtime_AssistRequestedArrives_ReadsTheStaffQueueAgainAndTellsTheBell', () => {
    const { queryClient, wrapper } = setup();
    queryClient.setQueryData(UNREAD_COUNT_KEY, 0);
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const client = fakeClient();
    const onNewNotification = vi.fn();
    renderHook(() => useNotificationsRealtime({ enabled: true, userId: 'staff-1', getAccessToken, client, onNewNotification }), { wrapper });

    const change = { unreadCount: 1, type: 'assist-requested', entityId: 'ar-1' };
    act(() => client.emit(change));

    expect(onNewNotification).toHaveBeenCalledWith(change);
    const keys = invalidate.mock.calls.map(([filters]) => (filters as { queryKey: unknown[] }).queryKey);
    expect(keys).toContainEqual([...ADMIN_ASSIST_KEY]);
  });

  it.each(['assist-verified', 'assist-declared'])('useNotificationsRealtime_%sArrives_ReadsTheRequestsOfTheHostAndTheirStepsAndTellsTheBell', (type) => {
    const { queryClient, wrapper } = setup();
    queryClient.setQueryData(UNREAD_COUNT_KEY, 0);
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const client = fakeClient();
    const onNewNotification = vi.fn();
    renderHook(() => useNotificationsRealtime({ enabled: true, userId: 'host-1', getAccessToken, client, onNewNotification }), { wrapper });

    const change = { unreadCount: 1, type, entityId: 'ar-1' };
    act(() => client.emit(change));

    expect(onNewNotification).toHaveBeenCalledWith(change);
    const keys = invalidate.mock.calls.map(([filters]) => (filters as { queryKey: unknown[] }).queryKey);
    expect(keys).toContainEqual([...ASSIST_REQUESTS_KEY]);
    expect(keys).toContainEqual([...PANEL_STEPS_KEY]);
  });

  it('useNotificationsRealtime_State_FollowsTheChannel', () => {
    const { wrapper } = setup();
    const client = fakeClient();
    const { result } = renderHook(() => useNotificationsRealtime({ enabled: true, userId: 'u1', getAccessToken, client }), { wrapper });
    expect(result.current).toBe('connecting');
    act(() => client.setState('connected'));
    expect(result.current).toBe('connected');
  });

  describe('onNewNotification', () => {
    function mount(unreadBefore: number | undefined) {
      const { queryClient, wrapper } = setup();
      if (unreadBefore !== undefined) queryClient.setQueryData(UNREAD_COUNT_KEY, unreadBefore);
      const client = fakeClient();
      const onNewNotification = vi.fn();
      const view = renderHook(
        ({ callback }) => useNotificationsRealtime({ enabled: true, userId: 'u1', getAccessToken, client, onNewNotification: callback }),
        { wrapper, initialProps: { callback: onNewNotification } },
      );
      return { client, onNewNotification, ...view };
    }

    it('useNotificationsRealtime_ANewNotificationArrives_CallsTheCallbackOnceWithTheChange', () => {
      const { client, onNewNotification } = mount(1);
      const change = { unreadCount: 2, type: 'guest-checkin-completed', entityId: 'booking-1' };

      act(() => client.emit(change));

      expect(onNewNotification).toHaveBeenCalledTimes(1);
      expect(onNewNotification).toHaveBeenCalledWith(change);
    });

    it('useNotificationsRealtime_TheHostReadsAThread_DoesNotCallTheCallbackEvenThoughTheTypeIsThere', () => {
      // The server sends the type and the booking when a guest thread is read, so that an open tab refreshes it: the count falls.
      const { client, onNewNotification } = mount(3);

      act(() => client.emit({ unreadCount: 2, type: 'guest-message', entityId: 'booking-1' }));

      expect(onNewNotification).not.toHaveBeenCalled();
    });

    it.each([
      ['only the count changed (read, read all)', 3, { unreadCount: 4, type: null, entityId: null }],
      ['the count to compare with is not there yet', undefined, { unreadCount: 1, type: 'new-booking', entityId: 'b-1' }],
      ['the count did not grow', 2, { unreadCount: 2, type: 'new-booking', entityId: 'b-1' }],
    ])('useNotificationsRealtime_%s_DoesNotCallTheCallback', (_name, before, change) => {
      const { client, onNewNotification } = mount(before);

      act(() => client.emit(change));

      expect(onNewNotification).not.toHaveBeenCalled();
    });

    it('useNotificationsRealtime_ANewFunctionEveryRender_KeepsTheChannelAndCallsTheLatest', () => {
      const { client, onNewNotification, rerender } = mount(0);
      const latest = vi.fn();

      rerender({ callback: latest });
      act(() => client.emit({ unreadCount: 1, type: 'new-booking', entityId: 'b-1' }));

      expect(client.connect).toHaveBeenCalledTimes(1);
      expect(client.disconnect).not.toHaveBeenCalled();
      expect(onNewNotification).not.toHaveBeenCalled();
      expect(latest).toHaveBeenCalledTimes(1);
    });
  });

  describe('onAlert', () => {
    const alert: PendingAlert = { alertId: 'a-1', alertType: 'BookingNeedsReview', entityType: 'Booking', entityId: 'b-1', urgency: 'High' };

    it('useNotificationsRealtime_AnAlertArrives_CallsTheCallbackWithItOnTheSameChannel', () => {
      const { wrapper } = setup();
      const client = fakeClient();
      const onAlert = vi.fn();
      renderHook(() => useNotificationsRealtime({ enabled: true, userId: 'u1', getAccessToken, client, onAlert }), { wrapper });

      act(() => client.emitAlert(alert));

      expect(client.connect).toHaveBeenCalledTimes(1);
      expect(onAlert).toHaveBeenCalledTimes(1);
      expect(onAlert).toHaveBeenCalledWith(alert);
    });

    it('useNotificationsRealtime_ANewFunctionEveryRender_KeepsTheChannelAndCallsTheLatestAlertCallback', () => {
      const { wrapper } = setup();
      const client = fakeClient();
      const first = vi.fn();
      const latest = vi.fn();
      const { rerender } = renderHook(
        ({ callback }) => useNotificationsRealtime({ enabled: true, userId: 'u1', getAccessToken, client, onAlert: callback }),
        { wrapper, initialProps: { callback: first } },
      );

      rerender({ callback: latest });
      act(() => client.emitAlert(alert));

      expect(client.connect).toHaveBeenCalledTimes(1);
      expect(client.disconnect).not.toHaveBeenCalled();
      expect(first).not.toHaveBeenCalled();
      expect(latest).toHaveBeenCalledTimes(1);
    });

    it('useNotificationsRealtime_Unmounted_StopsListeningToAlerts', () => {
      const { wrapper } = setup();
      const client = fakeClient();
      const onAlert = vi.fn();
      const { unmount } = renderHook(() => useNotificationsRealtime({ enabled: true, userId: 'u1', getAccessToken, client, onAlert }), { wrapper });

      unmount();
      act(() => client.emitAlert(alert));

      expect(onAlert).not.toHaveBeenCalled();
    });

    it('useNotificationsRealtime_AlertsOnly_LeavesTheNotificationsToTheBell', () => {
      const { queryClient, wrapper } = setup();
      queryClient.setQueryData(UNREAD_COUNT_KEY, 1);
      const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
      const client = fakeClient();
      const onAlert = vi.fn();
      renderHook(() => useNotificationsRealtime({ enabled: true, userId: 'u1', getAccessToken, client, onAlert, alertsOnly: true }), { wrapper });

      act(() => client.emit({ unreadCount: 5, type: 'guest-message', entityId: 'booking-1' }));
      act(() => client.setState('connected'));
      act(() => client.setState('connecting'));
      act(() => client.setState('connected'));
      act(() => client.emitAlert(alert));

      expect(queryClient.getQueryData(UNREAD_COUNT_KEY)).toBe(1);
      expect(invalidate).not.toHaveBeenCalled();
      expect(onAlert).toHaveBeenCalledWith(alert);
    });
  });
});

describe('applyNotificationsChange', () => {
  it('applyNotificationsChange_ServiceRequest_DoesNotTreatTheEntityAsABooking', () => {
    const { queryClient } = setup();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    applyNotificationsChange(queryClient, { unreadCount: 2, type: 'service-request-taken', entityId: 'sr-1' });
    const keys = invalidate.mock.calls.map(([filters]) => (filters as { queryKey: unknown[] }).queryKey);
    expect(keys).not.toContainEqual([BOOKING_THREAD_QUERY, 'sr-1']);
    expect(keys).not.toContainEqual([BOOKING_THREAD_QUERY]);
  });

  it('applyNotificationsChange_NoEntity_RefreshesEveryOpenThread', () => {
    const { queryClient } = setup();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    applyNotificationsChange(queryClient, { unreadCount: 0, type: null, entityId: null });
    const keys = invalidate.mock.calls.map(([filters]) => (filters as { queryKey: unknown[] }).queryKey);
    expect(keys).toContainEqual([BOOKING_THREAD_QUERY]);
  });

  it('applyNotificationsChange_GuestCheckInCompleted_ReadsAgainWhatTheCheckInChanges', () => {
    const { queryClient } = setup();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    applyNotificationsChange(queryClient, { unreadCount: 1, type: 'guest-checkin-completed', entityId: 'b-1' });
    const keys = invalidate.mock.calls.map(([filters]) => (filters as { queryKey: unknown[] }).queryKey);
    for (const root of [BOOKINGS_KEY, CHECKIN_SESSION_KEY, CHECKIN_LINK_DELIVERY_KEY, ALLOGGIATI_KEY, COMPLIANCE_KEY, DASHBOARD_KEY, 'guests', INVOICE_DATA_KEY])
      expect(keys, root).toContainEqual([root]);
    expect(keys).toContainEqual([BOOKING_THREAD_QUERY, 'b-1']);
  });

  it('applyNotificationsChange_GuestCheckInCompleted_ReadsAgainTheCoverageReportOfTheArchiveAndNotItsFiles', () => {
    const { queryClient } = setup();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    applyNotificationsChange(queryClient, { unreadCount: 1, type: 'guest-checkin-completed', entityId: 'b-1' });
    const keys = invalidate.mock.calls.map(([filters]) => (filters as { queryKey: unknown[] }).queryKey);
    expect(keys).toContainEqual([COMPLIANCE_ARCHIVE_KEY, 'report']);
    expect(keys).not.toContainEqual([COMPLIANCE_ARCHIVE_KEY]);
    expect(keys).not.toContainEqual([COMPLIANCE_ARCHIVE_KEY, 'list']);
  });

  it.each([
    'guest-data-missing',
    'alloggiati-deadline',
    'alloggiati-overdue',
    'alloggiati-failed',
    'checkout-reminder',
    'receipt-missing',
    'short-stay-at-risk',
    'over-thirty-nights',
    'istat-deadline',
    'tourist-tax-deadline',
    'connection-inactive',
  ])('applyNotificationsChange_ComplianceAlert_%s_ReadsTheCockpitAgain', (type) => {
    const { queryClient } = setup();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    applyNotificationsChange(queryClient, { unreadCount: 1, type, entityId: 'b-1' });
    const keys = invalidate.mock.calls.map(([filters]) => (filters as { queryKey: unknown[] }).queryKey);
    expect(keys).toContainEqual([COMPLIANCE_KEY]);
    expect(keys).not.toContainEqual([BOOKINGS_KEY]);
    expect(keys).not.toContainEqual([INVOICE_DATA_KEY]);
  });

  it.each(['receipt-missing', 'istat-deadline', 'connection-inactive'])('applyNotificationsChange_ComplianceAlert_%s_ReadsTheCoverageReportOfTheArchiveAgain', (type) => {
    const { queryClient } = setup();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    applyNotificationsChange(queryClient, { unreadCount: 1, type, entityId: 'p-1' });
    const keys = invalidate.mock.calls.map(([filters]) => (filters as { queryKey: unknown[] }).queryKey);
    expect(keys).toContainEqual([COMPLIANCE_ARCHIVE_KEY, 'report']);
    expect(keys).not.toContainEqual([COMPLIANCE_ARCHIVE_KEY]);
    expect(keys).not.toContainEqual([COMPLIANCE_ARCHIVE_KEY, 'list']);
  });

  it.each([
    ['connection-inactive', true],
    ['receipt-missing', false],
  ])('applyNotificationsChange_ComplianceAlert_%s_ReadsTheConnectionHealthAgain_%s', (type, reads) => {
    const { queryClient } = setup();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    applyNotificationsChange(queryClient, { unreadCount: 1, type, entityId: 'p-1' });
    const keys = invalidate.mock.calls.map(([filters]) => (filters as { queryKey: unknown[] }).queryKey);
    expect(keys.some((key) => key[0] === COMPLIANCE_HEALTH_KEY)).toBe(reads);
  });

  it('applyNotificationsChange_ComplianceAlert_AnOpenCockpitReadsTheSummaryAgainWithoutAReload', async () => {
    const { queryClient, wrapper } = setup();
    const readSummary = vi.fn().mockResolvedValue({ light: 'Yellow' });
    renderHook(() => useQuery({ queryKey: [COMPLIANCE_KEY, 'summary'], queryFn: readSummary }), { wrapper });
    await waitFor(() => expect(readSummary).toHaveBeenCalledTimes(1));

    act(() => applyNotificationsChange(queryClient, { unreadCount: 1, type: 'receipt-missing', entityId: 'b-1' }));

    await waitFor(() => expect(readSummary).toHaveBeenCalledTimes(2));
  });

  it.each(['ticino-notification-due', 'ticino-notification-overdue', 'ticino-notification-declared'])(
    'applyNotificationsChange_%s_AnOpenCockpitAndAnOpenDayReadTheNewStateWithoutAReload_AndTheDayOfAnotherPropertyIsLeftAlone',
    async (type) => {
      const { queryClient, wrapper } = setup();
      const readSummary = vi.fn().mockResolvedValue({ ticinoNotifications: { count: 1, items: [] } });
      const readThisProperty = vi.fn().mockResolvedValue({ alreadyDeclared: false });
      const readAnotherProperty = vi.fn().mockResolvedValue({ alreadyDeclared: false });
      renderHook(
        () => ({
          summary: useQuery({ queryKey: [COMPLIANCE_KEY, 'summary'], queryFn: readSummary }),
          mine: useQuery({ queryKey: [TICINO_POLICE_KEY, 'p-1', '2026-11-19'], queryFn: readThisProperty }),
          other: useQuery({ queryKey: [TICINO_POLICE_KEY, 'p-2', '2026-11-19'], queryFn: readAnotherProperty }),
        }),
        { wrapper },
      );
      await waitFor(() => expect(readThisProperty).toHaveBeenCalledTimes(1));

      act(() => applyNotificationsChange(queryClient, { unreadCount: 1, type, entityId: 'p-1' }));

      await waitFor(() => expect(readSummary).toHaveBeenCalledTimes(2));
      await waitFor(() => expect(readThisProperty).toHaveBeenCalledTimes(2));
      expect(readAnotherProperty).toHaveBeenCalledTimes(1);
    },
  );

  it('applyNotificationsChange_TicinoNotification_AnEventThatNamesNoPropertyReadsTheDaysOfEveryProperty', () => {
    const { queryClient } = setup();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    applyNotificationsChange(queryClient, { unreadCount: 1, type: 'ticino-notification-declared', entityId: null });
    const keys = invalidate.mock.calls.map(([filters]) => (filters as { queryKey: unknown[] }).queryKey);
    expect(keys).toContainEqual([TICINO_POLICE_KEY]);
    expect(keys).toContainEqual([BOOKING_THREAD_QUERY]);
  });

  it('applyNotificationsChange_GuestCheckInCompleted_ReadsAgainTheDaysOfTheTicinoNotification', () => {
    const { queryClient } = setup();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    applyNotificationsChange(queryClient, { unreadCount: 1, type: 'guest-checkin-completed', entityId: 'b-1' });
    const keys = invalidate.mock.calls.map(([filters]) => (filters as { queryKey: unknown[] }).queryKey);
    expect(keys).toContainEqual([TICINO_POLICE_KEY]);
  });

  it('applyNotificationsChange_GuestCheckInCompleted_ReadsAgainTheDaysOfTheAssistedNotificationAndTheCountOfTheGuestRegister', () => {
    const { queryClient } = setup();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    applyNotificationsChange(queryClient, { unreadCount: 1, type: 'guest-checkin-completed', entityId: 'b-1' });
    const keys = invalidate.mock.calls.map(([filters]) => (filters as { queryKey: unknown[] }).queryKey);
    expect(keys).toContainEqual([SWISS_NOTIFICATION_KEY]);
    expect(keys).toContainEqual([GUEST_REGISTER_KEY]);
  });

  it.each(['swiss-notification-due', 'swiss-notification-overdue', 'swiss-notification-declared'])(
    'applyNotificationsChange_%s_AnOpenCockpitAndAnOpenDayReadTheNewStateWithoutAReload_AndTheDayOfAnotherPropertyIsLeftAlone',
    async (type) => {
      const { queryClient, wrapper } = setup();
      const readSummary = vi.fn().mockResolvedValue({ swissNotifications: { count: 1, items: [] } });
      const readThisProperty = vi.fn().mockResolvedValue({ alreadyDeclared: false });
      const readAnotherProperty = vi.fn().mockResolvedValue({ alreadyDeclared: false });
      renderHook(
        () => ({
          summary: useQuery({ queryKey: [COMPLIANCE_KEY, 'summary'], queryFn: readSummary }),
          mine: useQuery({ queryKey: [SWISS_NOTIFICATION_KEY, 'p-1', '2026-11-19'], queryFn: readThisProperty }),
          other: useQuery({ queryKey: [SWISS_NOTIFICATION_KEY, 'p-2', '2026-11-19'], queryFn: readAnotherProperty }),
        }),
        { wrapper },
      );
      await waitFor(() => expect(readThisProperty).toHaveBeenCalledTimes(1));

      act(() => applyNotificationsChange(queryClient, { unreadCount: 1, type, entityId: 'p-1' }));

      await waitFor(() => expect(readSummary).toHaveBeenCalledTimes(2));
      await waitFor(() => expect(readThisProperty).toHaveBeenCalledTimes(2));
      expect(readAnotherProperty).toHaveBeenCalledTimes(1);
    },
  );

  it('applyNotificationsChange_VerificationRequired_ReadsAgainTheQueueTheFiguresAndTheCockpit', () => {
    const { queryClient } = setup();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    applyNotificationsChange(queryClient, { unreadCount: 1, type: 'verification-required', entityId: 'b-1' });
    const keys = invalidate.mock.calls.map(([filters]) => (filters as { queryKey: unknown[] }).queryKey);
    expect(keys).toContainEqual([VERIFICATION_KEY]);
    expect(keys).toContainEqual([COMPLIANCE_KEY]);
    expect(keys).not.toContainEqual([INVOICE_DATA_KEY]);
  });

  it('applyNotificationsChange_AssistRequested_ReadsTheStaffQueueAgainAndNothingOfABooking', () => {
    const { queryClient } = setup();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    applyNotificationsChange(queryClient, { unreadCount: 1, type: 'assist-requested', entityId: 'ar-1' });
    const keys = invalidate.mock.calls.map(([filters]) => (filters as { queryKey: unknown[] }).queryKey);
    expect(keys).toContainEqual([...ADMIN_ASSIST_KEY]);
    expect(keys).not.toContainEqual([BOOKING_THREAD_QUERY, 'ar-1']);
    expect(keys).not.toContainEqual([BOOKING_THREAD_QUERY]);
    expect(keys).not.toContainEqual([BOOKINGS_KEY]);
    expect(keys).not.toContainEqual([VERIFICATION_KEY]);
  });

  it('applyNotificationsChange_AssistRequested_AnOpenStaffQueueReadsTheNewRequestWithoutAReload', async () => {
    const { queryClient, wrapper } = setup();
    const readQueue = vi.fn().mockResolvedValue({ items: [], totalCount: 0, page: 1, pageSize: 20 });
    renderHook(() => useQuery({ queryKey: [...ADMIN_ASSIST_KEY, 'list', { status: 'Requested', page: 1 }], queryFn: readQueue }), { wrapper });
    await waitFor(() => expect(readQueue).toHaveBeenCalledTimes(1));

    act(() => applyNotificationsChange(queryClient, { unreadCount: 1, type: 'assist-requested', entityId: 'ar-1' }));

    await waitFor(() => expect(readQueue).toHaveBeenCalledTimes(2));
  });

  it.each(['assist-verified', 'assist-declared'])('applyNotificationsChange_%s_ReadsTheRequestsOfTheHostTheStepsAndNothingOfABookingOrOfTheStaffQueue', (type) => {
    const { queryClient } = setup();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    applyNotificationsChange(queryClient, { unreadCount: 1, type, entityId: 'ar-1' });
    const keys = invalidate.mock.calls.map(([filters]) => (filters as { queryKey: unknown[] }).queryKey);
    expect(keys).toContainEqual([...ASSIST_REQUESTS_KEY]);
    expect(keys).toContainEqual([...PANEL_STEPS_KEY]);
    expect(keys).not.toContainEqual([...ADMIN_ASSIST_KEY]);
    expect(keys).not.toContainEqual([BOOKING_THREAD_QUERY, 'ar-1']);
    expect(keys).not.toContainEqual([BOOKING_THREAD_QUERY]);
    expect(keys).not.toContainEqual([BOOKINGS_KEY]);
  });

  it('applyNotificationsChange_AssistOutcome_AnOpenListOfTheRequestsAndTheStepThePageFollowsReadTheOutcomeWithoutAReload', async () => {
    const { queryClient, wrapper } = setup();
    const readRequests = vi.fn().mockResolvedValue([]);
    const readStep = vi.fn().mockResolvedValue({ id: 'step-1' });
    renderHook(
      () => [
        useQuery({ queryKey: [...ASSIST_REQUESTS_KEY], queryFn: readRequests }),
        useQuery({ queryKey: [...PANEL_STEPS_KEY, 'step', 'step-1'], queryFn: readStep }),
      ],
      { wrapper },
    );
    await waitFor(() => expect(readRequests).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(readStep).toHaveBeenCalledTimes(1));

    act(() => applyNotificationsChange(queryClient, { unreadCount: 1, type: 'assist-declared', entityId: 'ar-1' }));

    await waitFor(() => expect(readRequests).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(readStep).toHaveBeenCalledTimes(2));
  });

  it('applyNotificationsChange_OwnerLoginReady_InvalidatesTheOrgDomainQuery', () => {
    const { queryClient } = setup();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    applyNotificationsChange(queryClient, { unreadCount: 1, type: 'owner-login-ready', entityId: 'org-1' });
    const keys = invalidate.mock.calls.map(([filters]) => (filters as { queryKey: unknown[] }).queryKey);
    expect(keys).toContainEqual([ORG_DOMAIN_QUERY_KEY]);
    expect(keys).not.toContainEqual([BOOKING_THREAD_QUERY, 'org-1']);
    expect(keys).not.toContainEqual([BOOKING_THREAD_QUERY]);
  });

  it.each(['owner-f24-deadline', 'owner-f24-overdue', 'owner-cu-deadline', 'owner-cu-overdue', 'owner-close-reminder'])(
    'applyNotificationsChange_%s_IsAboutTheOrg_SoNoThreadOfABookingIsReadAgain',
    (type) => {
      const { queryClient } = setup();
      const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
      applyNotificationsChange(queryClient, { unreadCount: 1, type, entityId: 'org-1' });
      const keys = invalidate.mock.calls.map(([filters]) => (filters as { queryKey: unknown[] }).queryKey);
      expect(keys).not.toContainEqual([BOOKING_THREAD_QUERY, 'org-1']);
      expect(keys).not.toContainEqual([BOOKING_THREAD_QUERY]);
    },
  );

  it('applyNotificationsChange_DomainEvent_AnOpenDomainSettingsPageReadsTheNewStateWithoutAReload', async () => {
    const { queryClient, wrapper } = setup();
    const readDomain = vi.fn().mockResolvedValue({ orgId: 'org-1' });
    renderHook(() => useQuery({ queryKey: [ORG_DOMAIN_QUERY_KEY, 'org-1'], queryFn: readDomain }), { wrapper });
    await waitFor(() => expect(readDomain).toHaveBeenCalledTimes(1));

    act(() => applyNotificationsChange(queryClient, { unreadCount: 1, type: 'owner-login-failed', entityId: 'org-1' }));

    await waitFor(() => expect(readDomain).toHaveBeenCalledTimes(2));
  });

  it.each(['guest-message', 'new-booking', 'guest-checkin-completed', 'assist-requested', 'ticino-notification-due'])('applyNotificationsChange_%s_DoesNotReadTheDomainSettings', (type) => {
    const { queryClient } = setup();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    applyNotificationsChange(queryClient, { unreadCount: 1, type, entityId: 'x-1' });
    const keys = invalidate.mock.calls.map(([filters]) => (filters as { queryKey: unknown[] }).queryKey);
    expect(keys).not.toContainEqual([ORG_DOMAIN_QUERY_KEY]);
  });

  it('applyNotificationsChange_AssistReopened_ReadsTheStaffQueueAgainAndNothingOfABookingOrOfTheHost', () => {
    const { queryClient } = setup();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    applyNotificationsChange(queryClient, { unreadCount: 1, type: 'assist-reopened', entityId: 'ar-1' });
    const keys = invalidate.mock.calls.map(([filters]) => (filters as { queryKey: unknown[] }).queryKey);
    expect(keys).toContainEqual([...ADMIN_ASSIST_KEY]);
    expect(keys).not.toContainEqual([BOOKING_THREAD_QUERY, 'ar-1']);
    expect(keys).not.toContainEqual([BOOKING_THREAD_QUERY]);
    expect(keys).not.toContainEqual([BOOKINGS_KEY]);
    expect(keys).not.toContainEqual([...ASSIST_REQUESTS_KEY]);
  });

  it('applyNotificationsChange_FiscalDocumentIssued_ReadsAgainTheDocumentsAndTheLedgerAndNothingOfTheCheckIn', () => {
    const { queryClient } = setup();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    applyNotificationsChange(queryClient, { unreadCount: 1, type: 'fiscal-document-issued', entityId: 'b-1' });
    const keys = invalidate.mock.calls.map(([filters]) => (filters as { queryKey: unknown[] }).queryKey);
    expect(keys).toContainEqual([...FISCAL_DOCUMENTS_KEY]);
    expect(keys).toContainEqual([PAYMENTS_KEY]);
    expect(keys).toContainEqual([ACCOUNTANT_PACKAGE_KEY]);
    expect(keys).toContainEqual([TOURIST_TAX_SUMMARY_KEY]);
    expect(keys).not.toContainEqual([CHECKIN_SESSION_KEY]);
    expect(keys).not.toContainEqual([VERIFICATION_KEY]);
  });

  it('applyNotificationsChange_FiscalDocumentIssued_AnOpenListAndTheCardOfTheBookingReadTheNewDocumentWithoutAReload', async () => {
    const { queryClient, wrapper } = setup();
    const readList = vi.fn().mockResolvedValue({ items: [], totalCount: 0, page: 1, pageSize: 20 });
    const readCard = vi.fn().mockResolvedValue([]);
    renderHook(
      () => [
        useQuery({ queryKey: [...FISCAL_DOCUMENTS_KEY, 'list', {}, 1, 20], queryFn: readList }),
        useQuery({ queryKey: [...FISCAL_DOCUMENTS_KEY, 'booking', 'b-1'], queryFn: readCard }),
      ],
      { wrapper },
    );
    await waitFor(() => expect(readList).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(readCard).toHaveBeenCalledTimes(1));

    act(() => applyNotificationsChange(queryClient, { unreadCount: 1, type: 'fiscal-document-issued', entityId: 'b-1' }));

    await waitFor(() => expect(readList).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(readCard).toHaveBeenCalledTimes(2));
  });

  it.each(['guest-message', 'new-booking', 'guest-checkin-completed'])('applyNotificationsChange_%s_DoesNotReadTheFiscalDocumentsAgain', (type) => {
    const { queryClient } = setup();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    applyNotificationsChange(queryClient, { unreadCount: 1, type, entityId: 'x-1' });
    const keys = invalidate.mock.calls.map(([filters]) => (filters as { queryKey: unknown[] }).queryKey);
    expect(keys).not.toContainEqual([...FISCAL_DOCUMENTS_KEY]);
  });

  it.each(['guest-message', 'new-booking', 'verification-required', 'service-request-taken'])(
    'applyNotificationsChange_%s_DoesNotReadTheStaffQueueAgain',
    (type) => {
      const { queryClient } = setup();
      const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
      applyNotificationsChange(queryClient, { unreadCount: 1, type, entityId: 'x-1' });
      const keys = invalidate.mock.calls.map(([filters]) => (filters as { queryKey: unknown[] }).queryKey);
      expect(keys).not.toContainEqual([...ADMIN_ASSIST_KEY]);
    },
  );

  it.each(['guest-message', 'new-booking', 'service-request-taken'])(
    'applyNotificationsChange_%s_DoesNotReadTheVerificationsAgain',
    (type) => {
      const { queryClient } = setup();
      const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
      applyNotificationsChange(queryClient, { unreadCount: 1, type, entityId: 'x-1' });
      const keys = invalidate.mock.calls.map(([filters]) => (filters as { queryKey: unknown[] }).queryKey);
      expect(keys).not.toContainEqual([VERIFICATION_KEY]);
    },
  );

  it.each(['guest-message', 'new-booking', 'service-request-taken'])(
    'applyNotificationsChange_%s_DoesNotReadTheCheckInDataAgain',
    (type) => {
      const { queryClient } = setup();
      const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
      applyNotificationsChange(queryClient, { unreadCount: 1, type, entityId: 'x-1' });
      const keys = invalidate.mock.calls.map(([filters]) => (filters as { queryKey: unknown[] }).queryKey);
      expect(keys).not.toContainEqual([BOOKINGS_KEY]);
      expect(keys).not.toContainEqual([CHECKIN_SESSION_KEY]);
      expect(keys).not.toContainEqual([CHECKIN_LINK_DELIVERY_KEY]);
      expect(keys).not.toContainEqual([INVOICE_DATA_KEY]);
    },
  );

  it('applyNotificationsChange_CheckInLinkFailed_ReadsAgainWhereTheLinkStandsTheSessionTheBookingAndTheTodoListAndNothingElseOfTheCheckIn', () => {
    const { queryClient } = setup();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    applyNotificationsChange(queryClient, { unreadCount: 1, type: 'checkin-link-failed', entityId: 'b-1' });
    const keys = invalidate.mock.calls.map(([filters]) => (filters as { queryKey: unknown[] }).queryKey);
    for (const root of [CHECKIN_LINK_DELIVERY_KEY, CHECKIN_SESSION_KEY, BOOKINGS_KEY, INTERNAL_ACTIVITIES_KEY]) expect(keys, root).toContainEqual([root]);
    expect(keys).toContainEqual([BOOKING_THREAD_QUERY, 'b-1']);
    for (const root of [ALLOGGIATI_KEY, COMPLIANCE_KEY, INVOICE_DATA_KEY]) expect(keys, root).not.toContainEqual([root]);
  });

  it('applyNotificationsChange_CheckInLinkFailed_AnOpenGuestPanelReadsWhereTheLinkStandsAgainWithoutAReload', async () => {
    const { queryClient, wrapper } = setup();
    const readDelivery = vi.fn().mockResolvedValue({ channel: 'PortalChat', state: 'Sending', attempts: 1, ended: false });
    renderHook(() => useQuery({ queryKey: [CHECKIN_LINK_DELIVERY_KEY, 'b-1'], queryFn: readDelivery }), { wrapper });
    await waitFor(() => expect(readDelivery).toHaveBeenCalledTimes(1));

    act(() => applyNotificationsChange(queryClient, { unreadCount: 1, type: 'checkin-link-failed', entityId: 'b-1' }));

    await waitFor(() => expect(readDelivery).toHaveBeenCalledTimes(2));
  });

  it('applyNotificationsChange_GuestCheckInCompleted_AnOpenBookingPageReadsTheBookingAndItsCheckInAgainWithoutAReload', async () => {
    const { queryClient, wrapper } = setup();
    const readBooking = vi.fn().mockResolvedValue({ id: 'b-1' });
    const readLink = vi.fn().mockResolvedValue({ status: 'InCompilazione' });
    const readCompliance = vi.fn().mockResolvedValue({ unresolved: 0 });
    renderHook(
      () => ({
        booking: useQuery({ queryKey: [BOOKINGS_KEY, 'b-1'], queryFn: readBooking }),
        link: useQuery({ queryKey: [CHECKIN_SESSION_KEY, 'b-1'], queryFn: readLink }),
        compliance: useQuery({ queryKey: [COMPLIANCE_KEY, 'summary'], queryFn: readCompliance }),
      }),
      { wrapper },
    );
    await waitFor(() => expect(readLink).toHaveBeenCalledTimes(1));

    act(() => applyNotificationsChange(queryClient, { unreadCount: 1, type: 'guest-checkin-completed', entityId: 'b-1' }));

    await waitFor(() => expect(readLink).toHaveBeenCalledTimes(2));
    expect(readBooking).toHaveBeenCalledTimes(2);
    expect(readCompliance).toHaveBeenCalledTimes(2);
  });

  // FIS-01: the guest's «yes» to «Ti serve la fattura?» and the data the guest wrote are saved with the check-in, so the section «Dati di
  // fatturazione» of the open tab Pagamento (`useInvoiceData`, which keeps no data once unmounted) shows them at once, not at the next focus.
  it('applyNotificationsChange_GuestCheckInCompleted_AnOpenInvoiceDataSectionShowsWhatTheGuestWroteWithoutAReload', async () => {
    const { queryClient, wrapper } = setup();
    const read = vi.mocked(getInvoiceData);
    read.mockResolvedValueOnce({ bookingId: 'b-1', invoiceRequested: false });
    read.mockResolvedValueOnce({ bookingId: 'b-1', invoiceRequested: true, recipientKind: 'Guest', name: 'Mario Rossi', source: 'CheckIn' });
    const { result } = renderHook(() => useInvoiceData('b-1'), { wrapper });
    await waitFor(() => expect(result.current.data?.invoiceRequested).toBe(false));

    act(() => applyNotificationsChange(queryClient, { unreadCount: 1, type: 'guest-checkin-completed', entityId: 'b-1' }));

    await waitFor(() => expect(result.current.data?.invoiceRequested).toBe(true));
    expect(result.current.data).toMatchObject({ name: 'Mario Rossi', source: 'CheckIn' });
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('applyNotificationsChange_GuestMessage_DoesNotReadTheInvoiceDataOfAnOpenBookingAgain', async () => {
    const { queryClient, wrapper } = setup();
    const read = vi.mocked(getInvoiceData);
    read.mockClear();
    read.mockResolvedValue({ bookingId: 'b-1', invoiceRequested: false });
    const { result } = renderHook(() => useInvoiceData('b-1'), { wrapper });
    await waitFor(() => expect(result.current.data).toBeDefined());

    act(() => applyNotificationsChange(queryClient, { unreadCount: 1, type: 'guest-message', entityId: 'b-1' }));
    await act(async () => {});

    expect(read).toHaveBeenCalledTimes(1);
  });
});
