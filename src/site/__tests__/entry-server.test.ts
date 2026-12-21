import { describe, expect, it } from 'vitest';
import { renderSitePages } from '../entry-server';
import { formatEuro, LOWEST_MONTHLY_PRICE } from '../site-pricing';

describe('site entry server', () => {
  it('renderSitePages_aiPmsDescription_quotesTheCheapestPlanOfTheCatalog', () => {
    const page = renderSitePages(2026).find((rendered) => rendered.page.id === 'aiPms');
    const description = page?.head.match(/<meta name="description" content="([^"]*)"/)?.[1];

    expect(description).toContain(`piani da ${formatEuro(LOWEST_MONTHLY_PRICE, 'it')} al mese`);
    expect(page?.head).not.toContain('{{price}}');
  });
});
