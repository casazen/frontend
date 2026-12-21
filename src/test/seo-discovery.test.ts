// @vitest-environment node
import { afterEach, expect, it, vi } from 'vitest';
import middleware, { discoveryResponse } from '../../middleware';

const origin = 'https://site.example.test';
const env = { VERCEL_ENV: 'production', VITE_PUBLIC_SITE_URL: origin, VITE_API_BASE_URL: origin + '/api',
  VITE_LEGAL_NAME: 'Example', VITE_LEGAL_VAT_ID: '01234567890', INDEXNOW_PUBLIC_KEY: 'test-key-123' };
const read = () => discoveryResponse(new Request(origin + '/robots.txt'), env).then(r => r.text());
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.useRealTimers(); });

it('keeps availability separate and expires a transient fallback', async () => {
  vi.useFakeTimers();
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(Response.json({ book: 'available', supplier: 'empty' }))
    .mockResolvedValueOnce(Response.json({ book: 'retry', supplier: 'available' }))
    .mockResolvedValueOnce(Response.json({ book: 'empty', supplier: 'retry' }))
    .mockRejectedValue(new Error()));
  const first = await read();
  expect(first).toContain('sitemap-book.xml');
  expect(first).not.toContain('sitemap-supplier.xml');
  const second = await read();
  expect(second).toContain('sitemap-book.xml');
  expect(second).toContain('sitemap-supplier.xml');
  expect(await read()).not.toContain('sitemap-book.xml');
  vi.advanceTimersByTime(901000);
  const expired = await read();
  expect(expired).not.toContain('sitemap-supplier.xml');
  expect(expired).toContain('sitemap-site.xml');
  expect(expired).toContain('Disallow: /app/');
});

it('blocks previews and host domains, including the IndexNow proof', async () => {
  for (const host of ['https://host.example.test', 'https://preview.vercel.app']) {
    expect(await (await discoveryResponse(new Request(host + '/robots.txt'), env)).text()).toContain('Disallow: /');
    expect((await discoveryResponse(new Request(host + '/indexnow-key.txt'), env)).status).toBe(404);
  }
  expect(await (await discoveryResponse(new Request(origin + '/indexnow-key.txt'), env)).text()).toBe('test-key-123');
});

it('redirects trailing slashes only on the site, preserving query parameters', async () => {
  vi.stubEnv('VITE_PUBLIC_SITE_URL', origin);
  vi.stubEnv('VERCEL_ENV', 'preview');
  const response = await middleware(new Request(origin + '/pms-ai/?a=b'));
  expect(response.status).toBe(308);
  expect(response.headers.get('location')).toBe(origin + '/pms-ai?a=b');
  expect((await middleware(new Request('https://host.example.test/pms-ai/'))).headers.get('location')).toBeNull();
});
