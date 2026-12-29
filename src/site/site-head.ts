import { CASAZEN_PROFILES } from './site-social';
import { SEARCH_PATH, sitePageById, sitePageUrl, type SitePage } from './site-pages';
import type { SiteLegal } from './site-config';
import type { SiteFaqItem } from './site-faq';
import { PRICE_CURRENCY, SITE_PLANS } from './site-pricing';

/**
 * The `<head>` tags of a page of the public site, written into the static HTML at build time (SEO-VETRINA): title,
 * description, canonical, `hreflang`, Open Graph, Twitter card and the JSON-LD: on the home page the `Organization` with the
 * company data that is configured (nothing is invented) and the `WebSite`; on the home and "PMS AI" pages the `SoftwareApplication`
 * with the public prices; and the `FAQPage` of the questions a page shows. Pure: no DOM, no React.
 *
 * Without a public origin (a preview or local build) there is no canonical, no `og:url` and no `hreflang`: those builds are
 * never indexed (`Disallow: /`), and a relative canonical would point at the preview host.
 */
export interface SiteHeadInput {
  page: SitePage;
  title: string;
  description: string;
  origin: string | null;
  legal: SiteLegal;
  faq?: readonly SiteFaqItem[];
}

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ESCAPES[char]);
}

function jsonForScript(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}

const LOGO_PATH = '/icon-512.png';

export function buildOrganizationJsonLd(origin: string | null, legal: SiteLegal): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'CasaZen',
    sameAs: CASAZEN_PROFILES.map(profile => profile.url),
    ...(origin ? { '@id': `${origin}/#organization`, url: `${origin}/`, logo: `${origin}${LOGO_PATH}` } : {}),
    // A legal entity only: a holder without a partita IVA (a person) is shown in the page, not declared as an organization.
    ...(legal.name && legal.vatId ? { legalName: legal.name, vatID: legal.vatId } : {}),
    ...(legal.address ? { address: legal.address } : {}),
    ...(legal.email ? { email: legal.email } : {}),
  };
}

/**
 * The `WebSite` of the home page with its search (SEARCH-GLOBAL): the place typed is the `where` of the public search of homes. Only with
 * a public origin, since the address of the search has to be absolute.
 */
export function buildWebSiteJsonLd(origin: string): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${origin}/#website`,
    inLanguage: 'it',
    hasPart: [
      sitePageById('aiPms').path, sitePageById('shortRent').path, sitePageById('channels').path,
      sitePageById('longRent').path, sitePageById('features').path,
      SEARCH_PATH, sitePageById('destinations').path, sitePageById('lake').path, sitePageById('about').path,
      sitePageById('ticino').path, sitePageById('hostTools').path,
    ]
      .map(path => ({ '@id': origin + path + '#page', url: origin + path })),
    alternateName: new URL(origin).hostname.replace(/^www\./, ''),
    name: 'CasaZen',
    url: `${origin}/`,
    publisher: { '@id': `${origin}/#organization` },
    about: { '@id': `${origin}/#software` },
    potentialAction: {
      '@type': 'SearchAction',
      target: { '@type': 'EntryPoint', urlTemplate: `${origin}${SEARCH_PATH}?where={search_term_string}` },
      'query-input': 'required name=search_term_string',
    },
  };
}

/**
 * CasaZen as a software product with its flat monthly plans (the per-home price of Agency is left out of the range). The prices exclude
 * VAT, so the offer says so: a search result must not read €12 as the amount an Italian consumer pays. No rating and no review: there are
 * none to declare, and none is invented.
 */
export function buildSoftwareApplicationJsonLd(origin: string | null, description: string): Record<string, unknown> {
  const monthly = SITE_PLANS.map((plan) => plan.monthly);
  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'CasaZen',
    applicationCategory: 'BusinessApplication',
    applicationSubCategory: 'AI property management system (PMS)',
    operatingSystem: 'Web',
    description,
    ...(origin ? {
      '@id': `${origin}/#software`,
      url: `${origin}/`,
      publisher: { '@id': `${origin}/#organization`, '@type': 'Organization', name: 'CasaZen' },
    } : {}),
    offers: {
      '@type': 'AggregateOffer',
      priceCurrency: PRICE_CURRENCY,
      lowPrice: Math.min(...monthly),
      highPrice: Math.max(...monthly),
      offerCount: monthly.length,
      priceSpecification: { '@type': 'UnitPriceSpecification', priceCurrency: PRICE_CURRENCY, valueAddedTaxIncluded: false, unitText: 'MONTH' },
    },
  };
}

export function buildFaqJsonLd(items: readonly SiteFaqItem[]): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: { '@type': 'Answer', text: item.answer },
    })),
  };
}

export function buildSiteHead({ page, title, description, origin, legal, faq }: SiteHeadInput): string {
  const tags = [
    `<title>${escapeHtml(title)}</title>`,
    `<meta name="description" content="${escapeHtml(description)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="CasaZen" />`,
    `<meta property="og:locale" content="it_IT" />`,
    `<meta property="og:title" content="${escapeHtml(title)}" />`,
    `<meta property="og:description" content="${escapeHtml(description)}" />`,
    `<meta name="twitter:card" content="summary" />`,
    `<meta name="twitter:title" content="${escapeHtml(title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(description)}" />`,
  ];

  if (origin) {
    const url = escapeHtml(sitePageUrl(origin, page));
    tags.push(
      `<link rel="canonical" href="${url}" />`,
      `<link rel="alternate" hreflang="it" href="${url}" />`,
      `<link rel="alternate" hreflang="x-default" href="${url}" />`,
      `<meta property="og:url" content="${url}" />`,
      `<meta property="og:image" content="${escapeHtml(`${origin}${LOGO_PATH}`)}" />`,
      `<meta name="twitter:image" content="${escapeHtml(`${origin}${LOGO_PATH}`)}" />`,
    );
  }

  if (origin && (page.id === 'destinations' || page.id === 'lake')) {
    const lake = page.id === 'lake';
    const url = sitePageUrl(origin, page);
    const italy = sitePageUrl(origin, sitePageById('destinations'));
    const trail = [
      { name: 'CasaZen', item: origin + '/' },
      { name: 'Destinazioni in Italia', item: italy },
      ...(lake ? [{ name: 'Lago di Como', item: url }] : []),
    ];
    const guide = {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      '@id': url + '#page',
      url, name: title, description, inLanguage: 'it',
      isPartOf: { '@id': origin + '/#website' },
      publisher: { '@id': origin + '/#organization', '@type': 'Organization', name: 'CasaZen', url: origin + '/' },
      about: lake
        ? { '@type': 'LakeBodyOfWater', name: 'Lago di Como', containedInPlace: { '@type': 'Country', name: 'Italia' } }
        : { '@type': 'Country', name: 'Italia' },
      ...(lake ? { image: origin + '/site/lago-di-como.webp' } : {}),
      breadcrumb: {
        '@type': 'BreadcrumbList',
        itemListElement: trail.map((step, index) => ({ '@type': 'ListItem', position: index + 1, ...step })),
      },
    };
    tags.push(`<script type="application/ld+json">${jsonForScript(guide)}</script>`);
  }
  const regions = { ticino: 'Canton Ticino', lugano: 'Lugano', locarno: 'Locarno e Ascona', bellinzona: 'Bellinzona', ticinoTax: 'Tassa di soggiorno in Ticino', hostTools: 'Margine degli affitti brevi' };
  if (origin && page.id in regions) {
    const id = page.id as keyof typeof regions;
    const url = sitePageUrl(origin, page);
    const host = id === 'hostTools';
    const canton = { '@type': 'AdministrativeArea', name: 'Canton Ticino', containedInPlace: { '@type': 'Country', name: 'Svizzera' } };
    const towns = id === 'locarno' ? ['Locarno', 'Ascona'] : [regions[id]];
    const trail = [
      { name: 'CasaZen', item: origin + '/' },
      ...(!host && id !== 'ticino' ? [{ name: regions.ticino, item: sitePageUrl(origin, sitePageById('ticino')) }] : []),
      { name: regions[id], item: url },
    ];
    const content = {
      '@context': 'https://schema.org',
      '@type': 'WebPage', '@id': url + '#page', name: title, url, description, inLanguage: 'it',
      isPartOf: { '@id': origin + '/#website' },
      publisher: { '@type': 'Organization', '@id': origin + '/#organization', name: 'CasaZen', url: origin + '/' },
      ...(!host ? { spatialCoverage: id === 'ticino' || id === 'ticinoTax' ? canton
        : towns.map(name => ({ '@type': 'City', name, containedInPlace: canton })) } : {}),
      breadcrumb: { '@type': 'BreadcrumbList', itemListElement: trail.map((step, index) => ({ '@type': 'ListItem', position: index + 1, ...step })) },
    };
    tags.push(`<script type="application/ld+json">${jsonForScript(content)}</script>`);
  }
  if (origin && page.id === 'about') {
    const about = {
      '@context': 'https://schema.org',
      '@type': 'AboutPage',
      '@id': sitePageUrl(origin, page) + '#page',
      url: sitePageUrl(origin, page),
      name: title,
      description,
      isPartOf: { '@id': origin + '/#website' },
      mainEntity: { ...buildOrganizationJsonLd(origin, legal), description },
      about: { '@id': origin + '/#software', '@type': 'SoftwareApplication', name: 'CasaZen', applicationCategory: 'BusinessApplication' },
    };
    tags.push(`<script type="application/ld+json">${jsonForScript(about)}</script>`);
  }
  if (page.id === 'home') {
    tags.push(`<script type="application/ld+json">${jsonForScript({
      ...buildOrganizationJsonLd(origin, legal),
      knowsAbout: ['Gestione di case vacanze', 'Affitti brevi e lunghi', 'Imposta di soggiorno'],
      description,
      ...(origin ? { mainEntityOfPage: { '@id': sitePageUrl(origin, sitePageById('about')) + '#page' } } : {}),
    })}</script>`);
    if (origin) tags.push(`<script type="application/ld+json">${jsonForScript(buildWebSiteJsonLd(origin))}</script>`);
  }
  if (page.id === 'home' || page.id === 'aiPms') {
    tags.push(`<script type="application/ld+json">${jsonForScript(buildSoftwareApplicationJsonLd(origin, description))}</script>`);
  }
  if (origin && (page.id === 'shortRent' || page.id === 'channels')) {
    const webPage = {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      url: sitePageUrl(origin, page),
      name: title,
      description,
      inLanguage: 'it',
      about: { '@id': `${origin}/#software`, '@type': 'SoftwareApplication', name: 'CasaZen', applicationCategory: 'BusinessApplication' },
    };
    tags.push(`<script type="application/ld+json">${jsonForScript(webPage)}</script>`);
  }
  if (faq?.length) tags.push(`<script type="application/ld+json">${jsonForScript(buildFaqJsonLd(faq))}</script>`);

  return tags.join('\n    ');
}
