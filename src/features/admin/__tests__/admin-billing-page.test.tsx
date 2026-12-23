import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { toast } from 'sonner';
import type { PlatformInvoice } from '@/api/admin-billing.api';
import i18n from '@/i18n/config';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { AdminBillingPage } from '../admin-billing-page';

const client = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), getBlob: vi.fn() }));
const save = vi.hoisted(() => vi.fn());
vi.mock('@/lib/file-download', () => ({ saveBlobAs: save }));
vi.mock('../components/platform-draft-dialog', () => ({
  PlatformDraftDialog: (props: { invoiceId?: string; creditForId?: string; orgId?: string }) => (
    <output data-testid="draft" data-id={props.invoiceId} data-credit={props.creditForId} data-org={props.orgId} />
  ),
}));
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

function setup(row = invoice, configured = true, search = '', automation = false, staffConsole = false) {
  client.get.mockImplementation(async (url: string) => {
    if (url === '/admin/platform-issuance/settings') return {
      settings: { enabled: configured }, sandbox: true, issuerReady: configured, channelReady: configured, hasToken: configured,
    };
    if (url === base + '/counts') return { all: 96, states: { rejected: 2, review: 3, draft: 4, uncertain: 1 } };
    if (url === base + '/sdi-config') return { configured, providerName: configured ? 'Test SDI' : null };
    if (url === '/admin/platform-issuance/' + row.id + '/storage') return {
      state: row.approvedSandbox ? 'ready' : 'external', sandbox: row.approvedSandbox,
    };
    if (url === base) return { items: [row], totalCount: 45, page: 1, pageSize: 20 };
    if (url === '/admin/platform-fiscal/' + row.id) return {
      invoice: {
        id: row.id, kind: row.automationKind, party: row.orgName, status: row.sdiStatus, automated: true,
        net: row.amountExVat, vat: row.vatAmount, total: row.totalAmount, currency: row.currency, number: row.fiscalNumber,
        assigned: false, commissionAmount: row.commissionAmount, hasDraft: row.hasDraft,
        dispatchState: row.dispatchState, approvedSandbox: row.approvedSandbox, hasReceipt: row.hasReceipt,
        creditForId: row.creditForId, sdiPreservationReceipt: row.sdiPreservationReceipt, sdiPreservedAt: row.sdiPreservedAt,
      },
      movements: [], attempts: [], assignedToMe: false,
    };
    throw new Error(url);
  });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <MemoryRouter initialEntries={['/app/admin/billing' + search]}>
      <QueryClientProvider client={queryClient}>
        <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, platformFiscalAutomation: automation, staffConsole }, isLoading: false }}>
          <AdminBillingPage />
        </FeatureFlagsContext.Provider>
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

async function openInvoice(number = 'CZ-001') {
  const table = await screen.findByRole('table');
  fireEvent.click(within(table).getByRole('button', { name: number }));
  return within(await screen.findByRole('dialog', { name: number }));
}

// The foot of the panel repeats the main action.
const press = (detail: Awaited<ReturnType<typeof openInvoice>>, name: string) => fireEvent.click(detail.getAllByRole('button', { name })[0]);
const manualIssue = 'Registra emissione manuale…';

function upload(name = 'invoice.xml') {
  const file = new File(['<invoice />'], name);
  Object.defineProperty(file, 'arrayBuffer', { value: async () => new TextEncoder().encode('<invoice />').buffer });
  fireEvent.change(screen.getByLabelText('File XML FatturaPA'), { target: { files: [file] } });
  fireEvent.click(screen.getByRole('checkbox', { name: /Ho verificato il documento/ }));
  const send = screen.getByRole('button', { name: 'Invia allo SDI' });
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
      orgId: 'workspace-1', taxReview: true, state: 'failed', page: 2, pageSize: 20, search: 'Rossi',
    }, { signal: expect.anything() });
    fireEvent.click(screen.getByTestId('list-filters-button'));
    fireEvent.change(await screen.findByLabelText('Workspace'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: /^Mostra/ }));
    await waitFor(() => expect(client.get).toHaveBeenCalledWith(base, expect.objectContaining({
      orgId: undefined, taxReview: true, state: 'failed', page: 1, search: 'Rossi',
    }), expect.anything()));
  });

  it('shows where each CasaZen invoice comes from and filters the queue by origin', async () => {
    setup({ ...invoice, automationKind: 'subscription', origin: 'ai_credit' }, true, '?f_origin=ai_credit');
    const table = await screen.findByRole('table');
    expect(client.get).toHaveBeenCalledWith(base, expect.objectContaining({ origin: 'ai_credit' }), expect.anything());
    expect(within(table).getByText(/Ricarica AI/)).toBeVisible();
  });

  it('counts every state of the narrowed register, with the drafts among what is to check', async () => {
    setup(invoice, true, '?chip=review&orgId=workspace-1', false, true);
    await waitFor(() => expect(screen.getByTestId('list-chip-rejected')).toHaveTextContent('Scartata2'));
    expect(screen.getByTestId('list-chip-review')).toHaveTextContent(/7$/);
    expect(screen.getByTestId('list-chip-uncertain')).toHaveTextContent('Esito incerto1');
    expect(client.get).toHaveBeenCalledWith(base + '/counts', expect.objectContaining({ orgId: 'workspace-1' }), expect.anything());
    expect(client.get).toHaveBeenCalledWith(base, expect.objectContaining({ sdiStatus: 'review' }), expect.anything());
  });

  it('names a commission after its month and says who approved it', async () => {
    setup({ ...invoice, automationKind: 'manual', origin: 'commission', commissionPeriod: '2026-11', stripeInvoiceId: null, stripeInvoiceNumber: null,
      events: [{ action: 'approved', at: invoice.createdAt, actorName: 'Sara T.' }] });
    const detail = await openInvoice('Commissioni novembre 2026');
    expect(detail.getByText(/da Sara T\./)).toBeInTheDocument();
  });

  it('ignores an origin the API does not know', async () => {
    setup(invoice, true, '?f_origin=unknown');
    await screen.findByRole('table');
    expect(client.get).toHaveBeenCalledWith(base, expect.objectContaining({ origin: undefined }), expect.anything());
    expect(within(screen.getByRole('table')).getByText(/Abbonamento/)).toBeVisible();
  });

  it('changes the phone status filter while keeping the workspace, query and review scope', async () => {
    setup(invoice, true, '?chip=failed&orgId=workspace-1&f_taxReview=true&page=2&q=Rossi');
    await screen.findByRole('table');
    expect(screen.getByTestId('list-chip-failed')).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByTestId('list-chip-pending'));
    await waitFor(() => expect(client.get).toHaveBeenCalledWith(base, expect.objectContaining({
      orgId: 'workspace-1', taxReview: true, state: 'pending', page: 1, search: 'Rossi',
    }), expect.anything()));
  });

  it('lets staff create a draft while the channel is offline and links to the separate settings page', async () => {
    setup({ ...invoice, vatId: null }, false, '?orgId=workspace-1', true);
    expect(await screen.findByText('Emittente e canale da configurare.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Configura' })).toHaveAttribute('href', '/app/admin/settings/invoicing');
    expect(screen.queryByText(/Invio di file XML esterni/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Nuova fattura' }));
    expect(screen.getByTestId('draft')).toHaveAttribute('data-org', 'workspace-1');
    expect(client.post).not.toHaveBeenCalled();
  });

  it.each([
    [{ vatId: null }, 'Completa dati'],
    [{ taxReviewReason: 'not_collecting' }, 'Verifica IVA'],
    [{ hasDraft: true, sdiStatus: 'review' as const, automationKind: 'manual' }, 'Riprendi bozza'],
    [{ sdiStatus: 'ready' as const, fiscalNumber: 'CZ/2026/42', sdiError: 'provider_unconfigured' }, 'Prepara fattura'],
  ])('opens the current record in the editor for %s', async (changes, label) => {
    setup({ ...invoice, ...changes }, false, '', true);
    const table = await screen.findByRole('table');
    fireEvent.click(within(table).getByRole('button', { name: label }));
    expect(screen.getByTestId('draft')).toHaveAttribute('data-id', invoice.id);
    expect(client.post).not.toHaveBeenCalled();
  });

  it('keeps external reconciliation separate from draft preparation and hides the XML upload', async () => {
    setup(invoice, true, '', true);
    const detail = await openInvoice();
    expect(detail.getAllByRole('button', { name: 'Prepara fattura' })).toHaveLength(2);
    press(detail, 'Altre azioni');
    expect(detail.queryByRole('button', { name: /Invia allo SDI/ })).toBeNull();
    press(detail, manualIssue);
    expect(screen.getByRole('button', { name: 'Registra emissione manuale' })).toBeDisabled();
    expect(client.post).not.toHaveBeenCalled();
  });

  it('opens the fiscal record to review and correct a rejected commission without exposing another send', async () => {
    setup({
      ...invoice, automationKind: 'commission', fiscalNumber: 'CZ/2026/42', fiscalDate: '2026-07-14',
      stripeInvoiceId: null, stripeInvoiceNumber: null, sdiStatus: 'rejected',
    }, true, '?chip=rejected', true);
    expect(screen.getByRole('link', { name: i18n.t('admin.billing.openRegister') })).toHaveAttribute('href', '/app/admin/platform-invoices');
    const detail = await openInvoice('CZ/2026/42');
    expect(client.get).toHaveBeenCalledWith(base, expect.objectContaining({ state: 'rejected' }), expect.anything());
    await detail.findAllByRole('button', { name: 'Correggi scarto' });
    press(detail, 'Correggi scarto');
    expect(screen.getByTestId('draft')).toHaveAttribute('data-id', 'invoice-1');
    expect(client.post).not.toHaveBeenCalled();
    expect(detail.queryByRole('button', { name: /Invia allo SDI/ })).toBeNull();
    expect(detail.queryByRole('button', { name: /Registra emissione|Altre azioni/ })).toBeNull();
  });

  it.each([true, false])('never sends automated invoices through the XML upload when automation is %s', async (enabled) => {
    setup({ ...invoice, automationKind: 'subscription', sdiStatus: 'failed' }, true, '', enabled);
    const detail = await openInvoice();
    if (enabled) {
      expect(await detail.findAllByRole('button', { name: 'Prepara fattura' })).toHaveLength(2);
    } else {
      expect(detail.getByText(i18n.t('admin.billing.automationOff'))).toBeInTheDocument();
      expect(client.get.mock.calls.some(([url]) => url.includes('/platform-fiscal/'))).toBe(false);
    }
    expect(detail.queryByRole('button', { name: /Riprova invio/ })).toBeNull();
    expect(detail.queryByRole('button', { name: /Registra emissione|Altre azioni/ })).toBeNull();
  });

  it('allows only a lookup on Openapi when the outcome is uncertain even without a transmission id', async () => {
    setup({ ...invoice, automationKind: 'subscription', hasDraft: true, fiscalNumber: 'CZ-001', approvedSandbox: true,
      sdiStatus: 'failed', dispatchState: 'uncertain' }, true, '', true);
    client.post.mockResolvedValueOnce(undefined);
    const table = await screen.findByRole('table');
    fireEvent.click(within(table).getByRole('button', { name: 'Verifica invio' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'CZ-001' }));
    fireEvent.click((await dialog.findAllByRole('button', { name: 'Cerca invio su Openapi' }))[0]);
    expect(dialog.queryByRole('button', { name: /Riprova|Ripeti|Registra/ })).toBeNull();
    await waitFor(() => expect(client.post).toHaveBeenCalledWith('/admin/platform-issuance/invoice-1/refresh', undefined, { timeout: 60000 }));
    expect(client.post).toHaveBeenCalledTimes(1);
  });

  it('requires fresh confirmation before retrying an explicitly failed simulation', async () => {
    setup({ ...invoice, automationKind: 'manual', fiscalNumber: 'CZ-001', hasDraft: true, approvedSandbox: true,
      sdiStatus: 'failed', dispatchState: 'failed' }, true, '', true);
    client.post.mockResolvedValueOnce(undefined);
    const detail = await openInvoice();
    fireEvent.click((await detail.findAllByRole('button', { name: 'Ripeti simulazione…' }))[0]);
    const confirmation = within(await screen.findByRole('dialog', { name: 'Ripeti simulazione' }));
    const retry = confirmation.getByRole('button', { name: 'Ripeti simulazione' });
    expect(retry).toBeDisabled();
    fireEvent.click(confirmation.getByRole('checkbox'));
    fireEvent.click(retry);
    await waitFor(() => expect(client.post).toHaveBeenCalledWith('/admin/platform-issuance/invoice-1/retry', undefined, { timeout: 60000 }));
    expect(client.post).toHaveBeenCalledTimes(1);
  });

  it('displays the timeline and outcome report and allows a linked credit without another submission', async () => {
    const report = new Blob(['{}']);
    client.getBlob.mockResolvedValueOnce(report);
    setup({ ...invoice, automationKind: 'manual', fiscalNumber: 'CZ-001', hasDraft: true, hasReceipt: true,
      approvedSandbox: true, dispatchState: 'delivered', sdiStatus: 'delivered', events: [{ action: 'approved', at: invoice.createdAt }] }, true, '', true);
    const detail = await openInvoice();
    expect(await detail.findByText('Versione approvata')).toBeVisible();
    fireEvent.click(await detail.findByRole('button', { name: 'Scarica esito' }));
    await waitFor(() => expect(save).toHaveBeenCalledWith(report, 'esito-invoice-1.json'));
    expect(detail.getByText('Simulazione riuscita')).toBeInTheDocument();
    press(detail, 'Altre azioni');
    expect(detail.queryByRole('button', { name: 'Registra conservazione' })).toBeNull();
    fireEvent.click(detail.getByRole('button', { name: 'Crea nota di credito' }));
    expect(screen.getByTestId('draft')).toHaveAttribute('data-credit', invoice.id);
    expect(client.post).not.toHaveBeenCalled();
  });

  it('requires a receipt reference and explicit confirmation to record external preservation after non-delivery', async () => {
    setup({ ...invoice, automationKind: 'credit', creditForId: 'original', fiscalNumber: 'CZ-001', hasDraft: true,
      approvedSandbox: false, dispatchState: 'non_delivery', sdiStatus: 'delivered' }, true, '', true);
    const detail = await openInvoice();
    expect(await detail.findByText(/Avvisa il cliente/)).toBeInTheDocument();
    expect(detail.queryByRole('button', { name: /Riprova|Crea nota/ })).toBeNull();
    fireEvent.click(await detail.findByRole('button', { name: 'Registra conservazione' }));
    const confirmation = within(await screen.findByRole('dialog', { name: 'Registra conservazione' }));
    const submit = confirmation.getByRole('button', { name: 'Registra conservazione' });
    fireEvent.change(confirmation.getByLabelText('Riferimento della ricevuta'), { target: { value: ' ref-1 ' } });
    expect(submit).toBeDisabled();
    fireEvent.click(confirmation.getByRole('checkbox'));
    fireEvent.click(submit);
    await waitFor(() => expect(client.post).toHaveBeenCalledWith('/admin/platform-issuance/invoice-1/preservation', { reference: 'ref-1' }));
  });

  it('keeps OSS invoices out of the assisted XML channel', async () => {
    setup({ ...invoice, ossApplied: true });
    const detail = await openInvoice();
    expect(detail.getByText(i18n.t('admin.billing.ossHint'))).toBeInTheDocument();
    expect(detail.queryByRole('button', { name: /Invia allo SDI/ })).toBeNull();
  });

  it('requires a checked declaration and non-blank reference for manual issue, without a provider', async () => {
    setup(invoice, false);
    const detail = await openInvoice();
    expect(detail.getByRole('link', { name: 'Rossi Srl' })).toHaveAttribute('href', '/app/admin/workspaces?q=workspace-1');
    expect(detail.queryByRole('button', { name: /Invia allo SDI/ })).toBeNull();
    press(detail, manualIssue);
    const register = screen.getByRole('button', { name: 'Registra emissione manuale' });
    const input = screen.getByLabelText('Riferimento');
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
    expect(detail.queryByRole('button', { name: /Invia allo SDI/ })).toBeNull();
  });

  it.each(['submitted', 'manual_issued'] as const)('offers no reissue for %s', async (sdiStatus) => {
    setup({ ...invoice, sdiStatus, sdiTransmissionId: 'REF-123' });
    const detail = await openInvoice();
    expect(detail.getByText('REF-123')).toBeInTheDocument();
    expect(detail.queryByRole('button', { name: /Invia allo SDI/ })).toBeNull();
    expect(detail.queryByRole('button', { name: /Registra emissione|Altre azioni/ })).toBeNull();
  });

  it('checks the provider only on request, distinguishing rejection, unavailable status and delivery', async () => {
    setup({ ...invoice, sdiStatus: 'submitted', sdiTransmissionId: 'REF-123' });
    const detail = await openInvoice();
    const check = detail.getByRole('button', { name: 'Verifica esito SDI' });
    expect(client.get).toHaveBeenCalledTimes(2);
    client.get.mockResolvedValueOnce({ status: 'rejected', errorCode: '00404' });
    fireEvent.click(check);
    expect(await detail.findByText('Codice di scarto 00404')).toBeInTheDocument();
    expect(client.get).toHaveBeenCalledWith(base + '/invoice-1/sdi-status', undefined, { signal: expect.anything() });
    client.get.mockRejectedValueOnce(new Error('unavailable'));
    fireEvent.click(check);
    expect(await detail.findByText(/Esito SDI non disponibile/)).toBeInTheDocument();
    expect(detail.queryByText('Codice di scarto 00404')).toBeNull();
    client.get.mockResolvedValueOnce({ status: 'delivered', errorCode: null });
    fireEvent.click(check);
    expect(await detail.findByText(/conferma la consegna/)).toBeInTheDocument();
    expect(client.post).not.toHaveBeenCalled();
  });

  it('rejects invalid files locally and submits the selected XML with explicit confirmation', async () => {
    setup();
    const detail = await openInvoice();
    press(detail, 'Invia allo SDI con XML…');
    expect(screen.getByRole('button', { name: 'Invia allo SDI' })).toBeDisabled();
    upload('invoice.pdf');
    expect(await screen.findByText(/Scegli un file .xml/)).toBeInTheDocument();
    expect(client.post).not.toHaveBeenCalled();
    client.post.mockResolvedValueOnce({ ...invoice, sdiStatus: 'submitted' });
    upload();
    await waitFor(() => expect(client.post).toHaveBeenCalledWith(base + '/invoice-1/sdi-submit', { xml: '<invoice />' }, { timeout: 60_000 }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith(expect.stringContaining('Verifica l’esito SDI')));
  });

  it('keeps validation failures in the form and does not report a rejected retry as sent', async () => {
    setup({ ...invoice, sdiStatus: 'failed' });
    const detail = await openInvoice();
    press(detail, 'Riprova invio…');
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
