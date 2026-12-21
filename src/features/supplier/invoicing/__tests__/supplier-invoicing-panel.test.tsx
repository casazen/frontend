import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fiscalDelegationApi as api, type SupplierFiscalDocument } from '@/api/fiscal-delegation.api';
import { FiscalDelegationPanel } from '@/features/fiscal/fiscal-delegation-panel';
import i18n from '@/i18n/config';
import { PHONE_QUERY } from '@/hooks/use-media-query';
import { WorkspaceSdiApi } from '@/api/workspace-sdi.api';
import { supplierInvoicesApi } from '@/api/supplier-invoices.api';
import { RequestInvoice } from '../request-invoice';
import { SupplierInvoicesPage } from '../supplier-invoices-page';
import { SupplierInvoicingPanel } from '../supplier-invoicing-panel';

vi.mock('@/queries/supplier/use-plan', () => ({ useSupplierPlan: () => ({ data: { business: true, plan: 'Business' }, isSuccess: true }) }));
vi.mock('../supplier-deadlines', () => ({ SupplierDeadlines: () => null }));
vi.mock('@/features/billing/components/fiscal-addon', () => ({ FiscalAddon: () => <div data-testid="addon" />, SupplierBillingPortal: () => <div data-testid="portal" /> }));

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

function status(enabled: boolean, subscribed = true) {
  return {
    available: true, sandbox: true, addonActive: subscribed, delegated: enabled, topUpPrice: 12.9, topUpDocuments: 50,
    issuers: [{ name: profile.legalName, vat: profile.vatNumber, owner: false, profileId: 'issuer',
      active: enabled, delegated: enabled, remaining: 50, included: subscribed ? 50 : 0, used: 0, extra: 0 }],
  };
}

function documents(tab = '') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><MemoryRouter initialEntries={['/app/supplier/invoices' + tab]}>
    <SupplierInvoicesPage />
  </MemoryRouter></QueryClientProvider>);
}

async function mount(supplier = true, insideDocuments = false, expectPanel = true) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  // Start with a known issuer, as when returning to the panel after the profile was saved.
  if (supplier) client.setQueryData(['supplier', 'invoicing', 'profile'], profile);
  render(<QueryClientProvider client={client}><MemoryRouter>
    {supplier ? <SupplierInvoicingPanel /> : <FiscalDelegationPanel insideDocuments={insideDocuments} />}
  </MemoryRouter></QueryClientProvider>);
  if (expectPanel) await screen.findByTestId('fiscal-delegation', {}, { timeout: 8000 });
  else await waitFor(() => expect(api.read).toHaveBeenCalled());
}

describe('supplier and host electronic invoicing', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
    vi.spyOn(WorkspaceSdiApi, 'status').mockResolvedValue(status(false));
    vi.spyOn(supplierInvoicesApi, 'list').mockResolvedValue({ items: [], hasNext: false });
    vi.spyOn(api, 'profile').mockResolvedValue(profile);
    vi.spyOn(api, 'saveProfile').mockImplementation(async data => data);
    vi.spyOn(api, 'read').mockResolvedValue(active);
    vi.spyOn(api, 'save').mockImplementation(async (_, give) => give ? delegated : active);
    vi.spyOn(api, 'documents').mockResolvedValue({ items: [], hasNext: false });
    vi.spyOn(api, 'retry').mockResolvedValue(undefined);
    vi.spyOn(api, 'downloadXml').mockResolvedValue(undefined);
  });
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

  it('hides the SDI panel on the manual documents page without a subscription', async () => {
    vi.mocked(api.read).mockResolvedValue(inactive);
    vi.mocked(WorkspaceSdiApi.status).mockResolvedValue(status(false, false));
    await mount(false, true, false);
    await waitFor(() => expect(screen.queryByTestId('fiscal-delegation')).toBeNull());
    expect(screen.queryByRole('link', { name: i18n.t('commercial.managePlan') })).toBeNull();
    expect(screen.queryByTestId('addon')).not.toBeInTheDocument();
  });

  it('offers manual XML without SDI controls for an unsubscribed supplier', async () => {
    vi.mocked(api.read).mockResolvedValue(inactive);
    vi.mocked(WorkspaceSdiApi.status).mockResolvedValue(status(false, false));
    vi.mocked(api.documents).mockResolvedValue({ hasNext: false, items: [doc, { ...doc, id: 'd2', status: 'blocked' }] });
    await mount(true, false, false);
    await screen.findByText('Scarica XML');
    expect(screen.queryByTestId('addon')).toBeNull();
    expect(screen.queryByTestId('fiscal-delegation')).toBeNull();
    expect(WorkspaceSdiApi.status).not.toHaveBeenCalled();
    expect(screen.queryByTestId('portal')).toBeNull();
    expect(screen.queryByTestId('fiscal-consent')).toBeNull();
    const download = await screen.findByText('Scarica XML');
    await act(async () => { fireEvent.click(download); });
    expect(api.downloadXml).toHaveBeenCalledWith('d1');
    expect(screen.queryByRole('button', { name: 'Riprova invio' })).toBeNull();
    expect(api.retry).not.toHaveBeenCalled();
  });

  it.each([true, false])('requires explicit consent and confirms revocation (supplier=%s)', async supplier => {
    await mount(supplier);
    const grant = await screen.findByRole('button', { name: 'Conferma delega' });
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

  it('follows server pagination even if the current payments have no documents', async () => {
    vi.mocked(api.documents).mockResolvedValueOnce({ items: [], hasNext: true })
      .mockResolvedValue({ items: [doc], hasNext: false });
    documents();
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
    fireEvent.click(screen.getByRole('checkbox', { name: /bollo virtuale/ }));
    fireEvent.click(screen.getByText('Salva dati fiscali'));
    await waitFor(() => expect(api.saveProfile).toHaveBeenCalledWith(expect.objectContaining({ legalName: 'Rossi SRL', virtualStampConfirmed: true })));
    expect(await screen.findByTestId('fiscal-consent')).not.toBeChecked();
    expect(api.save).not.toHaveBeenCalled();
  });

  it('requires confirmation to retry the rejected invoice linked to a paid job', async () => {
    vi.mocked(api.read).mockResolvedValue(delegated);
    vi.mocked(WorkspaceSdiApi.status).mockResolvedValue(status(true));
    vi.mocked(api.documents).mockResolvedValue({ hasNext: false, items: [
      { ...doc, status: 'rejected', errorCode: '00404', canCorrectCustomer: true },
    ] });
    const client = new QueryClient();
    render(<QueryClientProvider client={client}><MemoryRouter>
      <RequestInvoice request={{ id: 'r1' }} />
    </MemoryRouter></QueryClientProvider>);
    expect(await screen.findByText('Correggi dati cliente')).toBeVisible();
    fireEvent.click(screen.getByText('Riprova invio'));
    expect(api.retry).not.toHaveBeenCalled();
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Riprova invio' }));
    await waitFor(() => expect(api.retry).toHaveBeenCalledWith('d1'));
  });

  it('keeps SDI delivery distinct from preservation and confirms retry of a rejected document', async () => {
    vi.mocked(api.read).mockResolvedValue(delegated);
    vi.mocked(api.documents).mockResolvedValue({ hasNext: false, items: [
      { ...doc, status: 'rejected', errorCode: '00404', canCorrectCustomer: true },
      { ...doc, id: 'd2', status: 'delivered' },
      { ...doc, id: 'd3', status: 'preserved', preservationReceipt: 'P-123' },
    ] });
    vi.mocked(WorkspaceSdiApi.status).mockResolvedValue(status(true));
    documents();
    expect(await screen.findByText('Codice errore 00404')).toBeInTheDocument();
    expect(await screen.findByText('Correggi dati cliente')).toBeInTheDocument();
    expect(screen.getByText(i18n.t('eInvoice.awaitingReceipt'))).toBeInTheDocument();
    expect(screen.getByText('Ricevuta di conservazione P-123')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Riprova invio'));
    expect(api.retry).not.toHaveBeenCalled();
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Riprova invio' }));
    await waitFor(() => expect(api.retry).toHaveBeenCalledWith('d1'));
    expect(screen.getByText('Codice errore 00404')).toBeInTheDocument();
  });

  it('disallows paid operations from direct URLs without a subscription', async () => {
    vi.mocked(api.read).mockResolvedValue(inactive);
    vi.mocked(api.documents).mockResolvedValue({ hasNext: false, items: [doc, {
      ...doc, id: 'd2', status: 'rejected', canCorrectCustomer: true,
    }] });
    vi.mocked(supplierInvoicesApi.list).mockResolvedValue({ hasNext: false, items: [
      { ...doc, id: 'expired', requestId: null, status: 'delivered', customer: 'Archivio' },
    ] });
    documents('?tab=libere&checkout=success');
    const download = await screen.findByText('Scarica XML');
    await act(async () => { fireEvent.click(download); });
    expect(api.downloadXml).toHaveBeenCalledWith('d1');
    expect(api.profile).not.toHaveBeenCalled();
    expect(supplierInvoicesApi.list).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText(i18n.t('supplierInvoices.archive')));
    const archived = within((await screen.findByText('Archivio')).closest('li')!).getByRole('button', { name: 'Scarica XML' });
    await act(async () => { fireEvent.click(archived); });
    expect(api.downloadXml).toHaveBeenLastCalledWith('expired');
    expect(screen.queryByText('Crea nota di credito')).toBeNull();
    expect(screen.queryByText('Nuova fattura')).toBeNull();
    expect(screen.queryByText('Riprova invio')).toBeNull();
    expect(screen.queryByText('Correggi dati cliente')).toBeNull();
  });

  it('allows archive access but blocks new invoices without a mandate', async () => {
    documents('?tab=libere');
    expect(await screen.findByText(i18n.t('supplierInvoices.complete'))).toBeVisible();
    expect(screen.queryByText('Nuova fattura')).toBeNull();
    expect(supplierInvoicesApi.list).toHaveBeenCalledWith(1);
  });

  it('switches registers on phones and opens an empty standalone invoice only with a valid mandate', async () => {
    vi.stubGlobal('matchMedia', (media: string) => ({
      matches: media === PHONE_QUERY, media, addEventListener: vi.fn(), removeEventListener: vi.fn(),
    }));
    vi.mocked(api.read).mockResolvedValue(delegated);
    vi.mocked(WorkspaceSdiApi.status).mockResolvedValue(status(true));
    const preview = vi.spyOn(supplierInvoicesApi, 'preview');
    documents();
    fireEvent.change(await screen.findByRole('combobox', { name: i18n.t('eInvoice.documents') }), { target: { value: 'libere' } });
    await waitFor(() => expect(supplierInvoicesApi.list).toHaveBeenCalledWith(1));
    fireEvent.click(await screen.findByRole('button', { name: i18n.t('admin.draft.new') }));
    const dialog = within(await screen.findByRole('dialog'));
    fireEvent.click(dialog.getByRole('button', { name: 'Continua' }));
    expect(dialog.getByText(i18n.t('admin.draft.errors.buyer_incomplete'))).toBeVisible();
    expect(preview).not.toHaveBeenCalled();
  });

  it('requires a server preview and explicit approval of the exact standalone document', async () => {
    vi.mocked(api.read).mockResolvedValue(delegated);
    vi.mocked(WorkspaceSdiApi.status).mockResolvedValue(status(true));
    vi.mocked(supplierInvoicesApi.list).mockResolvedValue({ hasNext: false, items: [
      { ...doc, requestId: null, status: 'rejected', canCorrect: true },
    ] });
    vi.spyOn(supplierInvoicesApi, 'draft').mockResolvedValue({
      id: 'd1', date: '2026-01-01', creditForId: null, recipient: {
        name: 'Cliente', vat: '12345678903', fiscalCode: '', street: 'Via Lago', city: 'Milano', postal: '20100',
        province: 'MI', civic: '2', country: 'IT', code: '0000000', pec: '',
      },
      lines: [{ description: 'Consulenza', quantity: 1, unitPrice: 100, vatRate: 22, nature: '' }],
    });
    vi.spyOn(supplierInvoicesApi, 'preview').mockResolvedValue({
      previewHash: 'checked', sandbox: true, xml: '<Fattura/>', net: 100, vat: 22, stamp: 0, total: 122,
    });
    vi.spyOn(supplierInvoicesApi, 'issue').mockResolvedValue(undefined);
    documents('?tab=libere');
    fireEvent.click(await screen.findByText('Correggi documento'));
    fireEvent.click(await screen.findByRole('button', { name: 'Continua' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Anteprima' }));
    const submit = await screen.findByRole('button', { name: 'Simula invio' });
    expect(submit).toBeDisabled();
    expect(supplierInvoicesApi.issue).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('checkbox', { name: /Ho verificato la bozza/ }));
    fireEvent.click(submit);
    await waitFor(() => expect(supplierInvoicesApi.issue).toHaveBeenCalledWith(vi.mocked(supplierInvoicesApi.preview).mock.calls[0][0], 'checked'));
  });
});
