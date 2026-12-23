import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { PlatformIssuanceApi as api, type PlatformSetup } from '@/api/platform-issuance.api';
import i18n from '@/i18n/config';
import { AdminFiscalSettingsPage } from '../admin-fiscal-settings-page';

vi.mock('@/api/platform-issuance.api', () => ({
  PlatformIssuanceApi: {
    setup: vi.fn(), saveSettings: vi.fn(), testConnection: vi.fn(), activate: vi.fn(),
    testStorage: vi.fn(), activateStorage: vi.fn(),
  },
}));
vi.mock('@/components/layout/page-header', () => ({
  PageHeader: ({ title }: { title: string }) => <h1>{title}</h1>,
}));

const config: PlatformSetup = {
  sandbox: true, issuerReady: true, channelReady: false, hasToken: true, problems: ['connection_required', 'sending_disabled'],
  preservationReady: false, storageCheck: null, storagePaidUntil: null,
  settings: {
    version: 'v1', legalName: 'Test Srl', vatNumber: '12345678903', fiscalCode: '', regime: 'RF01',
    street: 'Via di prova', civic: '12', postal: '00100', city: 'Roma', province: 'RM', series: 'CZ',
    lastNumber: 12, commissionVatPercent: 22, commissionIncludesVat: true, enabled: false, preservation: 'none',
  },
};

const storage: PlatformSetup = {
  ...config, sandbox: false, channelReady: true, problems: ['sending_disabled', 'preservation_missing'],
  settings: { ...config.settings, preservation: 'openapi' },
};

function renderPage(setup = config) {
  vi.mocked(api.setup).mockResolvedValue(setup);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><MemoryRouter><AdminFiscalSettingsPage /></MemoryRouter></QueryClientProvider>);
  return client;
}

const save = () => fireEvent.click(screen.getByRole('button', { name: 'Salva impostazioni' }));
const change = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const choose = (name: string) => fireEvent.click(screen.getByRole('radio', { name }));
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
    const allow = await screen.findByRole('switch', { name: 'Abilita invii reali allo SDI' });
    expect(allow).toBeDisabled();
    choose('Servizio esterno già attivo');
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
    fireEvent.click(screen.getByRole('button', { name: /Rimuovi il token/ }));
    save();
    const reload = await screen.findByRole('button', { name: 'Ricarica dati' });
    expect(api.saveSettings).toHaveBeenCalledWith({ settings: config.settings, clearToken: true });
    expect(screen.getByLabelText('Partita IVA')).toBeDisabled();
    fireEvent.click(reload);
    await waitFor(() => expect(screen.getByLabelText('Partita IVA')).toBeEnabled());
    expect(screen.getByRole('button', { name: /Rimuovi il token/ })).toBeEnabled();
  });

  it('reports a server-wide pause and leaves drafts accessible', async () => {
    renderPage({ ...config, problems: ['channel_disabled'] });
    expect(await testConnection()).toBeDisabled();
    expect(screen.getByText(/Gli invii SDI sono sospesi/)).toBeInTheDocument();
    expect(screen.getByLabelText('Partita IVA')).toBeEnabled();
  });

  it('requires a saved preservation choice and a verified issuer before checking storage', async () => {
    renderPage({ ...storage, preservationReady: true, settings: { ...storage.settings, preservation: 'external', enabled: true } });
    const allow = await screen.findByRole('switch');
    expect(allow).toBeChecked();
    choose('Openapi');
    const test = screen.getByRole('button', { name: 'Verifica conservazione' });
    expect(screen.getByText(/sospende gli invii reali/)).toBeInTheDocument();
    expect(test).toBeDisabled();
    expect(allow).not.toBeChecked();
    expect(allow).toBeDisabled();
    vi.mocked(api.saveSettings).mockResolvedValue({ ...storage, channelReady: false });
    save();
    await screen.findByText('Impostazioni salvate.');
    expect(api.saveSettings).toHaveBeenCalledWith({ settings: storage.settings });
    expect(test).toBeDisabled();
    expect(api.testStorage).not.toHaveBeenCalled();
    expect(api.activateStorage).not.toHaveBeenCalled();
  });

  it('requires explicit informed consent and the refreshed version for paid activation', async () => {
    renderPage(storage);
    const test = await screen.findByRole('button', { name: 'Verifica conservazione' });
    expect(screen.queryByRole('button', { name: 'Attiva conservazione' })).not.toBeInTheDocument();
    expect(screen.getByRole('switch')).toBeDisabled();
    vi.mocked(api.testStorage).mockResolvedValue({ ok: false, code: 'storage_disabled' });
    vi.mocked(api.setup).mockResolvedValue({ ...storage, storageCheck: 'storage_disabled', settings: { ...storage.settings, version: 'v2' } });
    fireEvent.click(test);
    fireEvent.click(await screen.findByRole('button', { name: 'Attiva conservazione' }));
    expect(api.testStorage).toHaveBeenCalledWith({ version: 'v1' });
    const dialog = within(await screen.findByRole('dialog', { name: 'Attiva conservazione' }));
    expect(dialog.getByText(/1° gennaio 2027.*30 € \+ IVA.*costo aggiuntivo/)).toBeInTheDocument();
    expect(dialog.getByText(/automaticamente ogni gennaio.*non annulla/)).toBeInTheDocument();
    expect(dialog.getByText(/Test Srl.*12345678903/)).toBeInTheDocument();
    change('Email aziendale', 'billing@example.test');
    const confirm = dialog.getByRole('button', { name: 'Conferma attivazione' });
    expect(confirm).toBeDisabled();
    expect(api.activateStorage).not.toHaveBeenCalled();
    vi.mocked(api.activateStorage).mockResolvedValue({ ok: true, code: 'ok' });
    vi.mocked(api.setup).mockResolvedValue({
      ...storage, storageCheck: 'ok', preservationReady: true, storagePaidUntil: '2027-12-31',
      settings: { ...storage.settings, version: 'v3' },
    });
    fireEvent.click(dialog.getByRole('checkbox'));
    fireEvent.click(confirm);
    expect(await screen.findByText(/Canone coperto fino al 31\/12\/2027/)).toBeInTheDocument();
    expect(api.activateStorage).toHaveBeenCalledWith({ version: 'v2', email: 'billing@example.test', confirm: true });
    expect(api.activateStorage).toHaveBeenCalledTimes(1);
    expect(api.activate).not.toHaveBeenCalled();
    expect(api.setup).toHaveBeenCalledTimes(3);
    expect(screen.getByRole('switch')).toBeEnabled();
    expect(screen.getByRole('switch')).not.toBeChecked();
    expect(screen.queryByRole('button', { name: 'Attiva conservazione' })).not.toBeInTheDocument();
    choose('Servizio esterno già attivo');
    expect(screen.getByText(/Cambiare questa impostazione non annulla il servizio/)).toBeInTheDocument();
  });

  it('labels sandbox simulations and requires a fresh check after an uncertain activation', async () => {
    const setup = { ...storage, sandbox: true, storageCheck: 'storage_credit' };
    renderPage(setup);
    vi.mocked(api.testStorage).mockResolvedValue({ ok: false, code: 'storage_credit' });
    vi.mocked(api.activateStorage).mockRejectedValue(new Error('timeout'));
    expect(await screen.findByRole('switch')).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Verifica conservazione' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Attiva conservazione' }));
    const dialog = within(await screen.findByRole('dialog'));
    expect(dialog.getByText(/solo una simulazione/)).toBeInTheDocument();
    expect(dialog.getByRole('checkbox', { name: /Confermo la simulazione/ })).not.toBeChecked();
    change('Email aziendale', 'test@example.test');
    fireEvent.click(dialog.getByRole('checkbox'));
    fireEvent.click(dialog.getByRole('button', { name: 'Conferma simulazione' }));
    expect(await screen.findByText(/evitare un doppio addebito/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Attiva conservazione' })).not.toBeInTheDocument();
    expect(api.setup).toHaveBeenCalledTimes(3);
  });

  it('displays the stored permission failure without offering a purchase or sending any request', async () => {
    renderPage({ ...storage, storageCheck: 'storage_forbidden' });
    expect(await screen.findByText(/permessi per la conservazione nelle API SDI/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Attiva conservazione' })).not.toBeInTheDocument();
    change('Token Openapi', 'dummy-write-only-value');
    expect(screen.getByRole('button', { name: 'Verifica conservazione' })).toBeDisabled();
    expect(api.testStorage).not.toHaveBeenCalled();
    expect(api.activateStorage).not.toHaveBeenCalled();
  });

  it('discards the activation confirmation if the saved issuer changes while the dialog is open', async () => {
    const client = renderPage(storage);
    const test = await screen.findByRole('button', { name: 'Verifica conservazione' });
    const tested = { ...storage, storageCheck: 'storage_issuer_missing' };
    vi.mocked(api.testStorage).mockResolvedValue({ ok: false, code: 'storage_issuer_missing' });
    vi.mocked(api.setup).mockResolvedValue(tested);
    fireEvent.click(test);
    fireEvent.click(await screen.findByRole('button', { name: 'Attiva conservazione' }));
    const dialog = within(await screen.findByRole('dialog'));
    change('Email aziendale', 'billing@example.test');
    fireEvent.click(dialog.getByRole('checkbox'));
    client.setQueryData(['platform-issuance', 'settings'], {
      ...tested, settings: { ...tested.settings, version: 'v3', legalName: 'Altro emittente' },
    });
    expect(await screen.findByRole('button', { name: 'Ricarica dati' })).toBeVisible();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(api.activateStorage).not.toHaveBeenCalled();
  });

  it('shows the day the token was saved, never the token, and «Sostituisci» opens the field', async () => {
    renderPage({ ...config, tokenSetAt: '2026-12-02T09:00:00Z' });

    expect(await screen.findByTestId('admin-fiscal-token-set')).toHaveTextContent('Impostato il 02/12/2026');
    expect(screen.queryByLabelText('Token Openapi')).toBeNull();
    fireEvent.click(screen.getByTestId('admin-fiscal-token-set-replace'));
    expect(screen.getByLabelText('Token Openapi')).toHaveValue('');
  });
});
