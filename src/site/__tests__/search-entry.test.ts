import { describe, expect, it } from 'vitest';
import { renderSearchEntry } from '../search-entry';
import copy from '@/i18n/locales/it.json';

describe('search entry', () => {
  it('keeps the application while exposing a single canonical, a heading and traveller guidance', () => {
    const doc = new DOMParser().parseFromString(renderSearchEntry(
      '<title>CasaZen</title><div id="root"></div><script src="/app.js"></script>', copy, 'https://example.test/',
    ), 'text/html');
    expect(doc.title).toBe(copy.platformSearch.seo.title);
    expect(doc.querySelectorAll('h1')).toHaveLength(1);
    expect(doc.querySelector('link[rel=canonical]')?.getAttribute('href')).toBe('https://example.test/search');
    expect(doc.body.textContent).toContain(copy.publicSeo.reader.planText);
    expect(doc.querySelector('a[href="/lago-di-como"]')).toBeTruthy();
    expect(doc.querySelector('a[href="/destinazioni"]')).toBeTruthy();
    expect(doc.querySelector('script')?.getAttribute('src')).toBe('/app.js');
  });
});
