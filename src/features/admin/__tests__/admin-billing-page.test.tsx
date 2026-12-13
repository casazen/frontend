import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { toast } from 'sonner';
import type { PlatformInvoice } from '@/api/admin-billing.api';
import i18n from '@/i18n/config';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { AdminBillingPage } from '../admin-billing-page';

const client = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/api/client', () => ({ ApiClient: client }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const base = '/admin/platform-invoices';
const invoice: PlatformInvoice = {
  automationKind: null, fiscalNumber: null, fiscalDate: null, commissionAmount: null,
  id: 'invoice-1', stripeInvoiceId: 'in_1', stripeInvoiceNumber: 'CZ-001',
  orgId: 'workspace-1', orgName: 'Rossi Srl', currency: 'eur', amountExVat: 50, vatAmount: 11,
  totalAmount: 61, vatTreatment: 'taxed', ossApplied: false, customerCountry: 'IT', taxCountry: 'IT',
  vatRatePercent: 22, taxabilityReasons: null, customerVatIdVerification: null, taxReviewReason: null,
  sdiStatus: 'manual_required', sdiTransmissionId: null, sdiError: null, sdiStatusUpdatedAt: null,
  vatId: 'IT12345678901', sdiRecipientCode: '0000000', pecEmail: null, fiscalCode: null,
  createdAt: '2026-07-14T00:00:00Z',
};

function setup(row = invoice, configured = true, search = '', automation = false) {
  client.get.mockImplementation(async (url: string) => {
    if (url === base + '/sdi-config') return { configured, providerName: configured ? 'Test SdI' : null };
    if (url === base) return { items: [row], totalCount: 45, page: 1, pageSize: 20 };
    if (url === '/admin/platform-fiscal/' + row.id) return {
      invoice: {
        id: row.id, kind: row.automationKind, party: row.orgName, status: row.sdiStatus, automated: true,
        net: row.amountExVat, vat: row.vatAmount, total: row.totalAmount, currency: row.currency, number: row.fiscalNumber,
        assigned: false, commissionAmount: row.commissionAmount,
      },
      movements: [], attempts: [], assignedToMe: false,
    };
    throw new Error(url);
  });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <MemoryRouter initialEntries={['/app/admin/billing' + search]}>
      <QueryClientProvider client={queryClient}>
        <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, platformFiscalAutomation: automation }, isLoading: false }}>
          <AdminBillingPage />
        </FeatureFlagsContext.Provider>
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

async function openInvoice(number = 'CZ-001') {
  const table = await screen.findByRole('table');
  fireEvent.click(within(table).getByRole('button', { name: number }));
  return within(await screen.findByRole('dialog', { name: 'Fattura ' + number }));
}

function upload(name = 'invoice.xml') {
  const file = new File(['<invoice />'], name);
  Object.defineProperty(file, 'arrayBuffer', { value: async () => new TextEncoder().encode('<invoice />').buffer });
  fireEvent.change(screen.getByLabelText('File XML FatturaPA'), { target: { files: [file] } });
  fireEvent.click(screen.getByRole('checkbox', { name: /Ho verificato il documento/ }));
  const send = screen.getByRole('button', { name: 'Conferma invio' });
  expect(send).toBeEnabled();
  // jsdom's file input validity still reads an empty FileList after fireEvent.change.
  fireEvent.submit(send.closest('form')!);
}

describe('AdminBillingPage', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await i18n.changeLanguage('it');
  });

  it('passes dashboard and workspace filters to the SaaS invoice queue, resetting page on filter change', async () => {
    setup(invoice, true, '?chip=failed&orgId=workspace-1&f_taxReview=true&page=2&q=Rossi');
    await screen.findByRole('table');
    expect(client.get).toHaveBeenCalledWith(base, {
      orgId: 'workspace-1', taxReview: true, sdiStatus: 'failed', page: 2, pageSize: 20, search: 'Rossi',
    }, { signal: expect.anything() });
    fireEvent.click(screen.getByRole('button', { name: /Rimuovi filtro workspace/ }));
    await waitFor(() => expect(client.get).toHaveBeenCalledWith(base, expect.objectContaining({
      orgId: undefined, taxReview: true, sdiStatus: 'failed', page: 1, search: 'Rossi',
    }), expect.anything()));
  });

  it('uses the fiscal register to claim a rejected automated commission without exposing another send', async () => {
    setup({
      ...invoice, automationKind: 'commission', fiscalNumber: 'CZ/2026/42', fiscalDate: '2026-07-14',
      stripeInvoiceId: null, stripeInvoiceNumber: null, sdiStatus: 'rejected',
    }, true, '?chip=rejected', true);
    expect(screen.getByRole('link', { name: i18n.t('admin.billing.openRegister') })).toHaveAttribute('href', '/app/admin/platform-invoices');
    const detail = await openInvoice('CZ/2026/42');
    expect(client.get).toHaveBeenCalledWith(base, expect.objectContaining({ sdiStatus: 'rejected' }), expect.anything());
    client.post.mockResolvedValueOnce(undefined);
    fireEvent.click(await detail.findByRole('button', { name: i18n.t('platformFiscal.claim') }));
    await waitFor(() => expect(client.post).toHaveBeenCalledWith('/admin/platform-fiscal/invoice-1/actions/claim', expect.anything()));
    expect(detail.queryByRole('button', { name: 'Invia allo SdI' })).toBeNull();
    expect(detail.queryByRole('button', { name: 'Registra emissione manuale' })).toBeNull();
  });

  it.each([true, false])('never sends automated invoices through the XML upload when automation is %s', async (enabled) => {
    setup({ ...invoice, automationKind: 'subscription', sdiStatus: 'failed' }, true, '', enabled);
    const detail = await openInvoice();
    if (enabled) {
      expect(await detail.findByRole('button', { name: i18n.t('platformFiscal.retry') })).toBeInTheDocument();
    } else {
      expect(detail.getByText(i18n.t('admin.billing.automationOff'))).toBeInTheDocument();
      expect(client.get.mock.calls.some(([url]) => url.includes('/platform-fiscal/'))).toBe(false);
    }
    expect(detail.queryByRole('button', { name: 'Riprova invio SdI' })).toBeNull();
    expect(detail.queryByRole('button', { name: 'Registra emissione manuale' })).toBeNull();
  });

  it('keeps OSS invoices out of the assisted XML channel', async () => {
    setup({ ...invoice, ossApplied: true });
    const detail = await openInvoice();
    expect(detail.getByText(i18n.t('admin.billing.ossHint'))).toBeInTheDocument();
    expect(detail.queryByRole('button', { name: 'Invia allo SdI' })).toBeNull();
  });

  it('requires a checked declaration and non-blank reference for manual issue, without a provider', async () => {
    setup(invoice, false);
    const detail = await openInvoice();
    expect(detail.getByRole('link', { name: 'Rossi Srl' })).toHaveAttribute('href', '/app/admin/workspaces?q=workspace-1');
    expect(detail.queryByRole('button', { name: 'Invia allo SdI' })).toBeNull();
    fireEvent.click(detail.getByRole('button', { name: 'Registra emissione manuale' }));
    const register = screen.getByRole('button', { name: 'Registra emissione' });
    const input = screen.getByLabelText('Riferimento di emissione');
    fireEvent.change(input, { target: { value: '  ' } });
    expect(register).toBeDisabled();
    fireEvent.change(input, { target: { value: '  reference-1 ' } });
    expect(register).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox', { name: /Ho verificato i dati fiscali/ }));
    client.post.mockResolvedValueOnce({ ...invoice, sdiStatus: 'manual_issued' });
    fireEvent.click(register);
    await waitFor(() => expect(client.post).toHaveBeenCalledWith(base + '/invoice-1/sdi-manual-issued', { reference: 'reference-1' }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Emissione manuale registrata.'));
    expect(client.post).toHaveBeenCalledTimes(1);
  });

  it('blocks submission when tax review is required', async () => {
    setup({ ...invoice, taxReviewReason: 'multiple_tax_rates' });
    const detail = await openInvoice();
    expect(detail.getByText('Più aliquote IVA')).toBeInTheDocument();
    expect(detail.queryByRole('button', { name: 'Invia allo SdI' })).toBeNull();
  });

  it.each(['submitted', 'manual_issued'] as const)('offers no reissue for %s', async (sdiStatus) => {
    setup({ ...invoice, sdiStatus, sdiTransmissionId: 'REF-123' });
    const detail = await openInvoice();
    expect(detail.getByText('REF-123')).toBeInTheDocument();
    expect(detail.queryByRole('button', { name: 'Invia allo SdI' })).toBeNull();
    expect(detail.queryByRole('button', { name: 'Registra emissione manuale' })).toBeNull();
  });

  it('checks the provider only on request, distinguishing rejection, unavailable status and delivery', async () => {
    setup({ ...invoice, sdiStatus: 'submitted', sdiTransmissionId: 'REF-123' });
    const detail = await openInvoice();
    const check = detail.getByRole('button', { name: 'Verifica esito SdI' });
    expect(client.get).toHaveBeenCalledTimes(2);
    client.get.mockResolvedValueOnce({ status: 'rejected', errorCode: '00404' });
    fireEvent.click(check);
    expect(await detail.findByText('Codice di scarto 00404')).toBeInTheDocument();
    expect(client.get).toHaveBeenCalledWith(base + '/invoice-1/sdi-status', undefined, { signal: expect.anything() });
    client.get.mockRejectedValueOnce(new Error('unavailable'));
    fireEvent.click(check);
    expect(await detail.findByText(/Esito SdI non disponibile/)).toBeInTheDocument();
    expect(detail.queryByText('Codice di scarto 00404')).toBeNull();
    client.get.mockResolvedValueOnce({ status: 'delivered', errorCode: null });
    fireEvent.click(check);
    expect(await detail.findByText(/conferma la consegna/)).toBeInTheDocument();
    expect(client.post).not.toHaveBeenCalled();
  });

  it('rejects invalid files locally and submits the selected XML with explicit confirmation', async () => {
    setup();
    const detail = await openInvoice();
    fireEvent.click(detail.getByRole('button', { name: 'Invia allo SdI' }));
    expect(screen.getByRole('button', { name: 'Conferma invio' })).toBeDisabled();
    upload('invoice.pdf');
    expect(await screen.findByText(/Scegli un file .xml/)).toBeInTheDocument();
    expect(client.post).not.toHaveBeenCalled();
    client.post.mockResolvedValueOnce({ ...invoice, sdiStatus: 'submitted' });
    upload();
    await waitFor(() => expect(client.post).toHaveBeenCalledWith(base + '/invoice-1/sdi-submit', { xml: '<invoice />' }, { timeout: 60_000 }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith(expect.stringContaining('Verifica l’esito SdI')));
  });

  it('keeps validation failures in the form and does not report a rejected retry as sent', async () => {
    setup({ ...invoice, sdiStatus: 'failed' });
    const detail = await openInvoice();
    fireEvent.click(detail.getByRole('button', { name: 'Riprova invio SdI' }));
    client.post.mockRejectedValueOnce({ isAxiosError: true, response: { status: 422, data: { detail: 'Dati non corrispondenti.' } } });
    upload();
    expect(await screen.findByText('Dati non corrispondenti.')).toBeInTheDocument();
    client.post.mockResolvedValueOnce({ ...invoice, sdiStatus: 'failed' });
    upload();
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(toast.success).not.toHaveBeenCalled();
    expect(client.post).toHaveBeenCalledTimes(2);
  });
});
