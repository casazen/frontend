import { renderToStaticMarkup } from 'react-dom/server';
import { I18nextProvider } from 'react-i18next';
import { describe, expect, it } from 'vitest';
import { PricingSection } from '../components/ai-sections';
import { createSiteI18n, type SiteLocale } from '../site-i18n';
import { AGENCY_BANDS, AGENCY_MINIMUM_MONTHLY, AGENCY_QUOTE_FROM, formatEuro, SITE_PLANS } from '../site-pricing';

function renderPricing(locale: SiteLocale, email: string | null) {
  const html = renderToStaticMarkup(
    <I18nextProvider i18n={createSiteI18n(locale)}>
      <PricingSection legal={{ name: null, address: null, vatId: null, email }} />
    </I18nextProvider>,
  );
  return new DOMParser().parseFromString(html, 'text/html');
}

describe('PricingSection', () => {
  it.each(['it', 'en'] as const)('shows fixed prices separately from the Agency minimum and unit rates in %s', (locale) => {
    const doc = renderPricing(locale, 'info@example.com');
    const cards = doc.querySelectorAll('.cz-plans > li');
    const fixed = SITE_PLANS.filter((plan) => plan.id !== 'agency');
    expect(cards).toHaveLength(fixed.length);
    fixed.forEach((plan, index) => {
      expect(cards[index].textContent).toContain(formatEuro(plan.monthly, locale));
      expect(cards[index].querySelector('details')).toBeNull();
    });
    const supplements = [...doc.querySelectorAll('.cz-plan .cz-extras'), doc.querySelector('.cz-agency .cz-extras')!];
    expect(supplements.map(section => section.querySelectorAll('li').length)).toEqual([2, 6, 4, 4]);
    for (const fee of [9, 12, 21, 50]) expect(supplements[0].textContent).toContain(formatEuro(fee, locale));
    expect(supplements[1].textContent).toContain(formatEuro(19, locale));
    expect(supplements[1].textContent).toContain(formatEuro(4, locale));
    expect(supplements[2].textContent).not.toContain('Channel Manager');
    expect(supplements[3].textContent).toContain(formatEuro(3.3, locale));
    const details = doc.querySelector('dl')!.closest('details')!;
    expect(details.querySelector('summary')?.textContent).toContain(formatEuro(AGENCY_MINIMUM_MONTHLY, locale));
    for (const [index, band] of AGENCY_BANDS.entries()) {
      const row = details.querySelectorAll('dl > div')[index + 1];
      expect(row.querySelector('dt')?.textContent).toContain(`${band.from}–${band.to}`);
      expect(row.querySelector('dd')?.textContent).toContain(formatEuro(band.monthly, locale));
    }
    expect(details.querySelector('dl > div:last-child dt')?.textContent).toContain(String(AGENCY_QUOTE_FROM));
    expect(doc.body.textContent).not.toContain('{{');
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
