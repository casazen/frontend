import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';
import { ApiClient } from '@/api/client';
import type { SupplierShowcaseDto } from '@/api/public-supplier.api';
import i18n from '@/i18n/config';
import { SupplierSelection } from '@/features/embed/supplier-widget';
import { supplierParentOrigin } from '@/features/embed/supplier-widget-validation';
import { SupplierPriceBreakdown } from '../../components/supplier-price-breakdown';
import { SupplierSitePanel } from '../supplier-site-panel';
import { parseDomains } from '../supplier-site-panel-validation';

vi.mock('@/api/client', () => ({ ApiClient: { get: vi.fn(), put: vi.fn() } }));
vi.mock('@/queries/supplier/use-showcase', () => ({
  useShowcaseContent: () => ({ data: { publicPath: '/fornitori/lago', state: 'Online', publicUrl: 'https://app.example.org/fornitori/lago' } }),
}));

beforeEach(async () => {
  vi.resetAllMocks();
  await i18n.changeLanguage('it');
});

function mount(node: React.ReactNode) {
  return render(<MemoryRouter><QueryClientProvider client={new QueryClient()}>{node}</QueryClientProvider></MemoryRouter>);
}

it('keeps catalogue and profile links on Free with no booking or site switches', async () => {
  vi.mocked(ApiClient.get).mockResolvedValue({ smart: false, enabled: false, domains: [] });
  mount(<SupplierSitePanel />);
  expect(await screen.findByText(/Con Free ricevi/, {}, { timeout: 10000 })).toBeVisible();
  expect(screen.getByText('Modifica profilo, galleria e catalogo')).toHaveAttribute('href', '/app/supplier/showcase');
  expect(screen.queryByRole('checkbox')).toBeNull();
});

it('saves exact hosts and provides the standalone URL and embed with a hosted fallback', async () => {
  vi.mocked(ApiClient.get).mockResolvedValue({ smart: true, enabled: false, domains: [] });
  vi.mocked(ApiClient.put).mockResolvedValue({ smart: true, enabled: true, domains: ['lago.it'] });
  mount(<SupplierSitePanel />);
  fireEvent.click(await screen.findByRole('checkbox'));
  const input = screen.getByRole('textbox');
  fireEvent.change(input, { target: { value: '*.lago.it' } });
  expect(screen.getByText('Salva impostazioni')).toBeDisabled();
  fireEvent.change(input, { target: { value: 'Lago.it\nlago.it' } });
  fireEvent.click(screen.getByText('Salva impostazioni'));
  await waitFor(() => expect(ApiClient.put).toHaveBeenCalledWith('/supplier/showcase/site', { enabled: true, domains: ['lago.it'] }));
  const code = await screen.findByLabelText('Codice da incorporare');
  expect((code as HTMLTextAreaElement).value).toContain('/embed/fornitori/lago/prenota');
  expect((code as HTMLTextAreaElement).value).toContain('href="https://app.example.org/fornitori/lago"');
  expect(screen.getByText('https://app.example.org/fornitori/lago/sito')).toBeVisible();
});

it('rejects invalid domains and excessive host lists', () => {
  for (const value of ['*.example.org', 'https://example.org', 'domain.it/path', 'test.local', 'localhost', 'domain.it:42', '127.0.0.1']) {
    expect(parseDomains(value)).toBeNull();
  }
  expect(parseDomains(Array.from({ length: 11 }, (_, i) => i + '.example.org').join(','))).toBeNull();
  expect(parseDomains('')).toEqual([]);
});

it('requires a message from the direct HTTPS parent and ignores self-declared origins', () => {
  const parent = {} as Window;
  const frame = { top: parent, parent } as Window;
  const data = { type: 'casazen:supplier:init', origin: 'https://fake.org' };
  const msg = (source: Window, origin = 'https://lago.it') => new MessageEvent('message', { source, origin, data });
  expect(supplierParentOrigin(msg(parent), frame)).toBe('https://lago.it');
  expect(supplierParentOrigin(msg(frame), frame)).toBeNull();
  expect(supplierParentOrigin(msg(parent, 'http://lago.it'), frame)).toBeNull();
  expect(supplierParentOrigin(msg(parent), { ...frame, top: window } as Window)).toBeNull();
});

it('passes only available slot identifiers to a top-level checkout without a second order', async () => {
  const profile = { bookingsOpen: true, legalName: 'Lago', services: [{ name: 'Barca', slug: 'barca', priceFromCents: 20000 }] } as SupplierShowcaseDto;
  const slot = { startUtc: '2099-07-07T08:00:00Z', startLocal: '2099-07-07T10:00:00', endLocal: '2099-07-07T11:00:00' };
  vi.mocked(ApiClient.get).mockResolvedValue({ days: [{ date: '2099-07-07', available: true, slots: [
    { ...slot, remainingCapacity: 2 }, { ...slot, startUtc: '2099-07-07T09:00:00Z', remainingCapacity: 0 },
  ] }] });
  mount(<SupplierSelection slug="lago" profile={profile} />);
  const time = await screen.findByText(/Posti disponibili 2/);
  expect(time.parentElement!.children.length).toBe(2);
  fireEvent.change(time.parentElement!, { target: { value: slot.startUtc } });
  const link = screen.getByText('Continua su CasaZen') as HTMLAnchorElement;
  expect(link.target).toBe('_blank');
  expect(new URL(link.href).searchParams.get('start')).toBe('2099-07-07T08:00:00.000Z');
  expect(new URL(link.href).pathname).toBe('/fornitori/lago/prenota');
});

it('distinguishes direct and marketplace pricing', () => {
  const { rerender } = render(<SupplierPriceBreakdown direct net={20000} />);
  expect(screen.getByText('Commissione diretta (0%)')).toBeVisible();
  expect(screen.getByText(/200\s*€/)).toBeVisible();
  rerender(<SupplierPriceBreakdown net={20000} />);
  expect(screen.getByText('Commissione marketplace (10%)')).toBeVisible();
  expect(screen.getByText(/220\s*€/)).toBeVisible();
});
