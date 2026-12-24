import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { toast } from 'sonner';
import i18n from '@/i18n/config';
import { AxiosError, AxiosHeaders } from 'axios';
import axios from '@/lib/axios';
import { resetStripeTransferAttempts } from '@/features/bank-transfer/transfer-attempt';
import { freezeClock } from '@/test/clock';
import { TenantContractPage } from '../tenant-contract-page';
import { TenantDocumentsPage } from '../tenant-documents-page';
import { TenantDuesPage } from '../tenant-dues-page';
import { TenantMaintenanceDetailPage, TenantMaintenanceFormPage, TenantMaintenanceListPage } from '../tenant-maintenance-pages';

vi.mock('@/lib/axios', () => ({ default: { get: vi.fn(), post: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/features/public-booking/components/stripe-intent-payment', () => ({
  StripeIntentPayment: () => <div data-testid="sepa-payment-form" />,
}));

const get = vi.mocked(axios.get);
const post = vi.mocked(axios.post);

const area = {
  contract: { id: 'lease-1', label: 'Contratto Via Roma', status: 'Active', startDate: '2026-01-01', endDate: '2027-12-31', role: 'TenantPrimary' },
  property: { id: 'prop-1', name: 'Via Roma 12', address: 'Via Roma 12, Roma' },
  dues: [
    {
      id: 'due-1',
      periodStart: '2026-11-01',
      periodEnd: '2026-11-30',
      dueDate: '2026-11-05',
      currency: 'EUR',
      amount: 1050,
      status: 'Scheduled',
      isOverdue: false,
      components: [
        { kind: 'Rent', amount: 900 },
        { kind: 'CondominiumAdvance', amount: 150 },
      ],
      bank: {
        accountHolder: 'Maria Bianchi',
        iban: 'IT60X0542811101000000123456',
        amount: 1050,
        dueDate: '2026-11-05',
        reference: 'CZ-2026-11-ABC',
      },
      declaration: null,
    },
  ],
  documents: [],
  emergency: { instructions: 'Chiama il numero di reperibilità.', contacts: [{ name: 'Gestore', phone: '+39 333 0000000' }] },
  maintenanceCategories: ['plumbing'],
};

function renderAt(path: string, element: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <I18nextProvider i18n={i18n}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/portale-conduttore/contratti/:leaseId" element={element} />
            <Route path="/portale-conduttore/contratti/:leaseId/scadenze/:dueId?" element={element} />
            <Route path="/portale-conduttore/contratti/:leaseId/documenti" element={element} />
            <Route path="/portale-conduttore/contratti/:leaseId/manutenzione" element={element} />
            <Route path="/portale-conduttore/contratti/:leaseId/manutenzione/nuova" element={element} />
            <Route path="/portale-conduttore/contratti/:leaseId/manutenzione/:requestId" element={element} />
          </Routes>
        </MemoryRouter>
      </I18nextProvider>
    </QueryClientProvider>,
  );
}

describe('tenant area', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
    });
  });

  afterEach(() => {
    cleanup();
    resetStripeTransferAttempts();
    vi.clearAllMocks();
    vi.useRealTimers();
  });

  it('shows the annual condominium report and the adjusted installment', async () => {
    get.mockResolvedValue({ data: { ...area,
      condominiumReports: [{ id: 'settlement-1', periodLabel: '2025/2026', periodEnd: '2026-05-31', recoverable: 2160, advances: 1800, prior: 0, balance: 360 }],
      dues: [{ ...area.dues[0], amount: 830, components: [{ kind: 'Rent', amount: 650 }, { kind: 'CondominiumAdvance', amount: 180, description: 'Preventivo 2026/2027 · conguaglio esercizio precedente ripartito' }] }],
    } });
    renderAt('/portale-conduttore/contratti/lease-1/scadenze', <TenantDuesPage />);
    const report = await screen.findByTestId('tenant-condominium-report', {}, { timeout: 15000 });
    expect(report).toHaveTextContent('2025/2026');
    expect(report).toHaveTextContent(/360,00/);
    expect(report).toHaveTextContent(/180,00/);
    expect(report).toHaveTextContent(/830,00/);
  });

  it('shows the breakdown and the bank details, and a transfer declaration does not mark the installment paid', async () => {
    freezeClock('2026-01-15T23:30:00Z');
    get.mockResolvedValue({ data: area });
    post.mockResolvedValue({
      data: {
        id: 'decl-1',
        status: 'Submitted',
        amount: 1050,
        transferDate: '2026-11-04',
        submittedAt: '2026-11-04T10:00:00Z',
        bankReference: null,
      },
    });

    renderAt('/portale-conduttore/contratti/lease-1/scadenze/due-1', <TenantDuesPage />);

    expect(await screen.findByTestId('tenant-bank-reference')).toHaveTextContent('CZ-2026-11-ABC');
    expect(screen.getByTestId('rent-composition-rent')).toHaveTextContent(/900,00/);
    expect(screen.getByTestId('rent-composition-condominiumAdvance')).toHaveTextContent(/150,00/);
    expect(screen.getByTestId('rent-composition-total')).toHaveTextContent(/1\.?050,00/);
    expect(screen.getByTestId('tenant-due-status')).toHaveTextContent('Da pagare');

    fireEvent.click(screen.getByTestId('tenant-copy-reference'));
    await waitFor(() => expect(navigator.clipboard.writeText).toHaveBeenCalledWith('CZ-2026-11-ABC'));
    expect(screen.getByLabelText('Data del bonifico')).toHaveValue('2026-01-16');

    fireEvent.click(screen.getByTestId('tenant-declare-transfer'));

    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const [url, body] = post.mock.calls[0];
    expect(url).toBe('/tenant-area/contracts/lease-1/dues/due-1/declarations');
    expect(url).not.toContain('mark-paid');
    expect(body).toMatchObject({ amount: 1050, transferDate: '2026-01-16' });
    expect(await screen.findByTestId('tenant-declaration-status')).toHaveTextContent('Inviata');
    expect(screen.getByTestId('tenant-due-status')).toHaveTextContent('Da pagare');
    expect(screen.queryByText('Pagata')).not.toBeInTheDocument();
  });

  it('sends a maintenance request to the manager and shows a simplified status without supplier terms', async () => {
    get.mockImplementation((url: string) => {
      if (String(url).endsWith('/maintenance/req-1')) {
        return Promise.resolve({
          data: {
            id: 'req-1',
            category: 'plumbing',
            urgency: 'Normal',
            description: 'Perde acqua dal lavello',
            submittedAt: '2026-11-07',
            status: 'PresoInCarico',
            supplierName: 'Idraulica Rossi',
            priceCents: 18000,
            messages: [{ id: 'm2', from: 'Supplier', body: 'Preventivo 180 euro' }],
          },
        });
      }
      return Promise.resolve({ data: area });
    });

    renderAt('/portale-conduttore/contratti/lease-1/manutenzione/req-1', <TenantMaintenanceDetailPage />);

    expect(await screen.findByTestId('tenant-request-status')).toHaveTextContent('Presa in carico dal gestore');
    expect(screen.getByText('Perde acqua dal lavello')).toBeInTheDocument();
    expect(screen.queryByText(/Rossi/)).not.toBeInTheDocument();
    expect(screen.queryByText(/180/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Preventivo/)).not.toBeInTheDocument();
    expect(screen.getAllByTestId('tenant-request-status')).toHaveLength(1);
    expect(screen.getByTestId('tenant-request-status')).toHaveClass('rounded-full');
    expect(screen.getByRole('heading', { level: 1 }).parentElement).toContainElement(screen.getByTestId('tenant-request-status'));
    expect(screen.queryByText(/La richiesta va al gestore del contratto/)).not.toBeInTheDocument();
  });

  it('says where the request goes in the form only', async () => {
    get.mockResolvedValue({ data: area });
    renderAt('/portale-conduttore/contratti/lease-1/manutenzione/nuova', <TenantMaintenanceFormPage />);

    expect(await screen.findByText(/La richiesta va al gestore del contratto/)).toBeInTheDocument();
  });

  it('uses the empty state of the app when there is no request, and lists the requests with their state otherwise', async () => {
    get.mockImplementation((url: string) => Promise.resolve({ data: String(url).endsWith('/maintenance') ? { items: [] } : area }));
    renderAt('/portale-conduttore/contratti/lease-1/manutenzione', <TenantMaintenanceListPage />);

    expect(await screen.findByRole('heading', { level: 2, name: 'Nessuna richiesta.' })).toBeInTheDocument();
    expect(screen.getByText(/arriva al gestore del contratto e qui ne segui lo stato/)).toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Nuova richiesta' })).toHaveAttribute('href', '/portale-conduttore/contratti/lease-1/manutenzione/nuova');
  });

  it('asks for category, urgency, description and attachments, and posts them to the manager', async () => {
    get.mockResolvedValue({ data: area });
    post.mockResolvedValue({
      data: {
        id: 'req-2',
        category: 'plumbing',
        urgency: 'Emergency',
        description: 'Perdita importante',
        status: 'Sent',
        updates: [],
        attachments: [],
      },
    });

    renderAt('/portale-conduttore/contratti/lease-1/manutenzione/nuova', <TenantMaintenanceFormPage />);

    expect(await screen.findByLabelText('Categoria')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Urgenza'), { target: { value: 'Emergency' } });
    expect(screen.getByTestId('tenant-emergency')).toHaveTextContent('non significa che qualcuno stia già intervenendo');
    expect(screen.getByTestId('tenant-emergency')).toHaveTextContent('+39 333 0000000');
    fireEvent.change(screen.getByLabelText('Descrizione'), { target: { value: 'Perdita importante' } });
    fireEvent.click(screen.getByTestId('tenant-maintenance-submit'));

    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const [url, body] = post.mock.calls[0];
    expect(url).toBe('/tenant-area/contracts/lease-1/maintenance');
    expect(body).toBeInstanceOf(FormData);
    const form = body as FormData;
    expect(form.get('category')).toBe('plumbing');
    expect(form.get('urgency')).toBe('Emergency');
    expect(form.get('description')).toBe('Perdita importante');
    expect(toast.success).toHaveBeenCalled();
  });

  it('resets the declaration when another due is opened', async () => {
    const second = {
      ...area.dues[0],
      id: 'due-2',
      amount: 200,
      bank: { ...area.dues[0].bank, amount: 200, reference: 'CZ-DUE-2' },
    };
    get.mockResolvedValue({ data: { ...area, dues: [area.dues[0], second] } });

    renderAt('/portale-conduttore/contratti/lease-1/scadenze/due-1', <TenantDuesPage />);

    const amount = await screen.findByLabelText('Importo del bonifico');
    fireEvent.change(amount, { target: { value: '1' } });
    fireEvent.click(screen.getByTestId('tenant-due-due-2'));

    expect(await screen.findByLabelText('Importo del bonifico')).toHaveValue('200');
    expect(screen.getByTestId('tenant-bank-reference')).toHaveTextContent('CZ-DUE-2');
  });

  it('always keeps manual transfer alongside SEPA', async () => {
    get.mockResolvedValue({ data: area });

    renderAt('/portale-conduttore/contratti/lease-1/scadenze/due-1', <TenantDuesPage />);

    expect(await screen.findByTestId('tenant-bank')).toHaveTextContent('IT60X0542811101000000123456');
    expect(screen.getByTestId('tenant-bank-reference')).toHaveTextContent('CZ-2026-11-ABC');
    expect(screen.getByTestId('tenant-declare-transfer')).toHaveTextContent('Ho effettuato il bonifico');
    expect(screen.getByTestId('tenant-sepa-payment')).toHaveTextContent('1.051,00');
    expect(screen.queryByTestId('stripe-link-account')).not.toBeInTheDocument();
    expect(screen.queryByText('Accetta e continua')).not.toBeInTheDocument();
    expect(screen.getByTestId('tenant-due-status')).toHaveTextContent('Da pagare');
  });

  it.each(['Paid', 'Cancelled'])('does not offer a transfer declaration when the installment is %s', async (status) => {
    get.mockResolvedValue({ data: { ...area, dues: [{ ...area.dues[0], status }] } });

    renderAt('/portale-conduttore/contratti/lease-1/scadenze/due-1', <TenantDuesPage />);

    expect(await screen.findByTestId('tenant-due-detail')).toBeInTheDocument();
    expect(screen.queryByTestId('tenant-declaration-form')).not.toBeInTheDocument();
    expect(screen.queryByTestId('stripe-bank-transfer')).not.toBeInTheDocument();
    expect(screen.queryByTestId('tenant-declaration-note')).not.toBeInTheDocument();
  });

  it('explains a condominium advance and a settlement credit, and keeps the due unpaid', async () => {
    get.mockResolvedValue({
      data: {
        ...area,
        dues: [
          {
            ...area.dues[0],
            amount: 970,
            residual: 970,
            components: [
              { kind: 'Rent', amount: 900 },
              { kind: 'CondominiumAdvance', amount: 150 },
              { kind: 'CondominiumSettlement', amount: -80 },
            ],
          },
        ],
      },
    });

    renderAt('/portale-conduttore/contratti/lease-1/scadenze/due-1', <TenantDuesPage />);

    expect(await screen.findByTestId('tenant-advance-note')).toHaveTextContent('già dentro questa scadenza');
    expect(screen.getByTestId('tenant-settlement-note')).toHaveTextContent('è un credito');
    expect(screen.getByTestId('tenant-due-amount')).toHaveTextContent(/970,00/);
    expect(screen.getByTestId('tenant-due-status')).toHaveTextContent('Da pagare');
    expect(screen.getByTestId('tenant-sepa')).toHaveTextContent('IBAN');
    expect(screen.getByTestId('tenant-sepa-payment')).toHaveTextContent('971,00');
    expect(screen.getByTestId('tenant-manual')).toBeInTheDocument();
  });

  it('does not ask for a payment when the residual is settled', async () => {
    get.mockResolvedValue({
      data: {
        ...area,
        dues: [
          {
            ...area.dues[0],
            amount: 0,
            residual: 0,
            components: [
              { kind: 'Rent', amount: 100 },
              { kind: 'CondominiumSettlement', amount: -100 },
            ],
          },
        ],
      },
    });

    renderAt('/portale-conduttore/contratti/lease-1/scadenze/due-1', <TenantDuesPage />);

    expect(await screen.findByTestId('tenant-due-settled')).toHaveTextContent('Sei in pari');
    expect(screen.queryByTestId('tenant-sepa')).not.toBeInTheDocument();
    expect(screen.queryByTestId('tenant-declaration-form')).not.toBeInTheDocument();
  });

  it('shows the failed debit and keeps SEPA and the manual transfer', async () => {
    get.mockResolvedValue({ data: { ...area, dues: [{ ...area.dues[0], status: 'Failed' }] } });

    renderAt('/portale-conduttore/contratti/lease-1/scadenze/due-1', <TenantDuesPage />);

    expect(await screen.findByTestId('tenant-due-failed')).toHaveTextContent('bonifico manuale');
    expect(screen.getByTestId('tenant-due-status')).toHaveTextContent('Addebito non riuscito');
    expect(screen.getByTestId('tenant-sepa-payment')).toBeInTheDocument();
    expect(screen.getByTestId('tenant-declare-transfer')).toBeInTheDocument();
  });

  it('keeps SEPA off a due that is not in euro and shows the manual transfer', async () => {
    get.mockResolvedValue({ data: { ...area, dues: [{ ...area.dues[0], currency: 'CHF' }] } });

    renderAt('/portale-conduttore/contratti/lease-1/scadenze/due-1', <TenantDuesPage />);

    expect(await screen.findByTestId('tenant-sepa-unavailable')).toHaveTextContent('solo in euro');
    expect(screen.queryByTestId('stripe-bank-transfer')).not.toBeInTheDocument();
    expect(screen.getByTestId('tenant-manual')).toBeInTheDocument();
  });

  it('shows the declaration error and leaves the due unpaid', async () => {
    get.mockResolvedValue({ data: area });
    post.mockRejectedValue(new Error('down'));

    renderAt('/portale-conduttore/contratti/lease-1/scadenze/due-1', <TenantDuesPage />);

    fireEvent.click(await screen.findByTestId('tenant-declare-transfer'));

    expect(await screen.findByTestId('tenant-declaration-error')).toHaveTextContent('Non riesco a registrare la dichiarazione');
    expect(screen.getByTestId('tenant-due-status')).toHaveTextContent('Da pagare');
  });

  it('uses an empty state when there is no due', async () => {
    get.mockResolvedValue({ data: { ...area, dues: [] } });

    renderAt('/portale-conduttore/contratti/lease-1/scadenze', <TenantDuesPage />);

    expect(await screen.findByTestId('tenant-dues-empty')).toHaveTextContent('Nessuna scadenza');
    expect(screen.queryByTestId('tenant-sepa')).not.toBeInTheDocument();
  });

  it('shows the totals only when more than one due is open', async () => {
    const paid = { ...area.dues[0], id: 'due-0', dueDate: '2026-10-05', status: 'Paid', amount: 900, amountPaid: 900, residual: 0, components: [{ kind: 'Rent', amount: 900 }] };
    const second = { ...area.dues[0], id: 'due-2', dueDate: '2026-12-05', amount: 200, residual: 200, components: [{ kind: 'Rent', amount: 200 }] };
    get.mockResolvedValue({ data: { ...area, dues: [paid, area.dues[0]] } });
    renderAt('/portale-conduttore/contratti/lease-1/scadenze', <TenantDuesPage />);

    expect(await screen.findByTestId('tenant-due-due-1')).toBeInTheDocument();
    expect(screen.queryByTestId('tenant-payment-report')).not.toBeInTheDocument();

    cleanup();
    get.mockResolvedValue({ data: { ...area, dues: [paid, area.dues[0], second] } });
    renderAt('/portale-conduttore/contratti/lease-1/scadenze', <TenantDuesPage />);

    expect(await screen.findByTestId('tenant-payment-report')).toBeInTheDocument();
    expect(screen.getByTestId('tenant-report-open')).toHaveTextContent(/1\.?250,00/);
    expect(screen.getByTestId('tenant-report-paid')).toHaveTextContent(/900,00/);
  });

  it('has no lead under the title and puts the debit settings after the list of dues', async () => {
    get.mockResolvedValue({ data: area });
    renderAt('/portale-conduttore/contratti/lease-1/scadenze', <TenantDuesPage />);

    const list = await screen.findByRole('list', { name: 'Scadenze' });
    expect(screen.queryByText(/Qui vedi se hai pagato/)).not.toBeInTheDocument();
    expect(list.compareDocumentPosition(screen.getByTestId('tenant-sepa-settings')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('keeps one filled button on a due: the SEPA payment, or the declaration when it is the only way to pay', async () => {
    get.mockResolvedValue({ data: area });
    renderAt('/portale-conduttore/contratti/lease-1/scadenze/due-1', <TenantDuesPage />);

    expect(await screen.findByRole('button', { name: 'Paga con SEPA' })).toHaveClass('bg-primary');
    expect(screen.getByTestId('tenant-declare-transfer')).not.toHaveClass('bg-primary');
    expect(screen.getByTestId('tenant-declare-transfer')).toHaveClass('border-input');

    cleanup();
    get.mockResolvedValue({ data: { ...area, dues: [{ ...area.dues[0], currency: 'CHF' }] } });
    renderAt('/portale-conduttore/contratti/lease-1/scadenze/due-1', <TenantDuesPage />);

    expect(await screen.findByTestId('tenant-declare-transfer')).toHaveClass('bg-primary');
    expect(screen.queryByRole('button', { name: 'Paga con SEPA' })).not.toBeInTheDocument();
  });

  it('names the next amount on the contract and does not show the bank details', async () => {
    get.mockResolvedValue({ data: area });

    renderAt('/portale-conduttore/contratti/lease-1', <TenantContractPage />);

    expect(await screen.findByTestId('tenant-contract-next')).toHaveTextContent('05/11/2026');
    expect(screen.getByTestId('tenant-contract-next')).toHaveAttribute('data-tone', 'neutral');
    expect(screen.getByRole('link', { name: 'Paga la scadenza' })).toHaveAttribute(
      'href',
      '/portale-conduttore/contratti/lease-1/scadenze/due-1',
    );
    expect(screen.queryByTestId('tenant-bank')).not.toBeInTheDocument();
    expect(screen.queryByText('IT60X0542811101000000123456')).not.toBeInTheDocument();
  });

  it('says what the next amount is made of, offers to see or pay it and lists the sections of the lease (LR-23)', async () => {
    get.mockImplementation((url: string) =>
      Promise.resolve({ data: String(url).endsWith('/maintenance') ? { items: [{ id: 'm1', category: 'plumbing', urgency: 'Normal', description: 'Perdita', submittedAt: '2026-11-01T10:00:00Z', status: 'InReview', updates: [], attachments: [] }] } : area }),
    );

    renderAt('/portale-conduttore/contratti/lease-1', <TenantContractPage />);

    const next = await screen.findByTestId('tenant-contract-next');
    expect(next).toHaveTextContent('1.050,00 € entro il 05/11/2026');
    expect(next).toHaveTextContent('Canone di novembre 900,00 € + acconto condominiale 150,00 €');
    expect(screen.getByRole('link', { name: 'Vedi la scadenza' })).toHaveAttribute('href', '/portale-conduttore/contratti/lease-1/scadenze/due-1');
    expect(screen.getByTestId('tenant-contract-section-documents')).toHaveAttribute('href', '/portale-conduttore/contratti/lease-1/documenti');
    expect(await screen.findByText('1 richiesta aperta')).toBeInTheDocument();
  });

  it('says «In pari» when nothing is left to pay', async () => {
    get.mockResolvedValue({ data: { ...area, dues: [{ ...area.dues[0], status: 'Paid', amountPaid: 1050, residual: 0 }] } });

    renderAt('/portale-conduttore/contratti/lease-1', <TenantContractPage />);

    expect(await screen.findByTestId('tenant-contract-even')).toHaveTextContent('In pari');
  });

  it('does not send the tenant to details that are not there: with no bank details the hint does not say «use these details»', async () => {
    get.mockResolvedValue({ data: { ...area, dues: [{ ...area.dues[0], bank: null }] } });

    renderAt('/portale-conduttore/contratti/lease-1/scadenze/due-1', <TenantDuesPage />);

    expect(await screen.findByTestId('tenant-no-bank')).toHaveTextContent(i18n.t('tenantArea.dues.noBank'));
    expect(screen.getByTestId('tenant-manual')).toHaveTextContent(i18n.t('tenantArea.dues.manualHintNoBank'));
    expect(screen.getByTestId('tenant-manual')).not.toHaveTextContent(i18n.t('tenantArea.dues.manualHint'));
    expect(screen.queryByTestId('tenant-bank')).not.toBeInTheDocument();
  });

  it('tells a tenant whose e-mail is not verified what to do, and not only that the area cannot be loaded', async () => {
    const config = { headers: new AxiosHeaders() };
    get.mockRejectedValue(
      new AxiosError('Forbidden', 'ERR_BAD_REQUEST', config, undefined, {
        status: 403,
        statusText: 'Forbidden',
        headers: {},
        config,
        data: { code: 'tenant_email_not_verified' },
      }),
    );

    renderAt('/portale-conduttore/contratti/lease-1/scadenze/due-1', <TenantDuesPage />);

    const error = await screen.findByTestId('tenant-error');
    expect(error).toHaveTextContent(i18n.t('tenantArea.loadError'));
    expect(error).toHaveTextContent(i18n.t('apiErrors.codes.tenantEmailNotVerified'));
    expect(error).not.toHaveTextContent(i18n.t('apiErrors.forbidden'));
  });

  it('starts SEPA from the selected due and a manual declaration never marks it paid', async () => {
    get.mockResolvedValue({ data: area });
    post.mockImplementation((url: string) => Promise.resolve({ data: String(url).endsWith('/declarations') ? {
      id: 'decl-1', status: 'Submitted', amount: 1050, transferDate: '2026-11-04', submittedAt: '2026-11-04T10:00:00Z', bankReference: null,
    } : { clientSecret: 'pi_secret', publishableKey: 'pk_test', stripeAccountId: 'acct_landlord' } }));
    renderAt('/portale-conduttore/contratti/lease-1/scadenze/due-1', <TenantDuesPage />);
    fireEvent.click(await screen.findByTestId('tenant-declare-transfer'));
    expect(await screen.findByTestId('tenant-declaration-status')).toHaveTextContent('Inviata');
    expect(screen.getByTestId('tenant-due-status')).toHaveTextContent('Da pagare');
    fireEvent.click(screen.getByRole('button', { name: 'Paga con SEPA' }));
    expect(await screen.findByTestId('sepa-payment-form')).toBeInTheDocument();
    expect(post.mock.calls.some(call => String(call[0]) === '/tenant-area/contracts/lease-1/dues/due-1/sepa/payment-session')).toBe(true);
    expect(post.mock.calls.some(call => String(call[0]).includes('bank-link') || String(call[0]).includes('mark-paid'))).toBe(false);
    expect(screen.getByTestId('tenant-manual')).toBeInTheDocument();
    expect(screen.getByTestId('tenant-due-status')).toHaveTextContent('Da pagare');
  });

  it('points the contract at the later due that still has a residual and does not call a balanced due late', async () => {
    const settled = {
      ...area.dues[0],
      id: 'due-settled',
      dueDate: '2026-10-05',
      amount: 0,
      residual: 0,
      isOverdue: true,
      components: [
        { kind: 'Rent', amount: 100 },
        { kind: 'CondominiumSettlement', amount: -100 },
      ],
    };
    const later = {
      ...area.dues[0],
      id: 'due-later',
      dueDate: '2026-12-05',
      amount: 400,
      residual: 400,
      isOverdue: true,
    };
    get.mockResolvedValue({ data: { ...area, dues: [settled, later] } });

    renderAt('/portale-conduttore/contratti/lease-1', <TenantContractPage />);

    expect(await screen.findByRole('link', { name: 'Paga la scadenza' })).toHaveAttribute(
      'href',
      '/portale-conduttore/contratti/lease-1/scadenze/due-later',
    );
    expect(screen.getByRole('link', { name: 'Vedi la scadenza' })).toHaveAttribute('href', '/portale-conduttore/contratti/lease-1/scadenze/due-later');
    // The next payment is the one block of the page, in the tone of a warning when it is late (UX round 2026-11).
    expect(screen.getByTestId('tenant-contract-next')).toHaveAttribute('data-tone', 'warning');
    expect(screen.getByTestId('tenant-contract-next')).toHaveTextContent('In ritardo');

    cleanup();
    renderAt('/portale-conduttore/contratti/lease-1/scadenze', <TenantDuesPage />);

    expect(await screen.findByTestId('tenant-due-due-settled')).toBeInTheDocument();
    expect(screen.queryByTestId('tenant-due-late-due-settled')).not.toBeInTheDocument();
    expect(screen.getByTestId('tenant-due-late-due-later')).toHaveTextContent('In ritardo');
  });

  it('sends a tenant with no shared documents to the dues', async () => {
    get.mockResolvedValue({ data: area });

    renderAt('/portale-conduttore/contratti/lease-1/documenti', <TenantDocumentsPage />);

    expect(await screen.findByTestId('tenant-documents-empty')).toHaveTextContent('conguaglio');
    expect(screen.getByRole('link', { name: 'Vai ai pagamenti' })).toHaveAttribute(
      'href',
      '/portale-conduttore/contratti/lease-1/scadenze',
    );
  });
});
