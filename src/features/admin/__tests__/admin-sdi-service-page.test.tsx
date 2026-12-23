import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { WorkspaceSdiApi as api, type WorkspaceSdiSettings } from '@/api/workspace-sdi.api';
import i18n from '@/i18n/config';
import { AdminSdiServicePage } from '../admin-sdi-service-page';

vi.mock('@/api/workspace-sdi.api', () => ({
  WorkspaceSdiApi: { settings: vi.fn(), saveSettings: vi.fn(), check: vi.fn(), issuers: vi.fn(), revokeService: vi.fn() },
}));
vi.mock('@/hooks/use-feature-flags', () => ({
  useFeatureFlags: () => ({ flags: { fiscalDocumentIssuance: true, sdiChannelChoice: true } }),
}));
vi.mock('@/components/layout/page-header', () => ({
  PageHeader: ({ title }: { title: string }) => <h1>{title}</h1>,
}));

const config: WorkspaceSdiSettings = {
  version: 'v1', sandbox: true, hasToken: true, enabled: false, preservationExternal: false,
  platformIssuerReady: true, checked: false, monthlyDocuments: 50, topUpDocuments: 50,
  monthlyPrice: 16.9, topUpPrice: 12.9, monthlyPriceId: '', topUpPriceId: '', operationCost: 0.125,
  supplierBusinessPrice: 12.9, supplierBusinessDocuments: 20, supplierBusinessPriceId: '',
  supplierProPrice: 18.9, supplierProDocuments: 50, supplierProPriceId: '',
  annualCost: 30, activeIssuers: 1, used: 2, estimatedCost: 2.75, estimatedRevenue: 16.9, estimatedMargin: 14.15,
};

function renderPage(settings = config) {
  vi.mocked(api.settings).mockResolvedValue(settings);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><MemoryRouter><AdminSdiServicePage /></MemoryRouter></QueryClientProvider>);
  return client;
}

const save = () => fireEvent.click(screen.getByRole('button', { name: 'Salva' }));
const change = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe('staff invoicing service', () => {
  beforeEach(async () => {
    vi.resetAllMocks();
    vi.mocked(api.issuers).mockResolvedValue([]);
    await i18n.changeLanguage('it');
  });

  it('clears the write-only token and pauses submissions on rotation without caching credentials', async () => {
    const client = renderPage({ ...config, checked: true, enabled: true });
    vi.mocked(api.saveSettings).mockResolvedValue({ ...config, version: 'v2' });
    fireEvent.click(await screen.findByTestId('admin-sdi-token-set-replace'));
    const input = screen.getByLabelText('Token Openapi per i clienti');
    expect(input).toHaveAttribute('type', 'password');
    expect(input).toHaveValue('');
    expect(screen.getByRole('switch')).toBeChecked();
    const token = 'dummy-write-only-value';
    change('Token Openapi per i clienti', token);
    change('Costo per operazione (€)', '0,1255');
    expect(screen.getByRole('switch')).not.toBeChecked();
    expect(screen.getByRole('button', { name: 'Verifica connessione' })).toBeDisabled();
    save();
    await screen.findByText('Impostazioni salvate.');
    expect(api.saveSettings).toHaveBeenCalledWith(expect.objectContaining({ token, version: 'v1', enabled: false, operationCost: 0.1255 }));
    expect(screen.queryByDisplayValue(token)).not.toBeInTheDocument();
    expect(JSON.stringify(client.getQueriesData({}))).not.toContain(token);
    expect(client.getMutationCache().getAll()).toHaveLength(0);
  });

  it('says when the token was set and who changed the settings last', async () => {
    renderPage({ ...config, tokenSetAt: '2026-12-05T09:00:00Z', updatedAt: '2026-12-12T09:00:00Z', updatedByName: 'Sara T.' });
    expect(await screen.findByTestId('admin-sdi-token-set')).toHaveTextContent('Impostato il 05/12/2026');
    expect(screen.getByTestId('settings-save-bar')).toHaveTextContent('Ultima modifica: Sara T., 12/12/2026');
  });

  it('keeps supplier prices, quotas and recurring price IDs independent from the workspace subscription', async () => {
    renderPage();
    await screen.findByRole('switch');
    vi.mocked(api.saveSettings).mockResolvedValue(config);
    const field = (key: string) => i18n.t('admin.sdiService.' + key);
    expect(screen.getByLabelText(field('supplierBusinessPrice'))).toHaveValue('12,90');
    expect(screen.getByLabelText(field('supplierProDocuments'))).toHaveValue('50');
    change(field('supplierProDocuments'), '20');
    change(field('supplierProPrice'), '11,90');
    change(field('supplierBusinessPriceId'), 'price_business');
    change(field('supplierProPriceId'), 'price_business');
    save();
    expect(await screen.findByText(/prezzo Stripe diverso/)).toBeVisible();
    expect(screen.getByText(field('proQuota'))).toBeVisible();
    expect(screen.getByText(field('proPrice'))).toBeVisible();
    expect(api.saveSettings).not.toHaveBeenCalled();
    change(field('supplierProDocuments'), '50');
    change(field('supplierProPriceId'), 'price_pro');
    change(field('supplierProPrice'), '19,90');
    change(field('supplierBusinessDocuments'), '25');
    save();
    await waitFor(() => expect(api.saveSettings).toHaveBeenCalledWith(expect.objectContaining({
      monthlyPrice: 16.9, monthlyDocuments: 50, monthlyPriceId: '',
      supplierBusinessPrice: 12.9, supplierBusinessDocuments: 25, supplierBusinessPriceId: 'price_business',
      supplierProPrice: 19.9, supplierProDocuments: 50, supplierProPriceId: 'price_pro',
    })));
  });

  it('requires a server check, external preservation and explicit activation before live sending', async () => {
    renderPage({ ...config, sandbox: false });
    const toggle = await screen.findByRole('switch');
    expect(toggle).toBeDisabled();
    vi.mocked(api.check).mockResolvedValue({ ok: true, code: 'ok' });
    const checked = { ...config, checked: true, sandbox: false, version: 'v2' };
    vi.mocked(api.settings).mockResolvedValue(checked);
    const test = screen.getByRole('button', { name: 'Verifica connessione' });
    fireEvent.click(test);
    await waitFor(() => expect(test).toBeEnabled());
    expect(toggle).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox', { name: /Confermo che la conservazione/ }));
    expect(toggle).toBeEnabled();
    expect(toggle).not.toBeChecked();
    fireEvent.click(toggle);
    vi.mocked(api.saveSettings).mockResolvedValue({ ...checked, enabled: true, preservationExternal: true });
    save();
    await waitFor(() => expect(api.saveSettings).toHaveBeenCalledWith(expect.objectContaining({ version: 'v2', enabled: true, preservationExternal: true })));
    expect(vi.mocked(api.saveSettings).mock.calls[0][0]).not.toHaveProperty('token');
  });

  it('rejects invalid payment settings before sending a request and reloads a stale revision', async () => {
    renderPage();
    await screen.findByRole('switch');
    change('Documenti inclusi al mese', '0');
    change('Stripe price ID canone', 'price_monthly');
    change('Stripe price ID ricarica', 'price_monthly');
    save();
    expect(await screen.findByText(/numero intero da 1/)).toBeVisible();
    expect(screen.getByText(/prezzo Stripe diverso/)).toBeVisible();
    expect(api.saveSettings).not.toHaveBeenCalled();
    change('Documenti inclusi al mese', '25');
    change('Stripe price ID ricarica', 'price_extra');
    vi.mocked(api.saveSettings).mockRejectedValue({ isAxiosError: true, response: { status: 409 } });
    save();
    const reload = await screen.findByRole('button', { name: 'Ricarica dati' });
    expect(screen.getByRole('button', { name: 'Salva' })).toBeDisabled();
    fireEvent.click(reload);
    await waitFor(() => expect(screen.getByLabelText('Documenti inclusi al mese')).toHaveValue('50'));
  });

  it('shows monthly estimates and masks issuers, then asks confirmation before revoking one registration', async () => {
    vi.mocked(api.issuers).mockResolvedValueOnce([{
      id: 'item', orgName: 'Test Srl', vatSuffix: '1234', activatedAt: '2026-10-12T12:00:00Z', active: true, used: 2,
    }]);
    renderPage(config);
    const revoke = await screen.findByRole('button', { name: /Revoca autorizzazione per Test Srl/ });
    expect(screen.getByText(/••••1234/)).toBeVisible();
    expect(screen.getByText(/14,15/)).toBeVisible();
    fireEvent.click(revoke);
    expect(api.revokeService).not.toHaveBeenCalled();
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Revoca autorizzazione' }));
    expect(await screen.findByText('Autorizzazione revocata.')).toBeVisible();
    expect(api.revokeService).toHaveBeenCalledWith('item', expect.anything());
    expect(await screen.findByText('Nessun emittente registrato.')).toBeVisible();
  });
});
