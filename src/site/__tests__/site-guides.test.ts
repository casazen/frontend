import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { isManualGuide, prepareGuide, productionGuides } from '../site-guides';
import { buildSiteSitemap, sitePageByPath } from '../site-pages';

describe('public help articles', () => {
  const origin = 'https://site.example.test';
  it('keeps preview, local and unconfigured sites out', () => {
    expect(productionGuides(origin, 'preview')).toEqual([]);
    expect(productionGuides(origin, undefined)).toEqual([]);
    expect(productionGuides(null, 'production')).toEqual([]);
  });
  it('promotes only selected guide pages with one canonical and a matching product link', () => {
    const guides = productionGuides(origin, 'production');
    expect(guides).toHaveLength(5);
    const sitemap = buildSiteSitemap(origin, guides);
    expect(sitemap).not.toContain('cerca.html');
    for (const guide of guides) {
      const html = prepareGuide(readFileSync('public' + guide.path, 'utf8'), guide);
      expect(isManualGuide(guide.path)).toBe(true);
      expect(isManualGuide(guide.path + '?private')).toBe(false);
      expect(html).toContain('data-guide-product');
      expect(html).not.toContain('noindex');
      expect(html).toContain(`rel="canonical" href="${guide.canonical}"`);
      expect(html).toContain(`href="${guide.product}"`);
      expect(sitePageByPath(guide.product)).not.toBeNull();
      expect(sitemap).toContain(`<loc>${guide.canonical}</loc>`);
    }
  });
});
