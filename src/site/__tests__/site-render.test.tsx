import { act } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SEO_FEATURED_GUIDES, SEO_FEATURED_TAX_PAGES } from '@/features/public-seo/seo-paths';
import { createSiteI18n } from '../site-i18n';
import { SiteApp } from '../site-app';
import { SITE_PAGES, type SitePageId } from '../site-pages';
import { formatEuro, SITE_PLANS } from '../site-pricing';
import type { SiteLegal } from '../site-config';

const LEGAL: SiteLegal = {
  name: 'Esempio S.r.l.',
  vatId: 'IT01234567890',
  address: 'Via Esempio 1, 22100 Como',
  email: 'info@example.com',
};

function render(page: SitePageId, legal: SiteLegal = LEGAL, lng: 'it' | 'en' = 'it', showLogin = true): string {
  return renderToString(<SiteApp page={page} i18n={createSiteI18n(lng)} legal={legal} year={2026} showLogin={showLogin} />);
}

afterEach(() => {
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

describe('public site render (SEO-VETRINA)', () => {
  it.each(SITE_PAGES.map((page) => page.id))('render_%s_hasOneH1AndNoMissingTranslation', (page) => {
    for (const lng of ['it', 'en'] as const) {
      const html = render(page, LEGAL, lng);
      expect(html.match(/<h1[\s>]/g), `${page} ${lng}`).toHaveLength(1);
      expect(html, `${page} ${lng}`).not.toMatch(/site\.[a-z]+\.[A-Za-z]/);
    }
  });

  it.each(SITE_PAGES.map((page) => page.id))('render_%s_showsTheCompanyDataInTheFooter', (page) => {
    const html = render(page);
    expect(html).toContain('Esempio S.r.l.');
    expect(html).toContain('P.IVA IT01234567890');
    expect(html).toContain('Via Esempio 1, 22100 Como');
  });

  it('render_withoutCompanyData_leavesItOut', () => {
    const html = render('home', { name: null, vatId: null, address: null, email: null });
    expect(html).not.toContain('P.IVA');
    expect(html).toContain('© 2026 CasaZen');
  });

  it.each(['it', 'en'] as const)('links the official profiles in the %s footer', lng => {
    const doc = new DOMParser().parseFromString(render('home', LEGAL, lng), 'text/html');
    const label = lng === 'it' ? 'CasaZen sui social' : 'CasaZen on social media';
    const links = doc.querySelectorAll<HTMLAnchorElement>(`footer nav[aria-label="${label}"] a`);
    expect(Array.from(links, link => [link.textContent, link.href])).toEqual([
      ['Instagram', 'https://www.instagram.com/casazenpms/'],
      ['Facebook', 'https://www.facebook.com/1571781939341242/'],
    ]);
  });

  it.each(['it', 'en'] as const)('render_home_%s_keepsPropertySearchOnTheSeparatePortal', lng => {
    const doc = new DOMParser().parseFromString(render('home', LEGAL, lng), 'text/html');
    expect(doc.querySelector('main h1')?.closest('#gestionale')).not.toBeNull();
    expect(doc.querySelector('main form[role="search"], main a[href="/search"]')).toBeNull();
    expect(doc.querySelector('header .cz-switcher a[href="/search"]')).not.toBeNull();
    expect(doc.querySelector('footer a[href="/search"]')).not.toBeNull();
    expect(doc.querySelector('main #gestionale a[href="#calcolatore"]')).not.toBeNull();
  });

  it.each(SITE_PAGES.filter((page) => page.id !== 'home').map((page) => page.id))('render_%s_linksTheSearchOfHomesInHeaderAndFooter', (page) => {
    expect(render(page).match(/href="\/search"/g)).toHaveLength(2);
  });

  it('render_home_linksTheGuidesTheLoginAndAnInvitationRequestByEmail', () => {
    const html = render('home');
    expect(html).toContain('href="/p/affitti-brevi"');
    expect(html).toContain('href="/login"');
    expect(html).toContain('href="/per-i-fornitori"');
    expect(html).toContain('href="mailto:info@example.com?subject=Richiesta%20di%20invito%20a%20CasaZen"');
    expect(html).toContain('Richiedi un invito');
  });

  it('render_home_linksTheGuidesAndTheTaxPageOfTheComuniPeopleSearchFor', () => {
    for (const [lng, guide, tax] of [
      ['it', 'Affitti brevi a Como', 'Tassa di soggiorno a Como'],
      ['en', 'Short-term rentals in Como', 'Tourist tax in Como'],
    ] as const) {
      const html = render('home', LEGAL, lng);
      expect(html, lng).toContain(`<a href="/p/affitti-brevi/lombardia/como"`);
      expect(html, lng).toContain(guide);
      expect(html, lng).toContain('AI Agents');
      expect(html, lng).toContain(`<a href="/p/tassa-soggiorno/como"`);
      expect(html, lng).toContain(tax);
      for (const page of SEO_FEATURED_GUIDES) expect(html, `${lng} ${page.path}`).toContain(`href="${page.path}"`);
    }
  });

  it('seoFeaturedPages_arePathsOfTheHubOfTheGuidesAndOfTheTaxPages', () => {
    for (const page of SEO_FEATURED_GUIDES) expect(page.path).toMatch(/^\/p\/affitti-brevi\/[a-z-]+\/[a-z-]+$/);
    for (const page of SEO_FEATURED_TAX_PAGES) expect(page.path).toMatch(/^\/p\/tassa-soggiorno\/[a-z-]+$/);
    const paths = [...SEO_FEATURED_GUIDES, ...SEO_FEATURED_TAX_PAGES].map((page) => page.path);
    expect(new Set(paths).size).toBe(paths.length);
  });

  it.each(SITE_PAGES.map((page) => page.id))('render_%s_onTheProductionSiteHasNoWayInToTheApp', (page) => {
    for (const lng of ['it', 'en'] as const) {
      const html = render(page, LEGAL, lng, false);
      expect(html, `${page} ${lng}`).not.toContain('href="/login"');
    }
    expect(render('home', LEGAL, 'it', false)).toContain('href="mailto:info@example.com');
  });

  it.each(SITE_PAGES.map((page) => page.id))('render_%s_hasNoSignupAndNoRegistration', (page) => {
    for (const lng of ['it', 'en'] as const) {
      const html = render(page, LEGAL, lng);
      expect(html, `${page} ${lng}`).not.toMatch(/href="\/(signup|register)/);
      expect(html, `${page} ${lng}`).not.toMatch(/href="\/prezzi/);
    }
  });

  it.each(['home', 'aiPms'] as const)('render_%s_showsThePublicPricesOfEveryPlan', (page) => {
    for (const lng of ['it', 'en'] as const) {
      const doc = new DOMParser().parseFromString(render(page, LEGAL, lng), 'text/html');
      const pricing = doc.querySelector('#prezzi');
      expect(pricing, `${page} ${lng}`).not.toBeNull();
      const text = pricing?.textContent ?? '';
      for (const plan of SITE_PLANS) expect(text, `${page} ${lng} ${plan.id}`).toContain(formatEuro(plan.monthly, lng));
      for (const name of ["Host Base", "Agency Base"]) expect(text, `${page} ${lng}`).toContain(name);
    }
    expect(render(page)).toContain('€\u00a012');
    expect(render(page, LEGAL, 'en')).toContain('€16.90');
  });

  it.each(['it', 'en'] as const)('separates supplier XML plans and monthly SDI quotas in %s', lng => {
    const html = render('suppliers', LEGAL, lng);
    const plans = new DOMParser().parseFromString(html, 'text/html').querySelectorAll('#piani-fornitori li');
    expect(plans).toHaveLength(4);
    for (const [index, price] of [0, 6.9, 12.9, 18.9].entries()) {
      expect(plans[index].textContent).toContain(formatEuro(price, lng));
      if (index > 0) expect(plans[index].textContent).toContain(formatEuro(price + 9, lng));
      expect(plans[index].textContent).toContain(['Free', 'Smart', 'Business', 'Pro'][index]);
      expect(plans[index].textContent).toContain(['XML', 'XML', '20', '50'][index]);
    }
    expect(html).not.toContain(formatEuro(16.9, lng));
  });

  it.each(SITE_PAGES.filter((page) => !['home', 'aiPms', 'features', 'suppliers'].includes(page.id)).map((page) => page.id))('render_%s_showsNoPrices', (page) => {
    for (const lng of ['it', 'en'] as const) {
      expect(render(page, LEGAL, lng), `${page} ${lng}`).not.toMatch(/€|\bStarter\b|\bScale\b/);
    }
  });

  it.each(['it', 'en'] as const)('render_home_%s_showsTheStartingPriceAndLinksTheModulesBeforeThePlanComparison', (lng) => {
    const doc = new DOMParser().parseFromString(render('home', LEGAL, lng), 'text/html');
    const hero = doc.querySelector('[data-cz-hero]')!;
    expect(hero.textContent).toContain(formatEuro(12, lng));
    expect(hero.textContent).toContain(formatEuro(4, lng));
    expect(hero.textContent).toContain(lng === 'it' ? '+ IVA' : '+ VAT');
    expect(hero.querySelector('a[href="#prezzi"]')).not.toBeNull();
    expect(hero.querySelector('a[href="#moduli"]')).not.toBeNull();
    expect(hero.querySelector('img[fetchpriority="high"]')?.getAttribute('src')).toBe('/site/ai-core.webp');
    expect(doc.querySelector('main a[href="/pms-ai"]')).not.toBeNull();
    expect(doc.querySelector('header a[href="/pms-ai"]')?.textContent).toBe(lng === 'it' ? 'AI e automazioni' : 'AI and automation');
    expect(doc.querySelector('header a[href="/#prezzi"]')).not.toBeNull();
    expect(doc.querySelector('footer a[href="/pms-ai"]')).not.toBeNull();
  });

  it.each(['it', 'en'] as const)('render_home_%s_connectsTheAiMapAndAllModulesToTheirDetails', lng => {
    const parse = (page: SitePageId) => new DOMParser().parseFromString(render(page, LEGAL, lng), 'text/html');
    const home = parse('home');
    const features = parse('features');
    const modules = Array.from(home.querySelectorAll<HTMLAnchorElement>('#moduli li a'));
    const destinations = new Set(modules.map(link => link.hash));
    expect(destinations.size).toBe(16);
    for (const link of modules) {
      expect(link.pathname).toBe('/funzionalita');
      const detail = features.querySelector(link.hash);
      expect(detail?.querySelector('h2')?.textContent).toBe(link.querySelector('strong')?.textContent);
      expect(detail?.querySelector('.cz-module-plan')?.textContent?.trim()).toBeTruthy();
    }
    const plans = { ai: 9, pms: 12, channels: 14, booking: 12 };
    for (const [module, amount] of Object.entries(plans)) {
      expect(features.querySelector(`#${module} .cz-module-plan`)?.textContent).toContain(formatEuro(amount, lng));
    }
    expect(home.querySelectorAll('dialog .cz-automation li')).toHaveLength(3);
    const map = Array.from(home.querySelectorAll<HTMLAnchorElement>('.cz-module-map a'), link => link.hash);
    expect(map).toEqual(['#ai', '#pms', '#channels', '#booking', '#inbox', '#checkin', '#revenue']);
    expect(map.every(id => destinations.has(id))).toBe(true);
    expect(home.querySelector('.cz-overview-price')?.textContent).toMatch(/AI.*Host.*Agency/);
  });

  it('render_aiPms_answersWhatAnAiPmsIsWithThePriceOfTheCheapestPlan', () => {
    for (const lng of ['it', 'en'] as const) {
      const doc = new DOMParser().parseFromString(render('aiPms', LEGAL, lng), 'text/html');
      expect(doc.querySelector('h1')?.textContent, lng).toMatch(lng === 'it' ? /^PMS AI per affitti brevi e lunghi$/ : /^AI PMS for short and long-term rentals$/);
      const answers = Array.from(doc.querySelectorAll('details p'), (node) => node.textContent ?? '');
      expect(answers.some((answer) => answer.includes(formatEuro(12, lng))), lng).toBe(true);
      expect(answers.join(' '), lng).not.toContain('{{');
    }
  });

  it('render_home_hasItsBandsInTheOrderOfThePage', () => {
    for (const lng of ['it', 'en'] as const) {
      const doc = new DOMParser().parseFromString(render('home', LEGAL, lng), 'text/html');
      const bands = [
        doc.querySelector('main #gestionale[data-cz-hero]'),
        doc.querySelector('main #integrazioni'),
        doc.querySelector('main #moduli'),
        doc.querySelector('main #prezzi'),
        doc.querySelector('main .cz-prism-band'),
        doc.querySelector('main #guide-comuni-title'),
        doc.querySelector('main #invito'),
      ];
      bands.forEach((band, index) => expect(band, `${lng} band ${index}`).not.toBeNull());
      for (let index = 1; index < bands.length; index += 1) {
        const order = bands[index - 1]!.compareDocumentPosition(bands[index]!);
        expect(order & Node.DOCUMENT_POSITION_FOLLOWING, `${lng} band ${index}`).toBeTruthy();
      }
      expect(doc.querySelector('#come-funziona'), lng).toBeNull();
      expect(doc.querySelector('#guide-comuni-title')?.closest('details'), lng).toBeNull();
      expect(doc.querySelectorAll('#guide li a'), lng).toHaveLength(6);
      expect(doc.querySelector('aside.cz-reach-bar'), lng).toBeNull();
    }
  });

  it.each(SITE_PAGES.map((page) => page.id))('render_%s_hasNoDuplicateId', (page) => {
    for (const lng of ['it', 'en'] as const) {
      const doc = new DOMParser().parseFromString(render(page, LEGAL, lng), 'text/html');
      const ids = Array.from(doc.querySelectorAll('[id]'), (node) => node.id);
      expect(ids.filter((id, index) => ids.indexOf(id) !== index), `${page} ${lng}`).toEqual([]);
    }
  });

  it.each(['it', 'en'] as const)('render_aiPms_linksTheAgencyExampleAndOffersVoluntaryFeedbackIn_%s', (lng) => {
    const doc = new DOMParser().parseFromString(render('aiPms', LEGAL, lng), 'text/html');
    const example = doc.getElementById('esempio-agenzia');
    expect(example?.textContent).toContain(lng === 'it' ? 'dati di prova' : 'sample data');
    expect(example?.textContent).toContain('255');
    const features = new DOMParser().parseFromString(render('features', LEGAL, lng), 'text/html');
    for (const id of ['operations', 'owners']) {
      expect(example?.querySelector(`a[href="/funzionalita#${id}"]`)).not.toBeNull();
      expect(features.getElementById(id)).not.toBeNull();
    }
    const feedback = doc.querySelector('#esperienza a')?.getAttribute('href');
    const subject = lng === 'it' ? 'La mia esperienza con CasaZen PMS' : 'My experience with CasaZen PMS';
    expect(feedback).toBe(`mailto:${LEGAL.email}?subject=${encodeURIComponent(subject)}`);
    expect(doc.getElementById('esperienza')?.textContent).toContain(lng === 'it' ? 'consenso' : 'permission');
    expect(render('aiPms', { ...LEGAL, email: null }, lng)).not.toContain('id="esperienza"');
  });

  it('render_aiPms_keepsDeepLinksAndTenQuestionsWithoutAnotherStickyMenu', () => {
    for (const lng of ['it', 'en'] as const) {
      const doc = new DOMParser().parseFromString(render('aiPms', LEGAL, lng), 'text/html');
      expect(doc.querySelector('main > nav'), lng).toBeNull();
      for (const id of ['cosa-e', 'prova', 'automazioni', 'differenze', 'limiti', 'prezzi', 'domande', 'confronto', 'calcolatore']) {
        expect(doc.getElementById(id), `${lng} #${id}`).not.toBeNull();
      }
      expect(doc.querySelectorAll('#domande details'), lng).toHaveLength(10);
      expect(doc.querySelectorAll('#automazioni h3[id^="ai-"]'), lng).toHaveLength(12);
      expect(doc.querySelector('main .cz-pillar-hero'), lng).not.toBeNull();
      expect(doc.querySelector('aside.cz-reach-bar'), lng).toBeNull();
    }
  });

  it('render_withoutAContactAddress_saysTheAccessIsByInvitationAndShowsNoMailto', () => {
    const html = render('home', { ...LEGAL, email: null });
    expect(html).not.toContain('mailto:');
    expect(html).toContain("l&#x27;accesso è solo su invito");
  });

  it('opens independent, read-only rental examples from the normal public build', () => {
    const home = render('home');
    expect(home).toContain('href="/affitti-brevi#demo"');
    expect(home).toContain('href="/affitti-lunghi#demo"');
    for (const [page, detail, expectedFigures] of [
      ['shortRent', 'Piet Jansen', ['2', '2']],
      ['longRent', 'Casa dei Tigli', ['850 EUR', '0']],
    ] as const) {
      const doc = new DOMParser().parseFromString(render(page), 'text/html');
      const sample = doc.querySelector('#demo details');
      const figures = Array.from(doc.querySelectorAll('#demo > div dl dd'), value => value.textContent?.replace(/\s+/g, ' '));
      expect(figures).toEqual(expectedFigures);
      expect(sample?.querySelectorAll('time[datetime]')).toHaveLength(2);
      expect(sample?.querySelector('summary')?.textContent).toContain(detail);
      expect(sample?.querySelector('a')?.getAttribute('href')).toMatch(/^mailto:info@example.com/);
      expect(sample?.querySelector('a[href^="/app/"]')).toBeNull();
    }
  });

  it('offers a referral draft and an existing invitation without collecting or forwarding an invitation in a query', () => {
    const doc = new DOMParser().parseFromString(render('shortRent', { ...LEGAL, email: null }), 'text/html');
    const sample = doc.querySelector('#demo details');
    expect(sample?.querySelector('a')?.getAttribute('href')).toMatch(/^mailto:\?subject=/);
    const input = sample?.querySelector('input[type=url]');
    expect(input).toBeTruthy();
    expect(input?.hasAttribute('name')).toBe(false);
  });

  it('render_suppliers_offersAnInvitationNotARegistration', () => {
    const html = render('suppliers');
    expect(html).toContain('Richiedi un invito');
    expect(html).not.toContain('Registrati come fornitore');
  });

  it.each(['home', 'aiPms'] as const)('hydrate_%s_withEnglishStored_switchesLanguageOnlyAfterHydration', async (page) => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const container = document.createElement('div');
    container.innerHTML = render(page);
    document.body.appendChild(container);

    const actEnvironment = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
    const previousActEnvironment = actEnvironment.IS_REACT_ACT_ENVIRONMENT;
    actEnvironment.IS_REACT_ACT_ENVIRONMENT = true;

    const recoverable = vi.fn();
    try {
      await act(async () => {
        hydrateRoot(container, <SiteApp page={page} i18n={createSiteI18n('it')} legal={LEGAL} year={2026} locale="en" />, {
          onRecoverableError: recoverable,
        });
      });
    } finally {
      actEnvironment.IS_REACT_ACT_ENVIRONMENT = previousActEnvironment;
      document.documentElement.lang = 'it';
    }

    expect(recoverable).not.toHaveBeenCalled();
    expect(errors).not.toHaveBeenCalled();
    expect(container.querySelector('h1')?.textContent).toContain(page === 'home' ? 'CasaZen, the PMS for holiday homes.' : 'AI PMS for short and long-term rentals');
  });

  it.each(SITE_PAGES.map((page) => page.id))('hydrate_%s_matchesTheStaticHtml', async (page) => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const container = document.createElement('div');
    container.innerHTML = render(page);
    document.body.appendChild(container);

    const actEnvironment = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
    const previousActEnvironment = actEnvironment.IS_REACT_ACT_ENVIRONMENT;
    actEnvironment.IS_REACT_ACT_ENVIRONMENT = true;

    const recoverable = vi.fn();
    try {
      await act(async () => {
        hydrateRoot(container, <SiteApp page={page} i18n={createSiteI18n('it')} legal={LEGAL} year={2026} />, {
          onRecoverableError: recoverable,
        });
      });
    } finally {
      actEnvironment.IS_REACT_ACT_ENVIRONMENT = previousActEnvironment;
    }

    expect(recoverable).not.toHaveBeenCalled();
    expect(errors).not.toHaveBeenCalled();
  });
});

it.each(['it', 'en'] as const)('links the destination guides and municipal calculators in %s', lng => {
  for (const id of ['home', 'lake', 'destinations'] as const) {
    const doc = new DOMParser().parseFromString(render(id, LEGAL, lng), 'text/html');
    const main = doc.querySelector('main')!;
    if (id !== 'lake') expect(main.querySelector('a[href="/lago-di-como"]')).toBeTruthy();
    if (id !== 'destinations') expect(main.querySelector('a[href="/destinazioni"]')).toBeTruthy();
    expect(main.querySelector('a[href="/p/tassa-soggiorno/como"]')).toBeTruthy();
    if (id === 'home') expect(main.querySelector('h1')?.textContent).toContain('CasaZen');
  }
});

it.each(['it', 'en'] as const)('renders Lugano arrival guidance in %s with public transport sources', lng => {
  const doc = new DOMParser().parseFromString(render('lugano', LEGAL, lng), 'text/html');
  expect(doc.querySelector('a[href="#arrivo"]')).not.toBeNull();
  const section = doc.querySelector('#arrivo');
  for (const value of ['05:00', '00:15', '92', 'Bertaccio', 'Castagnola', 'Lugano Region', 'Piazza Cioccaro']) {
    expect(section?.textContent).toContain(value);
  }
  expect(section?.querySelectorAll('a[href^="https://www.tplsa.ch/"]')).toHaveLength(2);
  expect(render('bellinzona', LEGAL, lng)).not.toContain('Bertaccio');
});
