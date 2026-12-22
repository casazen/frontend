import { buildRobotsTxt, parsePublicSiteUrl } from './src/config/robots-txt';
import { next, rewrite } from '@vercel/functions';

/**
 * Routing Middleware of the web app (SEO-VETRINA): serves the static pages of the public site of CasaZen
 * (`dist/_site/*.html`, prerendered at build time by `scripts/prerender-site.mjs`) at their public paths, only on the web
 * app's own host. Vercel runs it before the static files and the rewrites of `vercel.json`, and only on the paths of
 * `config.matcher`, never on the rest of the app.
 *
 * - On an org's own host (a subdomain or a verified custom domain, BK-16) the same paths are the org's booking site: the
 *   request goes on unchanged (`next()`), as before.
 * - `/` with the answer of the Auth0 login (`code` or `error` with `state`, the OAuth 2.0 authorization response) is the
 *   single-page app, which completes the login there (`redirect_uri` is the origin, `src/config/auth.config.ts`).
 * - The web app's own hosts are the host of `VITE_PUBLIC_SITE_URL` (read at runtime, no domain written here, decision D3),
 *   `localhost` and the Vercel deployments: the same rule as `isAppHost` of `api/seo.ts`.
 * - On Vercel production the site is served only once the company name and a valid partita IVA are configured
 *   (`VITE_LEGAL_NAME`, `VITE_LEGAL_VAT_ID`): the company does not exist yet, and its home page must show the partita IVA
 *   (art. 35 DPR 633/1972). The owner can choose to publish without one (`VITE_PUBLIC_SITE_WITHOUT_VAT_ID=true`, with the
 *   name and contact e-mail of the holder). Until then every request goes on unchanged. Same rule as `src/site/site-gate.ts`.
 *
 * Only the pure robots generator is shared with the static fallback. `src/test/site-middleware.test.ts`
 * checks that the paths below are the pages of `src/site/site-pages.ts` and that the gate is the one of `site-gate.ts`.
 */

/** Public path → file under `dist/_site/` (`SITE_PAGES` of `src/site/site-pages.ts`). */
export const SITE_PAGE_FILES: Readonly<Record<string, string>> = {
  '/': 'index.html',
  '/pms-ai': 'pms-ai.html',
  '/channel-manager-case-vacanze': 'channel-manager-case-vacanze.html',
  '/affitti-brevi': 'affitti-brevi.html',
  '/affitti-lunghi': 'affitti-lunghi.html',
  '/funzionalita': 'funzionalita.html',
  '/per-i-fornitori': 'per-i-fornitori.html',
  '/destinazioni': 'destinazioni.html',
  '/canton-ticino': 'canton-ticino.html',
  '/lugano': 'lugano.html',
  '/locarno-ascona': 'locarno-ascona.html',
  '/bellinzona': 'bellinzona.html',
  '/tassa-soggiorno-ticino': 'tassa-soggiorno-ticino.html',
  '/calcolo-rendimento-affitti-brevi': 'calcolo-rendimento-affitti-brevi.html',
  '/lago-di-como': 'lago-di-como.html',
  '/chi-siamo': 'chi-siamo.html',
};

export const config = {
  matcher: ['/search', '/robots.txt', '/indexnow-key.txt', '/', '/pms-ai', '/channel-manager-case-vacanze', '/affitti-brevi', '/affitti-lunghi', '/funzionalita', '/per-i-fornitori', '/chi-siamo', '/destinazioni', '/lago-di-como', '/canton-ticino', '/lugano', '/locarno-ascona', '/bellinzona', '/tassa-soggiorno-ticino', '/calcolo-rendimento-affitti-brevi'],
};

const SITE_ASSET_DIR = '_site';

/** Hosts of the app itself, never an org's own site: local development and the Vercel deployments. */
const APP_HOST_SUFFIXES = ['localhost', 'vercel.app'];

export function isAppHost(host: string, publicSiteUrl: string | undefined): boolean {
  const name = host.split(':')[0].toLowerCase();
  let publicSiteHost: string | null;
  try {
    publicSiteHost = publicSiteUrl?.trim() ? new URL(publicSiteUrl.trim()).hostname.toLowerCase() : null;
  } catch {
    publicSiteHost = null;
  }
  if (publicSiteHost && name === publicSiteHost) return true;
  if (name === '127.0.0.1' || name === '[::1]') return true;
  return APP_HOST_SUFFIXES.some((suffix) => name === suffix || name.endsWith(`.${suffix}`));
}

/** Italian partita IVA: 11 digits, optionally with the `IT` prefix (spaces ignored). */
const VAT_ID = /^(IT)?\d{11}$/;

/** A plain e-mail address (same rule as `EMAIL` of `src/site/site-gate.ts`). */
const EMAIL = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;

/**
 * Whether the public site is served here: always outside production; in production with the company name and a partita
 * IVA, or when the owner chose to publish without one (`VITE_PUBLIC_SITE_WITHOUT_VAT_ID=true`) and set the name and the
 * contact e-mail of the holder. Same rule as `isPublicSiteEnabled` of `src/site/site-gate.ts`.
 */
export function isSiteEnabled(env: Record<string, string | undefined>): boolean {
  if (env.VERCEL_ENV !== 'production') return true;
  if ((env.VITE_LEGAL_NAME ?? '').trim() === '') return false;
  if (VAT_ID.test((env.VITE_LEGAL_VAT_ID ?? '').replace(/\s+/g, '').toUpperCase())) return true;
  return (env.VITE_PUBLIC_SITE_WITHOUT_VAT_ID ?? '').trim().toLowerCase() === 'true' && EMAIL.test((env.VITE_SUPPORT_EMAIL ?? '').trim());
}

/** True for the redirect back from the Auth0 login (OAuth 2.0 authorization response: `code` or `error`, with `state`). */
export function isAuthRedirect(url: URL): boolean {
  return url.searchParams.has('state') && (url.searchParams.has('code') || url.searchParams.has('error'));
}

/** Path of the static page to serve for the request, or null when the request must go on unchanged. */
export function sitePagePath(request: Request, env: Record<string, string | undefined>): string | null {
  if (!isSiteEnabled(env)) return null;
  const url = new URL(request.url);
  if (url.pathname === '/search' && !url.search && isAppHost(url.host, env.VITE_PUBLIC_SITE_URL))
    return '/_site/search.html';
  const file = SITE_PAGE_FILES[url.pathname];
  if (!file) return null;
  if (url.pathname === '/' && isAuthRedirect(url)) return null;
  if (!isAppHost(url.host, env.VITE_PUBLIC_SITE_URL)) return null;
  return `/${SITE_ASSET_DIR}/${file}`;
}

type Availability = 'available' | 'empty' | 'retry';
const recent = new Map<string, { until: number; active: boolean }>();

/** Only the backend can resolve a verified host. An unresolved host can receive the platform guide feed,
 * so a successful HTTP response alone is never evidence of a published booking site. */
async function bookingHostRobots(url: URL, env: Record<string, string | undefined>): Promise<Response> {
  const block = () => new Response('User-agent: *\nDisallow: /\n', { headers: { 'cache-control': 'no-store' } });
  if (env.VERCEL_ENV !== 'production' || url.protocol !== 'https:' || url.port ||
      isAppHost(url.host, env.VITE_PUBLIC_SITE_URL) || !env.VITE_API_BASE_URL) return block();

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);
  try {
    const feed = new URL(env.VITE_API_BASE_URL.replace(/\/$/, '') + '/public/sitemap.xml');
    if (feed.protocol !== 'https:') return block();
    feed.searchParams.set('host', url.hostname);
    const response = await fetch(feed, { redirect: 'error', signal: controller.signal, headers: { Accept: 'application/xml' } });
    if (response.status === 404) return block();
    if (!response.ok) throw new Error('Booking sitemap temporarily unavailable');
    const xml = await response.text();
    const locations = Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g), match => match[1]);
    if (!xml.includes('<urlset') || locations.length < 2 ||
      (locations[0] !== url.origin + '/' && locations[0] !== url.origin) ||
      !locations.slice(1).every(location => location.startsWith(url.origin + '/property/') &&
        /^[^/?#]+$/.test(location.slice((url.origin + '/property/').length)))) return block();
    return new Response(buildRobotsTxt({
      vercelEnv: 'production', publicSiteUrl: url.origin, publicSiteEnabled: false, booking: false, supplier: false,
    }), { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=0, s-maxage=120' } });
  } catch {
    // A transient failure must not turn a published host into a cached prohibition.
    return new Response('Temporarily unavailable', { status: 503, headers: { 'cache-control': 'no-store', 'retry-after': '120' } });
  } finally { clearTimeout(timeout); }
}

export async function discoveryResponse(request: Request, env: Record<string, string | undefined>): Promise<Response> {
  const url = new URL(request.url);
  const domain = parsePublicSiteUrl(env.VITE_PUBLIC_SITE_URL);
  const production = env.VERCEL_ENV === 'production' && 'origin' in domain && domain.origin === url.origin;
  const text = (value: string, ttl: number, status = 200) => new Response(value, { status, headers: {
    'content-type': 'text/plain; charset=utf-8', 'cache-control': ttl ? 'public, max-age=0, s-maxage=' + ttl : 'no-store',
  } });
  if (url.pathname === '/indexnow-key.txt') {
    const key = env.INDEXNOW_PUBLIC_KEY ?? '';
    return production && isSiteEnabled(env) && /^[A-Za-z0-9-]{8,128}$/.test(key) ? text(key, 120) : text('', 0, 404);
  }
  if (!production) return bookingHostRobots(url, env);
  let status: Partial<Record<'book' | 'supplier', Availability>> = {};
  try {
    const api = new URL((env.VITE_API_BASE_URL ?? '').replace(/\/$/, '') + '/public/sitemap-status');
    if (api.protocol !== 'https:') throw new Error('HTTPS required');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2500);
    try {
      const result = await fetch(api, { signal: controller.signal, redirect: 'error' });
      if (result.ok) status = await result.json() ?? {};
    } finally { clearTimeout(timeout); }
  } catch { /* Reuse each last known state independently, then omit unverified sitemaps. */ }
  let retry = false;
  function active(name: 'book' | 'supplier') {
    const key = url.origin + '/' + name;
    const value = status[name];
    const now = Date.now();
    if (value === 'available' || value === 'empty') {
      recent.set(key, { until: now + 900000, active: value === 'available' });
      return value === 'available';
    }
    retry = true;
    const cached = recent.get(key);
    return !!cached && cached.until > now && cached.active;
  }
  const body = buildRobotsTxt({
    vercelEnv: env.VERCEL_ENV, publicSiteUrl: url.origin, publicSiteEnabled: isSiteEnabled(env),
    booking: active('book'), supplier: active('supplier'),
  });
  return text(body, retry ? 30 : 120);
}

export default async function middleware(request: Request): Promise<Response> {
  const url = new URL(request.url);
  if (url.pathname === '/robots.txt' || url.pathname === '/indexnow-key.txt') return discoveryResponse(request, process.env);
  if (url.pathname.length > 1 && url.pathname.endsWith('/') && isSiteEnabled(process.env)
      && isAppHost(url.host, process.env.VITE_PUBLIC_SITE_URL) && SITE_PAGE_FILES[url.pathname.slice(0, -1)]) {
    url.pathname = url.pathname.slice(0, -1);
    return Response.redirect(url, 308);
  }
  const path = sitePagePath(request, process.env);
  return path ? rewrite(new URL(path, request.url)) : next();
}
