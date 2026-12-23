import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import i18n from '@/i18n/config';
import { AdminSeoApi } from '@/api/admin-seo.api';
import { SearchVisibility } from '../components/search-visibility';
import { searchExample } from '../components/search-example';

vi.mock('@/api/admin-seo.api', () => ({ AdminSeoApi: { getSearchConsole: vi.fn() } }));
const get = vi.mocked(AdminSeoApi.getSearchConsole);
function mount() {
  render(<QueryClientProvider client={new QueryClient()}><SearchVisibility /></QueryClientProvider>);
}

describe('SearchVisibility', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
    get.mockReset().mockResolvedValue(searchExample);
  });

  it('keeps samples separate from disconnected data', async () => {
    get.mockResolvedValue({ ...searchExample, pages: [], windows: [], updatedAt: null, state: 'disconnected' });
    mount();
    fireEvent.click(await screen.findByText('Mostra esempio'));
    expect(screen.getByText(/Dati di esempio/)).toBeVisible();
    expect(screen.queryByText('Apri pagina')).toBeNull();
    fireEvent.click(screen.getByText('Chiudi esempio'));
    expect(screen.queryByText('/pms-ai')).toBeNull();
  });

  it('combines filters, preserves inventory totals and separates missing clicks from zero', async () => {
    mount();
    await screen.findByText('/affitti-brevi');
    const change = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
    fireEvent.click(screen.getByTestId('seo-visibility-filters-button'));
    change(/^Gruppo/, 'tax');
    change(/^Comune/, 'Como');
    change(/^Stato Google/, 'crawled');
    change(/^URL o comune/, 'CÒMO');
    expect(screen.queryByText('/pms-ai')).toBeNull();
    expect(screen.getByText('1 / 3')).toBeVisible();
    const row = screen.getByText('/p/tassa-soggiorno/como');
    fireEvent.click(row);
    expect(within(row.closest('details')!).getByText('0')).toBeVisible();
    change(/^Ricerche/, 'software');
    expect(screen.getByText('280')).toBeVisible();
    change(/^Mercato/, 'all');
    expect(screen.getByText('560')).toBeVisible();
    change(/^URL o comune/, 'Roma');
    expect(screen.getByText(/0 pagine su 3/)).toBeVisible();
  });

  it('sorts unknown product pages first and resets pagination after filtering', async () => {
    const pages = Array.from({ length: 10 }, (_, i) => ({ ...searchExample.pages[2], path: '/page-' + i }));
    get.mockResolvedValue({ ...searchExample, pages: [...pages, searchExample.pages[0]] });
    mount();
    await screen.findByText('/affitti-brevi');
    expect(document.querySelector('summary')).toHaveTextContent('/affitti-brevi');
    fireEvent.click(screen.getByText('Avanti'));
    expect(screen.getByText('/page-9')).toBeVisible();
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'affitti' } });
    expect(screen.getByText('/affitti-brevi')).toBeVisible();
    expect(screen.getByText('10 / 11')).toBeVisible();
  });

  it('retries network errors and marks stale data, denied access and untrusted links', async () => {
    const p = searchExample.pages[0];
    get.mockRejectedValueOnce(new Error()).mockResolvedValue({
      ...searchExample, state: 'permission', origin: 'https://example.test', updatedAt: '2000-01-01T10:00:00Z',
      pages: [{ ...p, inspection: { ...p.inspection!, inspectionUrl: 'https://search.google.com.example.test/' } }],
    });
    mount();
    await screen.findByText(/Report non disponibile/);
    fireEvent.click(screen.getByText('Rileggi report'));
    expect(await screen.findByText(/Google ha negato/)).toBeVisible();
    expect(screen.getByText(/36 ore/)).toBeVisible();
    fireEvent.click(screen.getByText('/affitti-brevi'));
    expect(screen.getByRole('link', { name: /Apri Search Console/ })).toHaveAttribute('href', 'https://search.google.com/search-console');
  });
});
