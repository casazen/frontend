import { currentDemoWorkspace } from '@/lib/demo-workspace';
import { apiConfig } from '@/config/api.config';
import { ALERT_URGENCIES, type AlertUrgency, type PendingAlert } from '@/types/alert';
import { AGENT_HUB_METHODS, parseAgentEvent, type AgentRealtimeEvent } from './agent-events';

export interface NotificationsChange {
  unreadCount: number;
  type: string | null;
  entityId: string | null;
}

export type RealtimeState = 'disconnected' | 'connecting' | 'connected';

/** The slice of the SignalR `HubConnection` the client uses, so that a test hands in a fake one. */
export interface HubConnectionLike {
  on(method: string, handler: (payload: unknown) => void): void;
  onreconnecting(handler: () => void): void;
  onreconnected(handler: () => void): void;
  onclose(handler: () => void): void;
  start(): Promise<void>;
  stop(): Promise<void>;
}

export type HubConnectionFactory = () => Promise<HubConnectionLike>;

export interface RealtimeClient {
  /** Opens the channel (idempotent). Resolves when the first attempt ends; failures retry by themselves. */
  connect(): void;
  /** Closes it for good (logout, unmount) and cancels any retry. */
  disconnect(): void;
  getState(): RealtimeState;
  onState(listener: (state: RealtimeState) => void): () => void;
  onChange(listener: (change: NotificationsChange) => void): () => void;
  onAlert(listener: (alert: PendingAlert) => void): () => void;
  onAgentEvent(listener: (event: AgentRealtimeEvent) => void): () => void;
}

export const HUB_PATH = '/hubs/notifications';
export const HUB_METHOD = 'notificationsChanged';
export const ALERT_HUB_METHOD = 'alertReceived';

export const RECONNECT_DELAYS_MS = [0, 2_000, 5_000, 10_000, 30_000] as const;

export function reconnectDelay(attempt: number): number {
  return RECONNECT_DELAYS_MS[Math.min(attempt, RECONNECT_DELAYS_MS.length - 1)];
}

export function hubUrl(baseUrl: string = apiConfig.baseURL): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost';
  return new URL(HUB_PATH, new URL(baseUrl, origin)).toString();
}

export function parseChange(payload: unknown): NotificationsChange | null {
  if (!payload || typeof payload !== 'object') return null;
  const { unreadCount, type, entityId } = payload as Record<string, unknown>;
  if (typeof unreadCount !== 'number' || !Number.isFinite(unreadCount)) return null;
  return {
    unreadCount: Math.max(0, Math.floor(unreadCount)),
    type: typeof type === 'string' ? type : null,
    entityId: typeof entityId === 'string' ? entityId : null,
  };
}

function isText(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '';
}

function isUrgency(value: string): value is AlertUrgency {
  return (ALERT_URGENCIES as readonly string[]).includes(value);
}

/**
 * A payload that is not `{ alertId, alertType, entityType, entityId, urgency }` (five texts) is ignored, never thrown, like a
 * change. Only those five fields are kept: if a newer server ever adds more to the payload, nothing but the references reaches the
 * queue and the screen (ADR-025-R5). A type the app does not know is kept (it is shown with a generic sentence, not lost); an
 * urgency it does not know counts as `Normal`.
 */
export function parseAlert(payload: unknown): PendingAlert | null {
  if (!payload || typeof payload !== 'object') return null;
  const { alertId, alertType, entityType, entityId, urgency } = payload as Record<string, unknown>;
  if (!isText(alertId) || !isText(alertType) || !isText(entityType) || !isText(entityId) || !isText(urgency)) return null;
  return { alertId, alertType, entityType, entityId, urgency: isUrgency(urgency) ? urgency : 'Normal' };
}

/**
 * The real SignalR connection, loaded on demand so that the library stays out of the first bundle. WebSockets first, with the
 * fallbacks of the negotiation (server-sent events, long polling); the access token is asked at every (re)connection, so a
 * refreshed token is the one used. The endpoint stays bound to the workspace selected when the connection opened.
 */
export function createSignalrFactory(getAccessToken: () => Promise<string | undefined>, url: string = hubUrl()): HubConnectionFactory {
  return async () => {
    const workspace = currentDemoWorkspace();
    const { HubConnectionBuilder, LogLevel } = await import('@microsoft/signalr');
    function checkWorkspace() {
      if (workspace !== currentDemoWorkspace()) throw new Error('Workspace changed');
    }
    async function accessTokenFactory() {
      checkWorkspace();
      const token = await getAccessToken();
      checkWorkspace();
      return token ?? '';
    }
    const endpoint = workspace ? `${url}${url.includes("?") ? "&" : "?"}demoWorkspace=${encodeURIComponent(workspace)}` : url;
    return new HubConnectionBuilder()
      .withUrl(endpoint, { accessTokenFactory })
      .withAutomaticReconnect({ nextRetryDelayInMilliseconds: (context) => reconnectDelay(context.previousRetryCount + 1) })
      .configureLogging(LogLevel.None)
      .build();
  };
}

interface Timers {
  setTimeout: (callback: () => void, ms: number) => unknown;
  clearTimeout: (handle: unknown) => void;
}

const REAL_TIMERS: Timers = {
  setTimeout: (callback, ms) => globalThis.setTimeout(callback, ms),
  clearTimeout: (handle) => globalThis.clearTimeout(handle as ReturnType<typeof setTimeout>),
};

/**
 * The connection manager: one channel, its state, and the retries. The first `start` can fail (server down, token not ready):
 * SignalR does not retry that, so the client does, with {@link RECONNECT_DELAYS_MS}. After a start that worked, SignalR reconnects
 * by itself (same backoff); when it gives up (`onclose`) the client starts again. `disconnect` stops everything.
 */
export function createRealtimeClient(factory: HubConnectionFactory, timers: Timers = REAL_TIMERS): RealtimeClient {
  let state: RealtimeState = 'disconnected';
  let wanted = false;
  let generation = 0;
  let connection: HubConnectionLike | null = null;
  let retryHandle: unknown = null;
  const stateListeners = new Set<(state: RealtimeState) => void>();
  const changeListeners = new Set<(change: NotificationsChange) => void>();
  const alertListeners = new Set<(alert: PendingAlert) => void>();
  const agentListeners = new Set<(event: AgentRealtimeEvent) => void>();

  const setState = (next: RealtimeState) => {
    if (state === next) return;
    state = next;
    stateListeners.forEach((listener) => listener(next));
  };

  const scheduleRetry = (attempt: number, run: number) => {
    if (!wanted || run !== generation) return;
    setState('connecting');
    retryHandle = timers.setTimeout(() => {
      retryHandle = null;
      void open(attempt + 1, run);
    }, reconnectDelay(attempt + 1));
  };

  const open = async (attempt: number, run: number): Promise<void> => {
    if (!wanted || run !== generation) return;
    setState('connecting');
    let hub: HubConnectionLike;
    try {
      hub = await factory();
    } catch {
      scheduleRetry(attempt, run);
      return;
    }
    if (!wanted || run !== generation) return;
    hub.on(HUB_METHOD, (payload) => {
      const change = parseChange(payload);
      if (change && run === generation) changeListeners.forEach((listener) => listener(change));
    });
    hub.on(ALERT_HUB_METHOD, (payload) => {
      const alert = parseAlert(payload);
      if (alert && run === generation) alertListeners.forEach((listener) => listener(alert));
    });
    for (const method of AGENT_HUB_METHODS) {
      hub.on(method, (payload) => {
        const event = parseAgentEvent(method, payload);
        if (event && run === generation) agentListeners.forEach((listener) => listener(event));
      });
    }
    hub.onreconnecting(() => {
      if (run === generation) setState('connecting');
    });
    hub.onreconnected(() => {
      if (run === generation) setState('connected');
    });
    hub.onclose(() => {
      if (run !== generation || !wanted) return;
      connection = null;
      scheduleRetry(0, run);
    });
    connection = hub;
    try {
      await hub.start();
    } catch {
      connection = null;
      if (run === generation) scheduleRetry(attempt, run);
      return;
    }
    if (!wanted || run !== generation) {
      void hub.stop().catch(() => undefined);
      return;
    }
    setState('connected');
  };

  return {
    connect() {
      if (wanted) return;
      wanted = true;
      generation += 1;
      void open(0, generation);
    },
    disconnect() {
      wanted = false;
      generation += 1;
      if (retryHandle !== null) timers.clearTimeout(retryHandle);
      retryHandle = null;
      const hub = connection;
      connection = null;
      setState('disconnected');
      if (hub) void hub.stop().catch(() => undefined);
    },
    getState: () => state,
    onState(listener) {
      stateListeners.add(listener);
      return () => stateListeners.delete(listener);
    },
    onChange(listener) {
      changeListeners.add(listener);
      return () => changeListeners.delete(listener);
    },
    onAlert(listener) {
      alertListeners.add(listener);
      return () => alertListeners.delete(listener);
    },
    onAgentEvent(listener) {
      agentListeners.add(listener);
      return () => agentListeners.delete(listener);
    },
  };
}
