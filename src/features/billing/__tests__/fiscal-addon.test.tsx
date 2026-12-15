import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '@/i18n/config';
import axios from '@/lib/axios';
import { allowsExtras } from '@/features/onboarding/commercial-model';
import { redirectToStripe } from '../billing-utils';
import { FiscalAddon, SupplierBillingPortal } from '../components/fiscal-addon';

vi.mock('@/lib/axios', () => ({ default: { get: vi.fn(), post: vi.fn() } }));
vi.mock('../billing-utils', () => ({ redirectToStripe: vi.fn() }));

describe('Paid electronic invoicing', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await i18n.changeLanguage('it');
  });

  it('only unlocks the fiscal add-on for Starter', () => {
    expect(allowsExtras('Starter', 'fiscal')).toBe(true);
    expect(allowsExtras('Starter', 'sdi')).toBe(true);
    expect(allowsExtras('Starter', 'operations')).toBe(false);
  });

  it.each([false, true])('requires confirmation of issuer, version and correct checkout type (active=%s)', async active => {
    const path = '/billing/sdi-module';
    const onActivated = vi.fn();
    vi.mocked(axios.get).mockResolvedValue({ data: {
      active, available: true, sandbox: false, issuerProfileId: 'issuer-1', monthlyPrice: 16.9,
      topUpPrice: 12.9, monthlyDocuments: 50, topUpDocuments: 50, version: 'v1',
    } });
    vi.mocked(axios.post).mockResolvedValue({ data: { url: 'https://checkout.stripe.com/example' } });
    render(<QueryClientProvider client={new QueryClient()}><I18nextProvider i18n={i18n}>
      <FiscalAddon onActivated={onActivated} supplier={false} issuerProfileId="issuer-1" />
    </I18nextProvider></QueryClientProvider>);
    const buy = await screen.findByRole('button', { name: i18n.t(active ? 'fiscalAddon.topUp' : 'fiscalAddon.buy') });
    expect(axios.get).toHaveBeenCalledWith(path, { params: { issuerProfileId: 'issuer-1' } });
    expect(screen.getByText(/16,90.*IVA esclusa/)).toBeVisible();
    expect(screen.getByText(/12,90.*IVA esclusa/)).toBeVisible();
    fireEvent.click(buy);
    expect(axios.post).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Conferma acquisto' }));
    await waitFor(() => expect(axios.post).toHaveBeenCalledWith(path + '/checkout', {
      version: 'v1', issuerProfileId: 'issuer-1', kind: active ? 'topup' : 'subscription',
    }, undefined));
    await waitFor(() => expect(redirectToStripe).toHaveBeenCalledWith('https://checkout.stripe.com/example'));
    expect(onActivated).not.toHaveBeenCalled();
  });

  it.each([
    ['business', 'Business', /12,90.*20 documenti inclusi/],
    ['pro', 'Pro', /18,90.*50 documenti inclusi/],
  ] as const)('checks out only the explicitly confirmed supplier plan %s', async (code, label, amount) => {
    vi.mocked(axios.get).mockResolvedValue({ data: {
      active: false, available: true, sandbox: true, issuerProfileId: 'issuer-1', monthlyPrice: 16.9,
      topUpPrice: 12.9, monthlyDocuments: 50, topUpDocuments: 50, version: 'v3',
      plans: [
        { code: 'business', monthlyPrice: 12.9, monthlyDocuments: 20, available: true },
        { code: 'pro', monthlyPrice: 18.9, monthlyDocuments: 50, available: true },
      ],
    } });
    vi.mocked(axios.post).mockResolvedValue({ data: { url: 'https://checkout.stripe.com/example' } });
    render(<QueryClientProvider client={new QueryClient()}><FiscalAddon supplier onActivated={vi.fn()} issuerProfileId="issuer-1" /></QueryClientProvider>);
    const card = within(await screen.findByRole('region', { name: label }));
    expect(card.getByText(amount)).toBeVisible();
    expect(screen.queryByText(/16,90/)).toBeNull();
    expect(screen.getAllByRole('button', { name: /^Scegli / })).toHaveLength(2);
    fireEvent.click(card.getByRole('button', { name: 'Scegli ' + label }));
    const dialog = within(await screen.findByRole('dialog'));
    expect(dialog.getByText(amount)).toBeVisible();
    expect(axios.post).not.toHaveBeenCalled();
    fireEvent.click(dialog.getByRole('button', { name: 'Conferma acquisto' }));
    await waitFor(() => expect(axios.post).toHaveBeenCalledWith('/supplier/billing/sdi-module/checkout', {
      version: 'v3', issuerProfileId: 'issuer-1', kind: 'subscription', plan: code,
    }, undefined));
    await waitFor(() => expect(redirectToStripe).toHaveBeenCalledWith('https://checkout.stripe.com/example'));
  });

  it('disables unavailable plans and closes confirmation when the server changes the supplier offer', async () => {
    const offer = {
      active: false, available: true, sandbox: true, issuerProfileId: 'issuer-1', monthlyPrice: 16.9,
      topUpPrice: 12.9, monthlyDocuments: 50, topUpDocuments: 50, version: 'v3',
      plans: [
        { code: 'business', monthlyPrice: 13.9, monthlyDocuments: 22, available: false },
        { code: 'pro', monthlyPrice: 19.9, monthlyDocuments: 60, available: true },
      ],
    };
    vi.mocked(axios.get).mockResolvedValue({ data: offer });
    const client = new QueryClient();
    render(<QueryClientProvider client={client}><FiscalAddon supplier onActivated={vi.fn()} /></QueryClientProvider>);
    const buy = await screen.findByRole('button', { name: 'Scegli Pro' });
    expect(screen.queryByRole('button', { name: 'Scegli Business' })).toBeNull();
    expect(screen.getByText(/19,90.*60 documenti/)).toBeVisible();
    fireEvent.click(buy);
    await screen.findByRole('dialog');
    client.setQueryData(['billing', 'sdi-module', true, null], { ...offer, plans: [] });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByText(/16,90/)).toBeNull();
    expect(axios.post).not.toHaveBeenCalled();
  });

  it('offers top-ups only to existing supplier subscriptions without purchasing another plan', async () => {
    vi.mocked(axios.get).mockResolvedValue({ data: {
      active: true, available: true, activePlan: 'business', issuerProfileId: 'issuer-1', monthlyPrice: 12.9,
      monthlyDocuments: 20, topUpPrice: 12.9, topUpDocuments: 50, version: 'v3',
    } });
    vi.mocked(axios.post).mockResolvedValue({ data: { url: 'https://checkout.stripe.com/example' } });
    render(<QueryClientProvider client={new QueryClient()}><FiscalAddon supplier onActivated={vi.fn()} /></QueryClientProvider>);
    expect(await screen.findByText('Piano Business attivo')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Acquista una ricarica' }));
    fireEvent.click(screen.getByRole('button', { name: 'Conferma acquisto' }));
    await waitFor(() => expect(axios.post).toHaveBeenCalledWith('/supplier/billing/sdi-module/checkout', {
      version: 'v3', issuerProfileId: 'issuer-1', kind: 'topup',
    }, undefined));
  });

  it('never applies a new list price to a supplier subscription without a matching plan', async () => {
    vi.mocked(axios.get).mockResolvedValue({ data: {
      active: true, available: true, activePlan: null, issuerProfileId: 'issuer-1', monthlyPrice: 16.9,
      monthlyDocuments: 50, topUpPrice: 12.9, topUpDocuments: 50, version: 'v3',
    } });
    render(<QueryClientProvider client={new QueryClient()}><FiscalAddon supplier onActivated={vi.fn()} /></QueryClientProvider>);
    expect(await screen.findByText(i18n.t('fiscalAddon.legacy'))).toBeVisible();
    expect(screen.queryByText(/16,90/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Acquista una ricarica' })).toBeVisible();
    expect(axios.post).not.toHaveBeenCalled();
  });

  it('opens the supplier billing portal on request without creating a checkout', async () => {
    vi.mocked(axios.post).mockResolvedValue({ data: { url: 'https://billing.stripe.com/example' } });
    render(<QueryClientProvider client={new QueryClient()}><SupplierBillingPortal /></QueryClientProvider>);
    expect(axios.post).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Gestisci abbonamento' }));
    await waitFor(() => expect(axios.post).toHaveBeenCalledWith('/supplier/billing/sdi-module/portal', undefined, undefined));
    await waitFor(() => expect(redirectToStripe).toHaveBeenCalledWith('https://billing.stripe.com/example'));
  });

  it('blocks checkout for an unconfigured service', async () => {
    vi.mocked(axios.get).mockResolvedValue({ data: {
      active: false, available: false, reason: 'configuration_missing', monthlyPrice: 16.9, topUpPrice: 12.9,
    } });
    render(<QueryClientProvider client={new QueryClient()}><FiscalAddon supplier onActivated={vi.fn()} /></QueryClientProvider>);
    expect(await screen.findByText(i18n.t('fiscalAddon.reasons.configuration_missing'))).toBeVisible();
    expect(screen.queryByRole('button')).toBeNull();
    expect(axios.post).not.toHaveBeenCalled();
  });
});
