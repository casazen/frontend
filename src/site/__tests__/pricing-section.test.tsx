import { renderToStaticMarkup } from 'react-dom/server';
import { I18nextProvider } from 'react-i18next';
import { describe, expect, it } from 'vitest';
import { PricingSection } from '../components/ai-sections';
import { createSiteI18n, type SiteLocale } from '../site-i18n';
import { formatEuro, SITE_PLANS } from '../site-pricing';

function renderPricing(locale: SiteLocale, email: string | null) {
  const html = renderToStaticMarkup(
    <I18nextProvider i18n={createSiteI18n(locale)}>
      <PricingSection legal={{ name: null, address: null, vatId: null, email }} />
    </I18nextProvider>,
  );
  return new DOMParser().parseFromString(html, 'text/html');
}

describe('PricingSection', () => {
  it.each(['it', 'en'] as const)('renders both Base offers and their optional modules in %s', locale => {
    const doc = renderPricing(locale, null);
    const text = doc.body.textContent;
    expect(text).not.toMatch(/Starter|Scale|\bPro\b|{{|site\./);
    expect(doc.querySelectorAll('.cz-agency')).toHaveLength(2);
    for (const n of [12, 14, 4, 9, 16.9, 3, 12.9, 165.9, 37.9]) expect(text).toContain(formatEuro(n, locale));
  });

  it.each(['it', 'en'] as const)('identifies the requested plan only for configured invitation links in %s', (locale) => {
    const doc = renderPricing(locale, 'info@example.com');
    const invites = doc.querySelectorAll('a[href^="mailto:info@example.com"]');
    expect(invites).toHaveLength(SITE_PLANS.length);
    for (const link of invites) {
      const plan = link.closest('.cz-plan, .cz-agency')!.querySelector('h3')!.textContent!;
      expect(link.getAttribute('aria-label')).toContain(plan);
      expect(new URL(link.getAttribute('href')!).searchParams.get('subject')).toContain(plan);
    }
    expect(renderPricing(locale, null).querySelector('a[href^="mailto:"]')).toBeNull();
  });
});
