import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { PlatformIssuanceApi as api, type PlatformSetup } from '@/api/platform-issuance.api';
import i18n from '@/i18n/config';
import { AdminFiscalSettingsPage } from '../admin-fiscal-settings-page';

vi.mock('@/api/platform-issuance.api', () => ({
  PlatformIssuanceApi: { setup: vi.fn(), saveSettings: vi.fn(), testConnection: vi.fn(), activate: vi.fn() },
}));
vi.mock('@/components/layout/page-header', () => ({
  PageHeader: ({ title }: { title: string }) => <h1>{title}</h1>,
}));

const config: PlatformSetup = {
  sandbox: true, issuerReady: true, channelReady: false, hasToken: true, problems: ['connection_required', 'sending_disabled'],
  settings: {
    version: 'v1', legalName: 'Test Srl', vatNumber: '12345678903', fiscalCode: '', regime: 'RF01',
    street: 'Via di prova', civic: '12', postal: '00100', city: 'Roma', province: 'RM', series: 'CZ',
    lastNumber: 12, commissionVatPercent: 22, commissionIncludesVat: true, enabled: false, preservation: 'none',
  },
};

function renderPage(setup = config) {
  vi.mocked(api.setup).mockResolvedValue(setup);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><MemoryRouter><AdminFiscalSettingsPage /></MemoryRouter></QueryClientProvider>);
  return client;
}

const save = () => fireEvent.click(screen.getByRole('button', { name: 'Salva impostazioni' }));
const change = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const testConnection = () => screen.findByRole('button', { name: 'Verifica connessione' });

describe('AdminFiscalSettingsPage', () => {
  beforeEach(async () => {
    vi.resetAllMocks();
    await i18n.changeLanguage('it');
  });

  it('lets staff save a partial profile, protects a replacement token and pauses sending', async () => {
    const client = renderPage({ ...config, channelReady: true, settings: { ...config.settings, enabled: true } });
    vi.mocked(api.saveSettings).mockResolvedValue({ ...config, issuerReady: false, settings: { ...config.settings, legalName: '' } });
    const input = await screen.findByLabelText('Token Openapi');
    expect(input).toHaveAttribute('type', 'password');
    expect(input).toHaveValue('');
    expect(screen.getByRole('switch')).toBeChecked();
    const token = 'dummy-write-only-value';
    change('Token Openapi', token);
    change('Ragione sociale', '');
    expect(screen.getByRole('switch')).not.toBeChecked();
    expect(await testConnection()).toBeDisabled();
    save();
    await screen.findByText('Impostazioni salvate.');
    expect(api.saveSettings).toHaveBeenCalledWith({ settings: { ...config.settings, legalName: '' }, token });
    expect(input).toHaveValue('');
    expect(JSON.stringify(client.getMutationCache().getAll().map(mutation => mutation.state))).not.toContain(token);
    expect(JSON.stringify(client.getQueryCache().getAll().map(query => query.state))).not.toContain(token);
  });

  it('prevents a lower sequence or invalid VAT number, then accepts a comma decimal', async () => {
    renderPage();
    await testConnection();
    change('Ultimo numero utilizzato', '1');
    change('Partita IVA', '0123');
    save();
    expect(await screen.findByText(/numero non può diminuire/)).toBeInTheDocument();
    expect(screen.getByLabelText('Partita IVA')).toHaveAttribute('aria-invalid', 'true');
    expect(api.saveSettings).not.toHaveBeenCalled();
    change('Ultimo numero utilizzato', '14');
    change('Partita IVA', 'IT12345678903');
    change('IVA sulle commissioni (%)', '4,5');
    vi.mocked(api.saveSettings).mockResolvedValue(config);
    save();
    await waitFor(() => expect(api.saveSettings).toHaveBeenCalledWith({
      settings: { ...config.settings, lastNumber: 14, commissionVatPercent: 4.5 },
    }));
  });

  it('requires explicit consent and the refreshed version to activate the company', async () => {
    renderPage();
    vi.mocked(api.testConnection).mockResolvedValue({ ok: false, code: 'openapi_issuer_missing' });
    vi.mocked(api.activate).mockResolvedValue({ ok: true, code: 'ok' });
    const test = await testConnection();
    vi.mocked(api.setup).mockResolvedValue({ ...config, settings: { ...config.settings, version: 'v2' } });
    fireEvent.click(test);
    fireEvent.click(await screen.findByRole('button', { name: 'Attiva emittente' }));
    const dialog = within(await screen.findByRole('dialog'));
    const confirm = dialog.getByRole('button', { name: 'Conferma attivazione' });
    change('Email aziendale', 'office@example.test');
    expect(confirm).toBeDisabled();
    expect(api.activate).not.toHaveBeenCalled();
    vi.mocked(api.setup).mockResolvedValue({ ...config, channelReady: true });
    fireEvent.click(dialog.getByRole('checkbox'));
    fireEvent.click(confirm);
    await waitFor(() => expect(api.activate).toHaveBeenCalledWith({ email: 'office@example.test', confirm: true, version: 'v2' }));
    expect(await screen.findByText(/Emittente attivato/)).toBeInTheDocument();
    expect(screen.getByRole('switch')).toBeEnabled();
    expect(screen.getByRole('switch')).not.toBeChecked();
  });

  it('blocks live submission until preservation is confirmed and saves only after explicit enabling', async () => {
    const live = { ...config, sandbox: false, channelReady: true };
    renderPage(live);
    vi.mocked(api.saveSettings).mockResolvedValue({ ...live, settings: { ...config.settings, preservation: 'external', enabled: true } });
    const allow = await screen.findByRole('switch', { name: 'Abilita invii reali allo SdI' });
    expect(allow).toBeDisabled();
    change('Conservazione a norma', 'external');
    expect(allow).toBeEnabled();
    fireEvent.click(allow);
    expect(api.saveSettings).not.toHaveBeenCalled();
    save();
    await waitFor(() => expect(api.saveSettings).toHaveBeenCalledWith({ settings: { ...config.settings, preservation: 'external', enabled: true } }));
  });

  it('leaves the token hidden after a concurrent update and requires a fresh read', async () => {
    renderPage();
    await testConnection();
    vi.mocked(api.saveSettings).mockRejectedValue({ isAxiosError: true, response: { status: 409 } });
    fireEvent.click(screen.getByRole('checkbox', { name: /Rimuovi il token/ }));
    save();
    const reload = await screen.findByRole('button', { name: 'Ricarica dati' });
    expect(api.saveSettings).toHaveBeenCalledWith({ settings: config.settings, clearToken: true });
    expect(screen.getByLabelText('Partita IVA')).toBeDisabled();
    fireEvent.click(reload);
    await waitFor(() => expect(screen.getByLabelText('Partita IVA')).toBeEnabled());
    expect(screen.getByRole('checkbox')).not.toBeChecked();
  });

  it('reports a server-wide pause and leaves drafts accessible', async () => {
    renderPage({ ...config, problems: ['channel_disabled'] });
    expect(await testConnection()).toBeDisabled();
    expect(screen.getByText(/Gli invii SdI sono sospesi/)).toBeInTheDocument();
    expect(screen.getByLabelText('Partita IVA')).toBeEnabled();
  });
});
