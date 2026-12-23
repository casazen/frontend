import { afterEach, expect, it, vi } from 'vitest';
import { selectWorkspace } from '@/lib/demo-workspace';
import { createSignalrFactory } from '../realtime-client';

const capture = vi.hoisted(() => vi.fn());

vi.mock('@microsoft/signalr', () => ({
  LogLevel: { None: 0 },
  HubConnectionBuilder: class {
    withUrl(url: string, options: { accessTokenFactory: () => Promise<string> }) {
      capture(url, options.accessTokenFactory);
      return this;
    }
    withAutomaticReconnect() { return this; }
    configureLogging() { return this; }
    build() { return {}; }
  },
}));

afterEach(() => {
  selectWorkspace();
  capture.mockClear();
});

it('prevents an old hub from obtaining a new token after a workspace change', async () => {
  selectWorkspace({ id: 'demo', primary: false });
  const getToken = vi.fn().mockResolvedValue('valid');
  await createSignalrFactory(getToken, 'https://example.test/hubs/notifications?lang=it')();
  const [url, accessToken] = capture.mock.calls[0];
  expect(url).toBe('https://example.test/hubs/notifications?lang=it&demoWorkspace=demo');
  await expect(accessToken()).resolves.toBe('valid');
  selectWorkspace();
  await expect(accessToken()).rejects.toThrow();
  expect(getToken).toHaveBeenCalledTimes(1);
});

it('checks again after an asynchronous token refresh', async () => {
  await createSignalrFactory(async () => {
    selectWorkspace({ id: 'demo', primary: false });
    return 'fresh';
  })();
  const [, accessToken] = capture.mock.calls[0];
  await expect(accessToken()).rejects.toThrow();
});
