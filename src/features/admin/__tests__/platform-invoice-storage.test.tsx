import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PlatformBill } from '@/api/platform-fiscal.api';
import type { PlatformInvoiceStorageStatus } from '@/api/platform-invoice-storage.api';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import i18n from '@/i18n/config';
import { InvoicePreservation, PlatformIssuanceActions } from '../components/platform-issuance-actions';

const client = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/api/client', () => ({ ApiClient: client }));
vi.mock('../components/platform-draft-dialog', () => ({ PlatformDraftDialog: () => null }));

const storage = '/admin/platform-issuance/invoice-1/storage';
const options = { timeout: 60_000 };
const receipt = { state: 'stored', reference: 'receipt-01', storedAt: '2026-03-20T08:30:00Z' } as const;
const invoice: PlatformBill = {
  id: 'invoice-1', kind: 'manual', number: 'CZ-42', party: 'Example', origin: null, issueDate: '2026-03-19',
  createdAt: '2026-03-19T13:00:00Z', currency: 'eur', net: 100, vat: 22, total: 122, commissionAmount: null,
  assigned: false, automated: true, approvedSandbox: false, dispatchState: 'delivered', status: 'delivered',
};

function setup(data: PlatformInvoiceStorageStatus, changes: Partial<PlatformBill> = {}, sdiSubmission = true) {
  client.get.mockResolvedValue(data);
  const cache = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const invalidate = vi.spyOn(cache, 'invalidateQueries');
  render(
    <MemoryRouter>
      <QueryClientProvider client={cache}>
        <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, sdiSubmission }, isLoading: false }}>
          <PlatformIssuanceActions invoice={{ ...invoice, approvedSandbox: data.sandbox, ...changes }} />
          <InvoicePreservation invoice={{ ...invoice, approvedSandbox: data.sandbox, ...changes }} />
        </FeatureFlagsContext.Provider>
      </QueryClientProvider>
    </MemoryRouter>,
  );
  return invalidate;
}

async function confirmDeposit(name: string) {
  fireEvent.click(await screen.findByRole('button', { name }));
  const dialog = within(screen.getByRole('dialog', { name }));
  const submit = dialog.getByRole('button', { name });
  expect(dialog.getByText(/CZ-42/)).toHaveTextContent(/SDI/);
  expect(client.post).not.toHaveBeenCalled();
  expect(submit).toBeDisabled();
  fireEvent.click(dialog.getByRole('checkbox'));
  fireEvent.click(submit);
  await waitFor(() => expect(client.post).toHaveBeenCalledWith(storage, { confirm: true }, options));
}

describe('Openapi invoice preservation', () => {
  beforeEach(async () => {
    vi.resetAllMocks();
    await i18n.changeLanguage('it');
  });

  it('requires explicit consent to a paid deposit, then checks the receipt without depositing again', async () => {
    const invalidate = setup({ state: 'ready', sandbox: false }, { dispatchState: 'non_delivery' });
    client.post.mockResolvedValueOnce({ state: 'pending', sandbox: false }).mockResolvedValueOnce({ ...receipt, sandbox: false });
    fireEvent.click(await screen.findByRole('button', { name: 'Invia in conservazione' }));
    expect(screen.getByRole('dialog')).toHaveTextContent(/a pagamento/);
    fireEvent.click(screen.getByRole('button', { name: 'Annulla' }));
    expect(client.get).toHaveBeenCalledWith(storage, undefined, { signal: expect.anything() });
    await confirmDeposit('Invia in conservazione');
    expect(await screen.findByText(/in attesa della ricevuta/)).toBeVisible();
    expect(screen.queryByText('Conservazione registrata')).not.toBeInTheDocument();
    expect(screen.queryByText('Invia in conservazione')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Verifica deposito' }));
    expect(await screen.findByText('Conservazione registrata')).toBeVisible();
    expect(screen.getByText(receipt.reference)).toBeVisible();
    expect(client.post).toHaveBeenLastCalledWith(storage + '/refresh', {}, options);
    expect(client.post).toHaveBeenCalledTimes(2);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['admin', 'platform-invoices'] });
  });

  it('labels simulated receipts in English and never treats them as fiscal proof', async () => {
    await i18n.changeLanguage('en');
    const invalidate = setup({ state: 'failed', sandbox: true });
    client.post.mockResolvedValueOnce({ ...receipt, sandbox: true });
    await confirmDeposit('Simulate deposit');
    expect(await screen.findByText(/Test deposit completed with no fiscal value/)).toBeVisible();
    expect(screen.queryByText('Preservation recorded')).not.toBeInTheDocument();
    expect(screen.queryByText('Record preservation')).not.toBeInTheDocument();
    expect(invalidate).not.toHaveBeenCalled();
  });

  it('reads local status after a lost response and only reconciles uncertain deposits with a valid provider UUID', async () => {
    setup({ state: 'ready', sandbox: false });
    client.post.mockRejectedValueOnce(new Error()).mockResolvedValueOnce({ state: 'pending', sandbox: false });
    await confirmDeposit('Invia in conservazione');
    client.get.mockResolvedValueOnce({ state: 'sending', sandbox: false }).mockResolvedValueOnce({ state: 'uncertain', sandbox: false });
    fireEvent.click(await screen.findByRole('button', { name: 'Aggiorna stato' }));
    expect(await screen.findByText(/Deposito in corso/)).toBeVisible();
    expect(screen.queryByText('Invia in conservazione')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Aggiorna stato' }));
    const input = await screen.findByLabelText('ID deposito Openapi');
    const check = screen.getByRole('button', { name: 'Verifica deposito' });
    expect(check).toBeDisabled();
    fireEvent.change(input, { target: { value: 'incorrect' } });
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(check).toBeDisabled();
    const id = '45ccda0c-c521-4dad-a761-71aeb6f6a033';
    fireEvent.change(input, { target: { value: id } });
    fireEvent.click(check);
    expect(await screen.findByText(/in attesa della ricevuta/)).toBeVisible();
    expect(client.post).toHaveBeenLastCalledWith(storage + '/refresh', { id }, options);
    expect(client.post).toHaveBeenCalledTimes(2);
  });

  it('keeps a rejected receipt open to checks and refuses a stored response without proof', async () => {
    setup({ state: 'error', sandbox: false, error: 'storage_failed' });
    client.post.mockResolvedValueOnce({ state: 'stored', sandbox: false });
    fireEvent.click(await screen.findByRole('button', { name: 'Verifica deposito' }));
    expect(await screen.findByText(/Impossibile verificare il deposito/)).toBeVisible();
    expect(client.post).toHaveBeenCalledWith(storage + '/refresh', {}, options);
    expect(screen.queryByText(/Conservazione registrata|Invia in conservazione/)).not.toBeInTheDocument();
  });

  it('links to the separate invoicing settings when configuration is missing', async () => {
    setup({ state: 'setup', sandbox: false });
    expect(await screen.findByRole('link', { name: /Fatturazione CasaZen/ })).toHaveAttribute('href', '/app/admin/settings/invoicing');
    expect(screen.queryByText(/Registra conservazione|Invia in conservazione/)).not.toBeInTheDocument();
    expect(client.post).not.toHaveBeenCalled();
  });

  it('never offers an external receipt for a simulation', async () => {
    setup({ state: 'external', sandbox: true });
    expect(await screen.findByRole('link', { name: /Fatturazione CasaZen/ })).toBeVisible();
    expect(screen.queryByText('Registra conservazione')).not.toBeInTheDocument();
  });

  it('does not offer a paid deposit if submissions are disabled', async () => {
    setup({ state: 'ready', sandbox: false }, {}, false);
    expect(await screen.findByText(/invii a Openapi sono disabilitati/i)).toBeVisible();
    expect(screen.queryByText('Invia in conservazione')).not.toBeInTheDocument();
  });

  it('blocks mismatched environments instead of converting a test document into a live deposit', async () => {
    setup({ state: 'ready', sandbox: false }, { approvedSandbox: true });
    expect(await screen.findByText(/non coincidono/)).toBeVisible();
    expect(screen.queryByText(/Simula deposito|Invia in conservazione/)).not.toBeInTheDocument();
    expect(client.post).not.toHaveBeenCalled();
  });

  it.each(['submitted', 'rejected', 'uncertain', null])('does not request preservation for dispatch state %s', (dispatchState) => {
    setup({ state: 'ready', sandbox: false }, { dispatchState });
    expect(client.get).not.toHaveBeenCalled();
    expect(screen.queryByText(/Registra conservazione|Invia in conservazione/)).not.toBeInTheDocument();
  });
});
