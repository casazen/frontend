import { readSiteOrigin } from './site-config';

interface SearchCopy {
  site: { travel: { ticino: { label: string } }; destinations: { label: string }; lake: { label: string } };
  platformSearch: { seo: { title: string; description: string }; portal: { title: string; direct: string } };
  publicSeo: { reader: { destinations: string; plan: string; planText: string; library: string; compare: string } };
}

/** Static entry for the unfiltered portal. Keep the SPA bundle, and never cache a guest's results in this page. */
export function renderSearchEntry(template: string, copy: SearchCopy, site = import.meta.env.VITE_PUBLIC_SITE_URL) {
  const origin = readSiteOrigin(site);
  const escape = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
  const { seo, portal } = copy.platformSearch;
  const { destinations, plan, planText, compare } = copy.publicSeo.reader;
  const head = [
    '<title>' + escape(seo.title) + '</title>',
    '<meta data-search-entry name="description" content="' + escape(seo.description) + '">',
    origin ? '<link data-search-entry rel="canonical" href="' + escape(origin) + '/search">' : '',
  ].join('\n');
  const body = '<div id="root"><main class="mx-auto max-w-3xl space-y-5 px-6 py-10"><h1 class="text-4xl font-semibold">' +
    escape(portal.title) + '</h1><p>' + escape(portal.direct) + '</p><h2 class="text-2xl">' + escape(compare) +
    '</h2><p>' + escape(destinations) + '</p><nav><a href="/destinazioni">' + escape(copy.site.destinations.label) +
    '</a> · <a href="/lago-di-como">' + escape(copy.site.lake.label) + '</a> · <a href="/canton-ticino">' + escape(copy.site.travel.ticino.label) + '</a></nav><h2 class="text-2xl">' + escape(plan) + '</h2><p>' + escape(planText) + '</p></main></div>';
  if (!template.includes('<title>CasaZen</title>') || !template.includes('<div id="root"></div>'))
    throw new Error('Missing SPA search entry markers');
  return template.replace('<title>CasaZen</title>', () => head).replace('<div id="root"></div>', () => body);
}
