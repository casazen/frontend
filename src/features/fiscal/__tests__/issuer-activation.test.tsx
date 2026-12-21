import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { WorkspaceSdiApi as api, type WorkspaceSdiIssuer, type WorkspaceSdiStatus } from '@/api/workspace-sdi.api';
import { fiscalDelegationApi } from '@/api/fiscal-delegation.api';
import i18n from '@/i18n/config';
import { FiscalDelegationPanel } from '../fiscal-delegation-panel';

vi.mock('@/api/workspace-sdi.api', () => ({
  WorkspaceSdiApi: { status: vi.fn(), activate: vi.fn(), revoke: vi.fn() },
}));
vi.mock('@/api/fiscal-delegation.api', () => ({ fiscalDelegationApi: { read: vi.fn(), save: vi.fn() } }));
vi.mock('@/features/billing/components/fiscal-addon', () => ({
  FiscalAddon: ({ issuerProfileId }: { issuerProfileId: string }) => <p data-testid="purchase">{issuerProfileId}</p>,
}));

const primary: WorkspaceSdiIssuer = {
  profileId: 'primary', name: 'Test Srl', vat: '12345678903', owner: false, delegated: true, active: false,
  used: 2, included: 50, extra: 50, remaining: 98,
};
const owner: WorkspaceSdiIssuer = { ...primary, profileId: 'owner', name: 'Test Owner', owner: true, delegated: false };
const state: WorkspaceSdiStatus = {
  available: true, sandbox: false, addonActive: true, delegated: true, issuers: [primary], topUpPrice: 12.9, topUpDocuments: 50,
};

function mount(status = state, supplier = false, insideDocuments = false, route = '/') {
  vi.mocked(api.status).mockResolvedValue(status);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[route]}>
    <FiscalDelegationPanel supplier={supplier} insideDocuments={insideDocuments} />
  </MemoryRouter></QueryClientProvider>);
}

describe('workspace issuer activation', () => {
  beforeEach(async () => {
    vi.resetAllMocks();
    vi.mocked(fiscalDelegationApi.read).mockResolvedValue({ addonActive: true, delegated: true, canSubmit: true });
    await i18n.changeLanguage('it');
  });

  it.each([true, false])('requires an issuer email, separate consent and server confirmation (supplier %s)', async supplier => {
    mount(state, supplier);
    fireEvent.click(await screen.findByRole('button', { name: i18n.t('workspaceSdi.activate') }));
    const dialog = within(await screen.findByRole('dialog'));
    expect(dialog.getByText(/Openapi/)).toBeVisible();
    const confirm = dialog.getByRole('button', { name: 'Conferma attivazione' });
    const email = dialog.getByLabelText('Email dell’emittente');
    fireEvent.change(email, { target: { value: 'bad' } });
    expect(confirm).toBeDisabled();
    fireEvent.click(dialog.getByRole('checkbox'));
    fireEvent.click(confirm);
    expect(await dialog.findByText(/indirizzo email valido/)).toBeVisible();
    expect(api.activate).not.toHaveBeenCalled();
    vi.mocked(api.activate).mockResolvedValueOnce({ ok: false, code: 'issuer_conflict' });
    fireEvent.change(email, { target: { value: 'office@example.test' } });
    fireEvent.click(confirm);
    expect(await dialog.findByText(/altro profilo/)).toBeVisible();
    expect(screen.queryByText(i18n.t('eInvoice.automatic'))).toBeNull();
    vi.mocked(api.status).mockResolvedValue({ ...state, issuers: [{ ...primary, active: true }] });
    vi.mocked(api.activate).mockResolvedValueOnce({ ok: true, code: 'ok' });
    fireEvent.click(confirm);
    expect(api.activate).toHaveBeenLastCalledWith(supplier, 'primary', 'office@example.test');
    expect(await screen.findByText(i18n.t('eInvoice.automatic'))).toBeVisible();
    expect(screen.getByText('98 disponibili')).toBeVisible();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('uses the checkout issuer on return without treating the redirect as proof of purchase', async () => {
    mount({ ...state, issuers: [primary, { ...owner, included: 0 }] }, false, false,
      '/app/account/billing?sdiCheckout=success&issuerProfileId=owner');
    expect(await screen.findByRole('combobox')).toHaveValue('owner');
    expect(screen.getByTestId('purchase')).toHaveTextContent('owner');
    expect(screen.queryByRole('button', { name: i18n.t('workspaceSdi.activateOwner') })).toBeNull();
    expect(screen.queryByText(i18n.t('eInvoice.active'))).toBeNull();
    expect(screen.queryByText(i18n.t('eInvoice.inactive'))).toBeNull();
    expect(screen.queryByTestId('fiscal-consent')).toBeNull();
  });

  it('scopes consent, checkout, usage and revocation to the selected owner', async () => {
    mount({ ...state, issuers: [primary, owner] });
    fireEvent.change(await screen.findByRole('combobox'), { target: { value: 'owner' } });
    expect(screen.getByTestId('purchase')).toHaveTextContent('owner');
    fireEvent.click(screen.getByRole('button', { name: i18n.t('workspaceSdi.activateOwner') }));
    const dialog = within(await screen.findByRole('dialog'));
    expect(dialog.getByText(/autorizzazione del proprietario/)).toBeVisible();
    fireEvent.change(dialog.getByLabelText('Email dell’emittente'), { target: { value: 'owner@example.test' } });
    fireEvent.click(dialog.getByRole('checkbox'));
    vi.mocked(api.status).mockResolvedValue({ ...state, issuers: [primary, { ...owner, active: true, delegated: true }] });
    vi.mocked(api.activate).mockResolvedValueOnce({ ok: true, code: 'ok' });
    fireEvent.click(dialog.getByRole('button', { name: 'Conferma attivazione' }));
    expect(api.activate).toHaveBeenCalledWith(false, 'owner', 'owner@example.test');
    fireEvent.click(await screen.findByRole('button', { name: 'Revoca delega' }));
    expect(api.revoke).not.toHaveBeenCalled();
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Revoca delega' }));
    await waitFor(() => expect(api.revoke).toHaveBeenCalledWith(false, 'owner'));
    expect(fiscalDelegationApi.save).not.toHaveBeenCalled();
  });

  it('leaves only XML and the settings link in documents when no quota remains', async () => {
    mount({ ...state, issuers: [{ ...primary, active: true, remaining: 0 }] }, false, true);
    expect(await screen.findByText(i18n.t('eInvoice.manual'))).toBeVisible();
    expect(screen.queryByTestId('purchase')).toBeNull();
    expect(screen.queryByTestId('fiscal-consent')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByRole('link', { name: i18n.t('eInvoice.manage') })).toHaveAttribute('href', '/app/account/billing?section=sdi');
  });

  it('keeps sending disabled when the service is paused even for paid and delegated issuers', async () => {
    mount({ ...state, available: false });
    expect(await screen.findByText(i18n.t('workspaceSdi.unavailable'))).toBeVisible();
    expect(screen.queryByTestId('purchase')).toBeNull();
    expect(screen.queryByRole('button', { name: i18n.t('workspaceSdi.activate') })).toBeNull();
    expect(screen.getByText(i18n.t('eInvoice.manual'))).toBeVisible();
  });
});
