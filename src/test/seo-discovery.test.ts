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

it('blocks previews and unverified domains, including the IndexNow proof', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<urlset><url><loc>' + origin + '/p/affitti-brevi</loc></url></urlset>')));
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

it('advertises only the verified booking host sitemap with public properties', async () => {
  const host = 'https://villa.example.test';
  const fetcher = vi.fn().mockResolvedValue(new Response('<urlset><url><loc>' + host + '/</loc></url><url><loc>' + host + '/property/casa</loc></url></urlset>'));
  vi.stubGlobal('fetch', fetcher);
  const robots = await (await discoveryResponse(new Request(host + '/robots.txt'), env)).text();
  expect(String(fetcher.mock.calls[0][0])).toBe(origin + '/api/public/sitemap.xml?host=villa.example.test');
  expect(robots.split('\n').filter(line => line.startsWith('Sitemap:'))).toEqual(['Sitemap: ' + host + '/sitemap.xml']);
  expect(robots).toContain('Disallow: /property/*/checkout');
  expect(robots).not.toContain('Disallow: /\n');
  expect((await discoveryResponse(new Request(host + '/indexnow-key.txt'), env)).status).toBe(404);
});

it('never promotes a foreign booking site or caches an outage', async () => {
  const request = new Request('https://villa.example.test/robots.txt');
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(new Response('<urlset><loc>https://villa.example.test/</loc><loc>https://other.example.test/property/a</loc></urlset>'))
    .mockResolvedValueOnce(new Response(null, { status: 503 })));
  expect(await (await discoveryResponse(request, env)).text()).toContain('Disallow: /\n');
  expect((await discoveryResponse(request, env)).status).toBe(503);
  expect(await (await discoveryResponse(request, { ...env, VERCEL_ENV: 'preview' })).text()).toContain('Disallow: /\n');
});
