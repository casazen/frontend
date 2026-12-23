import { describe, expect, it } from 'vitest';
import { buildFaqJsonLd, buildOrganizationJsonLd, buildSiteHead, buildSoftwareApplicationJsonLd, buildWebSiteJsonLd } from '../site-head';
import { createSiteI18n } from '../site-i18n';
import { aiPmsFaq } from '../site-faq';
import { sitePageById } from '../site-pages';
import type { SiteLegal } from '../site-config';

const PROFILE_URLS = [
   'https://www.instagram.com/casazenpms/',
  'https://www.linkedin.com/company/casazenpms/',
  'https://www.facebook.com/1571781939341242/',
];
const NO_LEGAL: SiteLegal = { name: null, vatId: null, address: null, email: null };
const LEGAL: SiteLegal = {
  name: 'Esempio S.r.l.',
  vatId: 'IT01234567890',
  address: 'Via Esempio 1, 22100 Como',
  email: 'info@example.com',
};

describe('buildSiteHead (SEO-VETRINA)', () => {
  it('buildSiteHead_withPublicOrigin_writesCanonicalHreflangAndOgUrlOnThePublicPath', () => {
    const head = buildSiteHead({
      page: sitePageById('features'),
      title: 'Funzionalità | CasaZen',
      description: 'Descrizione',
      origin: 'https://site.example.test',
      legal: NO_LEGAL,
    });
    expect(head).toContain('<title>Funzionalità | CasaZen</title>');
    expect(head).toContain('<meta name="description" content="Descrizione" />');
    expect(head).toContain('<link rel="canonical" href="https://site.example.test/funzionalita" />');
    expect(head).toContain('<link rel="alternate" hreflang="it" href="https://site.example.test/funzionalita" />');
    expect(head).toContain('<link rel="alternate" hreflang="x-default" href="https://site.example.test/funzionalita" />');
    expect(head).toContain('<meta property="og:url" content="https://site.example.test/funzionalita" />');
    expect(head).not.toContain('application/ld+json');
  });

  it('buildSiteHead_homeWithPublicOrigin_declaresTheSearchOfHomesAsTheSearchOfTheSite', () => {
    const head = buildSiteHead({ page: sitePageById('home'), title: 'T', description: 'D', origin: 'https://site.example.test', legal: NO_LEGAL });

    expect(head.match(/application\/ld\+json/g)).toHaveLength(3);
    expect(head).toContain('"@type":"SoftwareApplication"');
    expect(head).toContain('"urlTemplate":"https://site.example.test/search?where={search_term_string}"');
    expect(buildWebSiteJsonLd('https://site.example.test')).toMatchObject({
      '@type': 'WebSite',
      url: 'https://site.example.test/',
      potentialAction: { '@type': 'SearchAction', 'query-input': 'required name=search_term_string' },
    });
  });

  it('links the vacation rental page to the same software and publisher as the home page', () => {
    const origin = 'https://site.example.test';
    const software = buildSoftwareApplicationJsonLd(origin, 'D');
    expect(software['@id']).toBe(`${origin}/#software`);
    expect(software.publisher).toMatchObject({ '@id': buildOrganizationJsonLd(origin, LEGAL)['@id'] });
    expect(buildWebSiteJsonLd(origin).about).toEqual({ '@id': software['@id'] });
    const input = { page: sitePageById('shortRent'), title: 'T', description: 'D', legal: LEGAL };
    const head = buildSiteHead({ ...input, origin });
    expect(head).toContain('"about":{"@id":"https://site.example.test/#software"');
    expect(head).toContain('"url":"https://site.example.test/affitti-brevi"');
    expect(buildSiteHead({ ...input, origin: null })).not.toContain('#software');
  });

  it('buildSiteHead_withoutPublicOrigin_hasNoCanonical', () => {
    const head = buildSiteHead({ page: sitePageById('home'), title: 'T', description: 'D', origin: null, legal: NO_LEGAL });
    expect(head).not.toContain('rel="canonical"');
    expect(head).not.toContain('hreflang');
    expect(head).not.toContain('og:url');
  });

  it('buildSiteHead_escapesTextAndKeepsTheJsonLdInsideItsScript', () => {
    const head = buildSiteHead({
      page: sitePageById('home'),
      title: 'A & B <x>',
      description: '"quoted"',
      origin: null,
      legal: { ...NO_LEGAL, name: 'Evil</script><script>alert(1)</script>' },
    });
    expect(head).toContain('<title>A &amp; B &lt;x&gt;</title>');
    expect(head).toContain('content="&quot;quoted&quot;"');
    expect(head).not.toContain('</script><script>');
    expect(head.match(/<\/script>/g)).toHaveLength(2);
  });

  it('buildOrganizationJsonLd_holderWithoutPartitaIva_isNotDeclaredAsALegalEntity', () => {
    expect(buildOrganizationJsonLd('https://site.example.test', { ...NO_LEGAL, name: 'Mario Rossi', email: 'info@example.com' })).toEqual({
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: 'CasaZen',
      sameAs: PROFILE_URLS,
      url: 'https://site.example.test/',
      '@id': 'https://site.example.test/#organization',
      logo: 'https://site.example.test/icon-512.png',
      email: 'info@example.com',
    });
  });

  it('buildOrganizationJsonLd_containsOnlyConfiguredCompanyData', () => {
    expect(buildOrganizationJsonLd(null, NO_LEGAL)).toEqual({
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: 'CasaZen',
      sameAs: PROFILE_URLS,
    });
    expect(buildOrganizationJsonLd('https://site.example.test', LEGAL)).toEqual({
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: 'CasaZen',
      sameAs: PROFILE_URLS,
      url: 'https://site.example.test/',
      '@id': 'https://site.example.test/#organization',
      logo: 'https://site.example.test/icon-512.png',
      legalName: 'Esempio S.r.l.',
      vatID: 'IT01234567890',
      address: 'Via Esempio 1, 22100 Como',
      email: 'info@example.com',
    });
  });

  it('buildSiteHead_pmsAi_declaresTheSoftwareWithItsPricesAndTheQuestionsOfThePage', () => {
    const faq = [{ question: "Che cos'è un PMS AI?", answer: 'Un gestionale <con> AI.' }];
    const head = buildSiteHead({ page: sitePageById('aiPms'), title: 'T', description: 'D', origin: 'https://site.example.test', legal: NO_LEGAL, faq });

    expect(head.match(/application\/ld\+json/g)).toHaveLength(2);
    expect(head).toContain('<link rel="canonical" href="https://site.example.test/pms-ai" />');
    expect(head).not.toContain('<con>');
    expect(buildFaqJsonLd(faq)).toEqual({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: [{ '@type': 'Question', name: "Che cos'è un PMS AI?", acceptedAnswer: { '@type': 'Answer', text: 'Un gestionale <con> AI.' } }],
    });
    expect(buildSoftwareApplicationJsonLd('https://site.example.test', 'D')).toMatchObject({
      '@type': 'SoftwareApplication',
      name: 'CasaZen',
      url: 'https://site.example.test/',
      description: 'D',
      offers: {
        '@type': 'AggregateOffer',
        priceCurrency: 'EUR',
        lowPrice: 12,
        highPrice: 14,
        offerCount: 2,
        priceSpecification: { '@type': 'UnitPriceSpecification', valueAddedTaxIncluded: false, unitText: 'MONTH' },
      },
    });
    expect(buildSoftwareApplicationJsonLd(null, 'D')).not.toHaveProperty('url');
    expect(Object.keys(buildSoftwareApplicationJsonLd(null, 'D'))).not.toEqual(expect.arrayContaining(['aggregateRating']));
    expect(buildSoftwareApplicationJsonLd(null, 'D')).not.toHaveProperty('review');
  });

  it('aiPmsFaq_declaresTenQuestionsWithTheirAnswersInBothLanguages', () => {
    for (const lng of ['it', 'en'] as const) {
      const i18n = createSiteI18n(lng);
      const faq = aiPmsFaq(i18n.t, i18n.language);
      expect(faq, lng).toHaveLength(10);
      for (const item of faq) {
        expect(item.question, lng).not.toMatch(/^site\./);
        expect(item.answer, lng).not.toMatch(/^site\.|\{\{/);
      }
      const head = buildSiteHead({ page: sitePageById('aiPms'), title: 'T', description: 'D', origin: null, legal: NO_LEGAL, faq });
      expect(head.match(/"@type":"Question"/g), lng).toHaveLength(10);
    }
  });
});

it('links the company profile to the existing software and website and verified social profiles', () => {
  const origin = 'https://www.example.test';
  const page = sitePageById('about');
  const head = buildSiteHead({ page, title: 'CasaZen', description: 'PMS', origin, legal: NO_LEGAL });
  expect(head).toContain('"@type":"AboutPage"');
  expect(head).toContain('"@id":"https://www.example.test/#organization"');
  expect(head).toContain('"@id":"https://www.example.test/#software"');
  expect(head).toContain('"@id":"https://www.example.test/#website"');
  expect(head).toContain('"sameAs":' + JSON.stringify(PROFILE_URLS));
  expect(buildWebSiteJsonLd(origin).alternateName).toBe('example.test');
});

it.each(['destinations', 'lake'] as const)('connects the %s guide to the publisher and the correct place', id => {
  const origin = 'https://site.example.test';
  const input = { page: sitePageById(id), title: 'A < B', description: 'D', origin, legal: NO_LEGAL };
  const head = buildSiteHead(input);
  const guide = JSON.parse(head.split('application/ld+json">')[1].split('</script>')[0]);
  expect(guide.publisher['@id']).toBe(origin + '/#organization');
  expect(guide.about.name).toBe(id === 'lake' ? 'Lago di Como' : 'Italia');
  expect(guide.breadcrumb.itemListElement.map((step: { item: string }) => step.item)).toEqual(
    [origin + '/', origin + '/destinazioni', ...(id === 'lake' ? [origin + '/lago-di-como'] : [])],
  );
  expect(head).not.toContain('VacationRental');
  expect(buildSiteHead({ ...input, origin: null })).not.toContain('application/ld+json');
});

it.each(['ticino', 'lugano', 'locarno', 'bellinzona', 'ticinoTax', 'hostTools'] as const)('marks %s as an editorial page without invented inventory', id => {
  const origin = 'https://site.example.test';
  const page = sitePageById(id);
  const args = { page, title: 'Test', description: 'D', origin, legal: NO_LEGAL };
  const head = buildSiteHead(args);
  const data = JSON.parse(head.split('application/ld+json">')[1].split('</script>')[0]);
  expect(data.breadcrumb.itemListElement.at(-1).item).toBe(origin + page.path);
  expect(data.publisher['@id']).toBe(origin + '/#organization');
  if (id !== 'hostTools') expect(JSON.stringify(data.spatialCoverage)).toContain('Svizzera');
  expect(head).not.toContain('VacationRental');
  expect(buildSiteHead({ ...args, origin: null })).not.toContain('application/ld+json');
});
