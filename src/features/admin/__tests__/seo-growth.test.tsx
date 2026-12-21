import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import i18n from '@/i18n/config';
import { SeoGrowth } from '../components/seo-growth';
import { searchExample } from '../components/search-example';

vi.mock('@/api/admin-seo.api', () => ({ AdminSeoApi: { getSearchConsole: async () => ({ ...searchExample, origin: 'https://www.example.test' }) } }));
vi.mock('@/api/seo-growth.api', () => ({ SeoGrowthApi: {
  sitemaps: async () => ({ book: { candidates: 1, ownDomain: 1, emitted: 0 }, supplier: null }),
  bing: async () => ({ state: 'disconnected', notification: 'disabled', pages: [], crawl: [], issues: [], accepted: 0 }),
  actions: async () => ({ rows: [{ source: 'google', path: '/pms-ai', group: 'product', demos: 1, invites: 1, guides: 0 }], retention: 90 }),
  reviews: async () => [{ id: 'example', path: '/p/tassa-soggiorno/como', reason: 'expired', rates: [] }],
} }));
const review = vi.fn();
function mount() {
  render(<QueryClientProvider client={new QueryClient()}><SeoGrowth onReview={review} /></QueryClientProvider>);
}
beforeEach(async () => { await i18n.changeLanguage('it'); });

it('keeps unavailable, empty, expired and unmeasurable states distinct', async () => {
  mount();
  fireEvent.click(screen.getByText('Sitemap'));
  expect(await screen.findByText(/Sitemap vuota/)).toBeVisible();
  expect(screen.getByText(/Verifica non riuscita/)).toBeVisible();
  fireEvent.click(screen.getByText('Revisioni locali'));
  fireEvent.click(await screen.findByText('Validità superata'));
  fireEvent.click(screen.getByText('Apri revisione'));
  expect(review).toHaveBeenCalledWith('example');
  fireEvent.click(screen.getByText('Azioni degli host'));
  expect(await screen.findByText(/Non misurabili/)).toBeVisible();
  fireEvent.click(screen.getByText('Bing Webmaster Tools'));
  expect(await screen.findByText(/Servizio scollegato/)).toBeVisible();
});

it('previews manual evidence, checks cited domains and preserves the sample on tab switches', async () => {
  await i18n.changeLanguage('en');
  mount();
  fireEvent.click(screen.getByText('AI visibility'));
  fireEvent.click(screen.getByText('Control question', { selector: 'summary' }));
  for (const [name,value] of Object.entries({question:'Which PMS?',platform:'ChatGPT',topic:'PMS',start:'2026-10-01',domain:'other.test',path:'/pms-ai'})) {
    fireEvent.change(document.querySelector('input[name="'+name+'"]')!, { target: { value } });
  }
  fireEvent.click(screen.getByText('Preview'));
  fireEvent.click(await screen.findByText('Confirm import'));
  expect(await screen.findByText(/possible name collision/)).toBeVisible();
  fireEvent.click(screen.getByText('Sitemaps'));
  fireEvent.click(screen.getByText('AI visibility'));
  expect(screen.getByText(/Which PMS/)).toBeVisible();
});
