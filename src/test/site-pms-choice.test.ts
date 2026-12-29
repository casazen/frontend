// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { aiPmsFaq } from '../site/site-faq';
import { buildSiteHead, buildWebSiteJsonLd } from '../site/site-head';
import { createSiteI18n } from '../site/site-i18n';
import { sitePageById } from '../site/site-pages';
import { EXTRA_HOME, formatEuro, LOWEST_MONTHLY_PRICE, MODULES, SITE_PLANS } from '../site/site-pricing';

const origin = 'https://pms.example.test';

describe('CasaZen PMS', () => {
  it.each(['it', 'en'] as const)('uses the public rates in visible and structured examples (%s)', (language) => {
    const i18n = createSiteI18n(language);
    const t = i18n.t;
    const faq = aiPmsFaq(t, language);
    const title = t('site.meta.aiPms.title');
    const head = buildSiteHead({
      page: sitePageById('aiPms'), origin, title,
      description: t('site.meta.aiPms.description', { price: formatEuro(LOWEST_MONTHLY_PRICE, language) }),
      legal: { name: null, vatId: null, address: null, email: null }, faq,
    });
    const host = SITE_PLANS[1].monthly + 2 * EXTRA_HOME;
    const agency = SITE_PLANS[0].monthly * 10;
    const ai = MODULES.ai.monthly;

    expect(title).toContain('CasaZen PMS');
    expect(faq[5].answer).toContain(formatEuro(host, language));
    expect(faq[5].answer).toContain(formatEuro(host + ai, language));
    expect(faq[6].answer).toContain(formatEuro(agency, language));
    expect(faq[6].answer).toContain(formatEuro(agency + ai, language));
    for (const answer of [faq[5].answer, faq[6].answer]) {
      expect(answer).toContain(formatEuro(ai, language));
      expect(head).toContain(JSON.stringify(answer));
    }
    expect(head).not.toContain('{{');
  });

  it('links to the product pages in the website inventory', () => {
    const website = buildWebSiteJsonLd(origin);
    for (const id of ['aiPms', 'shortRent', 'channels', 'longRent', 'features'] as const) {
      expect(website.hasPart).toContainEqual(expect.objectContaining({ url: origin + sitePageById(id).path }));
    }
  });
});
