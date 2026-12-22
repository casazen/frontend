/**
 * Pages of the public site of CasaZen (SEO-VETRINA): the home page and the product pages that present CasaZen to hosts and
 * suppliers. Pure module (no React, no DOM): the build-time prerender, the sitemap, `robots.txt` and the tests read it.
 *
 * Each page is rendered to static HTML at build time (`scripts/prerender-site.mjs`) into `dist/_site/{file}` and served at
 * its public path by the Routing Middleware (`middleware.ts`) only on the web app's own host: on an org's own host (BK-16)
 * the same paths stay the org's booking site. `middleware.ts` is bundled by Vercel on its own, so it keeps its own copy of
 * the paths; `src/test/site-middleware.test.ts` checks that both lists are the same.
 */

export type SitePageId = 'home' | 'aiPms' | 'channels' | 'shortRent' | 'longRent' | 'features' | 'suppliers' | 'about' | 'destinations' | 'lake' | 'ticino' | 'lugano' | 'locarno' | 'bellinzona' | 'ticinoTax' | 'hostTools';

export interface SitePage {
  id: SitePageId;
  path: string;
  file: string;
}

export const SITE_ASSET_DIR = '_site';

export const SITE_SITEMAP_PATH = '/sitemap-site.xml';

export const SITE_PAGES: readonly SitePage[] = [
  { id: 'home', path: '/', file: 'index.html' },
  { id: 'aiPms', path: '/pms-ai', file: 'pms-ai.html' },
  { id: 'channels', path: '/channel-manager-case-vacanze', file: 'channel-manager-case-vacanze.html' },
  { id: 'shortRent', path: '/affitti-brevi', file: 'affitti-brevi.html' },
  { id: 'longRent', path: '/affitti-lunghi', file: 'affitti-lunghi.html' },
  { id: 'features', path: '/funzionalita', file: 'funzionalita.html' },
  { id: 'suppliers', path: '/per-i-fornitori', file: 'per-i-fornitori.html' },
  { id: 'about', path: '/chi-siamo', file: 'chi-siamo.html' },
  { id: 'destinations', path: '/destinazioni', file: 'destinazioni.html' },
  { id: 'lake', path: '/lago-di-como', file: 'lago-di-como.html' },
  { id: 'ticino', path: '/canton-ticino', file: 'canton-ticino.html' },
  { id: 'lugano', path: '/lugano', file: 'lugano.html' },
  { id: 'locarno', path: '/locarno-ascona', file: 'locarno-ascona.html' },
  { id: 'bellinzona', path: '/bellinzona', file: 'bellinzona.html' },
  { id: 'ticinoTax', path: '/tassa-soggiorno-ticino', file: 'tassa-soggiorno-ticino.html' },
  { id: 'hostTools', path: '/calcolo-rendimento-affitti-brevi', file: 'calcolo-rendimento-affitti-brevi.html' },
];

export function sitePageById(id: SitePageId): SitePage {
  const page = SITE_PAGES.find((candidate) => candidate.id === id);
  if (!page) throw new Error(`Unknown site page ${id}`);
  return page;
}

export function sitePageByPath(pathname: string): SitePage | null {
  const path = pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
  return SITE_PAGES.find((page) => page.path === path) ?? null;
}

export function sitePageUrl(origin: string, page: SitePage): string {
  return page.path === '/' ? `${origin}/` : `${origin}${page.path}`;
}

export const SEARCH_PATH = '/search';

export function buildSiteSitemap(origin: string, guides: readonly { canonical: string }[] = []): string {
  const urls = [
    ...SITE_PAGES.map((page) => `  <url><loc>${sitePageUrl(origin, page)}</loc></url>`),
    ...guides.map(guide => `  <url><loc>${guide.canonical}</loc></url>`),
    `  <url><loc>${origin}${SEARCH_PATH}</loc></url>`,
  ];
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n');
}
