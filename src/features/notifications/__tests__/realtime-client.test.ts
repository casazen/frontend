import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PendingAlert } from '@/types/alert';
import type { AgentRealtimeEvent } from '../agent-events';
import {
  createRealtimeClient,
  hubUrl,
  parseAlert,
  parseChange,
  reconnectDelay,
  type HubConnectionLike,
  type NotificationsChange,
} from '../realtime-client';

class FakeHub implements HubConnectionLike {
  handlers = new Map<string, (payload: unknown) => void>();
  reconnecting: () => void = () => undefined;
  reconnected: () => void = () => undefined;
  closed: () => void = () => undefined;
  start = vi.fn<() => Promise<void>>(async () => undefined);
  stop = vi.fn<() => Promise<void>>(async () => undefined);
  on(method: string, handler: (payload: unknown) => void) {
    this.handlers.set(method, handler);
  }
  onreconnecting(handler: () => void) {
    this.reconnecting = handler;
  }
  onreconnected(handler: () => void) {
    this.reconnected = handler;
  }
  onclose(handler: () => void) {
    this.closed = handler;
  }
}

async function flush() {
  await vi.advanceTimersByTimeAsync(0);
}

describe('notifications real-time client', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('connect_StartSucceeds_BecomesConnectedAndDeliversChanges', async () => {
    const hub = new FakeHub();
    const client = createRealtimeClient(async () => hub);
    const states: string[] = [];
    const changes: NotificationsChange[] = [];
    client.onState((state) => states.push(state));
    client.onChange((change) => changes.push(change));

    client.connect();
    await flush();
    hub.handlers.get('notificationsChanged')?.({ unreadCount: 3, type: 'guest-message', entityId: 'b-1' });
    hub.handlers.get('notificationsChanged')?.({ nonsense: true });

    expect(states).toEqual(['connecting', 'connected']);
    expect(changes).toEqual([{ unreadCount: 3, type: 'guest-message', entityId: 'b-1' }]);
  });

  it('connect_AlertReceived_DeliversItOnTheSameConnectionAndIgnoresNonsense', async () => {
    const hub = new FakeHub();
    const factory = vi.fn(async () => hub);
    const client = createRealtimeClient(factory);
    const alerts: PendingAlert[] = [];
    const changes: NotificationsChange[] = [];
    client.onAlert((alert) => alerts.push(alert));
    client.onChange((change) => changes.push(change));

    client.connect();
    await flush();
    const payload = { alertId: 'a-1', alertType: 'CheckInPending', entityType: 'Booking', entityId: 'b-1', urgency: 'Normal' };
    hub.handlers.get('alertReceived')?.(payload);
    hub.handlers.get('alertReceived')?.({ nonsense: true });

    expect(factory).toHaveBeenCalledTimes(1);
    expect(alerts).toEqual([payload]);
    expect(changes).toEqual([]);
  });

  it('delivers what the agents did as references only, and ignores nonsense', async () => {
    const hub = new FakeHub();
    const client = createRealtimeClient(async () => hub);
    const events: AgentRealtimeEvent[] = [];
    const off = client.onAgentEvent((event) => events.push(event));

    client.connect();
    await flush();
    hub.handlers.get('agentRunChanged')?.({ runId: 'run-1', flowId: 'flow-1', status: 'done' });
    hub.handlers.get('agentRunChanged')?.({ flowId: 'flow-1' });
    hub.handlers.get('agentQuestion')?.({ runId: 'run-2', text: 'Accetti 70 €?' });
    hub.handlers.get('agentNotice')?.({ id: 'notice-1' });
    hub.handlers.get('agentSuggestion')?.('nonsense');
    off();
    hub.handlers.get('agentSuggestion')?.({ id: 'suggestion-1' });

    expect(events).toEqual([{ kind: 'run', runId: 'run-1', flowId: 'flow-1' }, { kind: 'question', runId: 'run-2' }, { kind: 'notice', id: 'notice-1' }]);
  });

  it('onAlert_Unsubscribed_IsNotCalledAnyMore', async () => {
    const hub = new FakeHub();
    const client = createRealtimeClient(async () => hub);
    const listener = vi.fn();
    const off = client.onAlert(listener);
    client.connect();
    await flush();

    off();
    hub.handlers.get('alertReceived')?.({ alertId: 'a-1', alertType: 'CheckInPending', entityType: 'Booking', entityId: 'b-1', urgency: 'Low' });

    expect(listener).not.toHaveBeenCalled();
  });

  it('connect_CalledTwice_OpensOneConnection', async () => {
    const factory = vi.fn(async () => new FakeHub());
    const client = createRealtimeClient(factory);
    client.connect();
    client.connect();
    await flush();
    expect(factory).toHaveBeenCalledTimes(1);
  });

  it('connect_FirstStartFails_RetriesWithBackoffUntilItWorks', async () => {
    const hub = new FakeHub();
    hub.start.mockRejectedValueOnce(new Error('down')).mockRejectedValueOnce(new Error('down'));
    const client = createRealtimeClient(async () => hub);

    client.connect();
    await flush();
    expect(client.getState()).toBe('connecting');
    expect(hub.start).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(reconnectDelay(1) + 1);
    expect(hub.start).toHaveBeenCalledTimes(2);
    expect(client.getState()).toBe('connecting');

    await vi.advanceTimersByTimeAsync(reconnectDelay(2) + 1);
    expect(hub.start).toHaveBeenCalledTimes(3);
    expect(client.getState()).toBe('connected');
  });

  it('reconnectDelay_ManyAttempts_GrowsAndStopsAtTheLastDelay', () => {
    expect([0, 1, 2, 3, 4, 5, 50].map(reconnectDelay)).toEqual([0, 2000, 5000, 10000, 30000, 30000, 30000]);
  });

  it('state_SignalrReconnects_FollowsReconnectingAndReconnected', async () => {
    const hub = new FakeHub();
    const client = createRealtimeClient(async () => hub);
    client.connect();
    await flush();

    hub.reconnecting();
    expect(client.getState()).toBe('connecting');
    hub.reconnected();
    expect(client.getState()).toBe('connected');
  });

  it('onclose_ConnectionGivesUp_StartsAgain', async () => {
    const hubs = [new FakeHub(), new FakeHub()];
    const factory = vi.fn(async () => hubs.shift()!);
    const client = createRealtimeClient(factory);
    client.connect();
    await flush();

    const first = factory.mock.results[0];
    expect(first).toBeDefined();
    const closedHub = (await first.value) as FakeHub;
    closedHub.closed();
    await vi.advanceTimersByTimeAsync(reconnectDelay(1) + 1);
    expect(factory).toHaveBeenCalledTimes(2);
    expect(client.getState()).toBe('connected');
  });

  it('disconnect_WhileConnected_StopsTheHubAndIgnoresLateEvents', async () => {
    const hub = new FakeHub();
    const client = createRealtimeClient(async () => hub);
    const listener = vi.fn();
    client.onChange(listener);
    client.connect();
    await flush();

    client.disconnect();
    hub.handlers.get('notificationsChanged')?.({ unreadCount: 1, type: null, entityId: null });
    hub.closed();
    await vi.advanceTimersByTimeAsync(60_000);

    expect(hub.stop).toHaveBeenCalledTimes(1);
    expect(client.getState()).toBe('disconnected');
    expect(listener).not.toHaveBeenCalled();
  });

  it('disconnect_WhileRetrying_CancelsThePendingAttempt', async () => {
    const hub = new FakeHub();
    hub.start.mockRejectedValue(new Error('down'));
    const factory = vi.fn(async () => hub);
    const client = createRealtimeClient(factory);
    client.connect();
    await flush();
    client.disconnect();
    await vi.advanceTimersByTimeAsync(120_000);
    expect(factory).toHaveBeenCalledTimes(1);
  });

  it('disconnect_ThenConnect_OpensAFreshConnection', async () => {
    const factory = vi.fn(async () => new FakeHub());
    const client = createRealtimeClient(factory);
    client.connect();
    await flush();
    client.disconnect();
    client.connect();
    await flush();
    expect(factory).toHaveBeenCalledTimes(2);
    expect(client.getState()).toBe('connected');
  });
});

describe('parseChange', () => {
  it('parseChange_ValidPayload_ReturnsIt', () => {
    expect(parseChange({ unreadCount: 2.9, type: 'new-booking', entityId: 'x' })).toEqual({ unreadCount: 2, type: 'new-booking', entityId: 'x' });
    expect(parseChange({ unreadCount: 0, type: null, entityId: null })).toEqual({ unreadCount: 0, type: null, entityId: null });
  });

  it.each([null, undefined, 'x', {}, { unreadCount: 'a' }, { unreadCount: Number.NaN }])('parseChange_%j_ReturnsNull', (payload) => {
    expect(parseChange(payload)).toBeNull();
  });
});

describe('parseAlert', () => {
  const payload = { alertId: 'a-1', alertType: 'AlloggiatiDeadline', entityType: 'Booking', entityId: 'b-1', urgency: 'High' };

  it('parseAlert_ValidPayload_ReturnsIt', () => {
    expect(parseAlert(payload)).toEqual(payload);
  });

  it('parseAlert_PayloadWithMoreThanTheReferences_KeepsOnlyTheReferences', () => {
    const parsed = parseAlert({ ...payload, guestName: 'Mario Rossi', guestEmail: 'mario.rossi@example.com' });

    expect(parsed).toEqual(payload);
    expect(Object.keys(parsed ?? {}).sort()).toEqual(['alertId', 'alertType', 'entityId', 'entityType', 'urgency']);
  });

  it('parseAlert_TypeTheAppDoesNotKnow_IsKeptSoThatTheAlertIsNotLost', () => {
    expect(parseAlert({ ...payload, alertType: 'SomethingNew' })?.alertType).toBe('SomethingNew');
  });

  it('parseAlert_UrgencyTheAppDoesNotKnow_CountsAsNormal', () => {
    expect(parseAlert({ ...payload, urgency: 'Critical' })?.urgency).toBe('Normal');
  });

  it.each([
    null,
    undefined,
    'x',
    42,
    {},
    { ...payload, alertId: '' },
    { ...payload, alertId: undefined },
    { ...payload, alertType: 3 },
    { ...payload, entityType: '  ' },
    { ...payload, entityId: null },
    { ...payload, urgency: undefined },
  ])('parseAlert_%j_ReturnsNull', (notTheContract) => {
    expect(parseAlert(notTheContract)).toBeNull();
  });
});

describe('hubUrl', () => {
  it('hubUrl_ApiBaseWithPath_PointsAtTheOriginOfTheApi', () => {
    expect(hubUrl('https://api.example.com/api')).toBe('https://api.example.com/hubs/notifications');
    expect(hubUrl('http://localhost:5000/api')).toBe('http://localhost:5000/hubs/notifications');
  });

  it('hubUrl_RelativeBase_UsesThePageOrigin', () => {
    expect(hubUrl('/api')).toBe(`${window.location.origin}/hubs/notifications`);
  });
});
