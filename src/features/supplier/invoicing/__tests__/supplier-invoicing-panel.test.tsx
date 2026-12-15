import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fiscalDelegationApi as api, type SupplierFiscalDocument } from '@/api/fiscal-delegation.api';
import { FiscalDelegationPanel } from '@/features/fiscal/fiscal-delegation-panel';
import i18n from '@/i18n/config';
import { SupplierInvoicingPanel } from '../supplier-invoicing-panel';

vi.mock('@/features/billing/components/sdi-quota', () => ({ SdiQuotaPanel: () => <div data-testid="balance" /> }));
vi.mock('../supplier-deadlines', () => ({ SupplierDeadlines: () => null }));
vi.mock('@/features/billing/components/fiscal-addon', () => ({ FiscalAddon: () => <div data-testid="addon" /> }));

const profile = {
  legalName: 'Rossi', vatNumber: '12345678903', fiscalCode: null, addressStreet: 'Via Roma',
  addressCivic: '1', postalCode: '20100', city: 'Milano', province: 'MI', countryCode: 'IT',
  fatturaPaRegimeCode: 'RF01', issuerSdiRecipientCode: null, issuerPec: null, virtualStampConfirmed: false,
};
const inactive = { addonActive: false, delegated: false, canSubmit: false };
const active = { ...inactive, addonActive: true };
const delegated = { addonActive: true, delegated: true, canSubmit: true };
const doc: SupplierFiscalDocument = {
  id: 'd1', requestId: 'r1', canCorrectCustomer: false, number: '1', kind: 'invoice',
  amountCents: 22000, status: 'manual', issuedAt: '2026-12-01T10:00:00Z',
};

async function mount(supplier = true, insideDocuments = false) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  // Start with a known issuer, as when returning to the panel after the profile was saved.
  if (supplier) client.setQueryData(['supplier', 'invoicing', 'profile'], profile);
  render(<QueryClientProvider client={client}><MemoryRouter>
    {supplier ? <SupplierInvoicingPanel /> : <FiscalDelegationPanel insideDocuments={insideDocuments} />}
  </MemoryRouter></QueryClientProvider>);
  await screen.findByText(/Modulo a pagamento (non )?attivo/, {}, { timeout: 8000 });
}

describe('supplier and host electronic invoicing', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
    vi.spyOn(api, 'profile').mockResolvedValue(profile);
    vi.spyOn(api, 'saveProfile').mockImplementation(async data => data);
    vi.spyOn(api, 'read').mockResolvedValue(active);
    vi.spyOn(api, 'save').mockImplementation(async (_, give) => give ? delegated : active);
    vi.spyOn(api, 'documents').mockResolvedValue({ items: [], hasNext: false });
    vi.spyOn(api, 'retry').mockResolvedValue(undefined);
    vi.spyOn(api, 'downloadXml').mockResolvedValue(undefined);
  });
  afterEach(() => vi.restoreAllMocks());

  it('opens the workspace plan to purchase host modules from the manual documents page', async () => {
    vi.mocked(api.read).mockResolvedValue(inactive);
    await mount(false, true);
    expect(screen.getByRole('link', { name: i18n.t('commercial.managePlan') })).toHaveAttribute('href', '/app/account/billing');
    expect(screen.getByTestId('addon')).toBeInTheDocument();
  });

  it('offers the addon and a manual XML without enabling submission', async () => {
    vi.mocked(api.read).mockResolvedValue(inactive);
    vi.mocked(api.documents).mockResolvedValue({ hasNext: false, items: [doc, { ...doc, id: 'd2', status: 'blocked' }] });
    await mount();
    expect(screen.queryByTestId('addon')).toBeNull();
    expect(screen.getByRole('link', { name: i18n.t('supplierPlan.view') })).toHaveAttribute('href', '/app/supplier/settings?tab=piano');
    expect(screen.queryByTestId('fiscal-consent')).toBeNull();
    fireEvent.click(await screen.findByText('Scarica XML'));
    expect(api.downloadXml).toHaveBeenCalledWith('d1');
    expect(screen.getByRole('button', { name: 'Riprova invio' })).toBeDisabled();
    expect(api.retry).not.toHaveBeenCalled();
  });

  it.each([true, false])('requires explicit consent and confirms revocation (supplier=%s)', async supplier => {
    await mount(supplier, !supplier);
    const grant = await screen.findByRole('button', { name: 'Conferma delega' });
    expect(screen.getByTestId('balance')).toBeInTheDocument();
    expect(grant).toBeDisabled();
    fireEvent.click(screen.getByTestId('fiscal-consent'));
    expect(api.save).not.toHaveBeenCalled();
    fireEvent.click(grant);
    expect(api.save).toHaveBeenCalledWith(supplier, true);
    fireEvent.click(await screen.findByRole('button', { name: 'Revoca delega' }));
    expect(api.save).toHaveBeenCalledTimes(1);
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Revoca delega' }));
    await waitFor(() => expect(api.save).toHaveBeenCalledWith(supplier, false));
  });

  it('keeps the XML available after a downgrade without permitting SDI submission', async () => {
    vi.mocked(api.read).mockResolvedValue(inactive);
    vi.mocked(api.documents).mockResolvedValue({ hasNext: false, items: [{ ...doc, status: 'rejected', canDownloadXml: true }] });
    await mount();
    fireEvent.click(await screen.findByText('Scarica XML'));
    expect(api.downloadXml).toHaveBeenCalledWith('d1');
    expect(screen.getByRole('button', { name: 'Riprova invio' })).toBeDisabled();
  });

  it('follows server pagination even if the current payments have no documents', async () => {
    vi.mocked(api.documents).mockResolvedValueOnce({ items: [], hasNext: true })
      .mockResolvedValue({ items: [doc], hasNext: false });
    await mount();
    fireEvent.click(await screen.findByText('Pagina successiva'));
    expect(await screen.findByText('Scarica XML')).toBeInTheDocument();
    expect(api.documents).toHaveBeenLastCalledWith(2);
    expect(screen.getByRole('button', { name: 'Pagina successiva' })).toBeDisabled();
  });

  it('saves issuer changes independently from delegation', async () => {
    await mount();
    await screen.findByTestId('fiscal-consent');
    fireEvent.change(screen.getByTestId('billing-legal-name'), { target: { value: 'Rossi SRL' } });
    expect(screen.queryByTestId('fiscal-consent')).toBeNull();
    fireEvent.click(screen.getByText('Salva dati fiscali'));
    await waitFor(() => expect(api.saveProfile).toHaveBeenCalledWith(expect.objectContaining({ legalName: 'Rossi SRL' })));
    expect(await screen.findByTestId('fiscal-consent')).not.toBeChecked();
    expect(api.save).not.toHaveBeenCalled();
  });

  it('keeps SDI delivery distinct from preservation and confirms retry of a rejected document', async () => {
    vi.mocked(api.read).mockResolvedValue(delegated);
    vi.mocked(api.documents).mockResolvedValue({ hasNext: false, items: [
      { ...doc, status: 'rejected', errorCode: '00404', canCorrectCustomer: true },
      { ...doc, id: 'd2', status: 'delivered' },
      { ...doc, id: 'd3', status: 'preserved', preservationReceipt: 'P-123' },
    ] });
    await mount();
    expect(await screen.findByText('Codice errore 00404')).toBeInTheDocument();
    expect(screen.getByText('Correggi dati cliente')).toBeInTheDocument();
    expect(screen.getByText('Conservazione in attesa di conferma.')).toBeInTheDocument();
    expect(screen.getByText('Ricevuta di conservazione P-123')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Riprova invio'));
    expect(api.retry).not.toHaveBeenCalled();
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Riprova invio' }));
    await waitFor(() => expect(api.retry).toHaveBeenCalledWith('d1'));
    expect(screen.getByText('Codice errore 00404')).toBeInTheDocument();
  });
});
