import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { isTrackedManualGuide, prepareGuide, productionGuides } from '../site-guides';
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
    expect(guides).toHaveLength(17);
    expect(new Set(guides.map(g => g.canonical)).size).toBe(guides.length);
    expect(guides.filter(g => g.tracked)).toHaveLength(5);
    expect(guides).toContainEqual(expect.objectContaining({ path: '/guida/vetrina-fornitore.html', product: '/per-i-fornitori', tracked: false }));
    expect(guides).toContainEqual(expect.objectContaining({ path: '/guida/contratti.html', product: '/affitti-lunghi' }));
    const sitemap = buildSiteSitemap(origin, guides);
    expect(sitemap).not.toContain('cerca.html');
    for (const guide of guides) {
      const html = prepareGuide(readFileSync('public' + guide.path, 'utf8'), guide);
      expect(isTrackedManualGuide(guide.path)).toBe(guide.tracked);
      expect(html.match(/<h1[ >]/g)).toHaveLength(1);
      expect(html.match(/rel="canonical"/g)).toHaveLength(1);
      expect(html).toMatch(/<meta name="description" content="[^"]+"/);
      expect(isTrackedManualGuide(guide.path + '?private')).toBe(false);
      expect(html).toContain('data-guide-product');
      expect(html).not.toContain('noindex');
      expect(html).toContain(`rel="canonical" href="${guide.canonical}"`);
      expect(html).toContain(`href="${guide.product}"`);
      expect(sitePageByPath(guide.product)).not.toBeNull();
      expect(sitemap).toContain(`<loc>${guide.canonical}</loc>`);
    }
  });
});
