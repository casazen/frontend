import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import { AdminServiceDisputesApi, type AdminServiceDispute, type AdminServiceDisputeDetail, type ServiceDisputeAiSettings } from '@/api/admin-service-disputes.api';
import type { ServiceDisputeAi } from '@/types/service-dispute';
import { fetchSupplierAudit } from '@/services/supplier-api';
import { AdminServiceDisputesPage } from '../admin-service-disputes-page';

vi.mock('@/services/supplier-api', () => ({ fetchSupplierAudit: vi.fn() }));
vi.mock('@/api/admin-service-disputes.api', () => ({
  ADMIN_SERVICE_DISPUTE_VIEWS: ['to_decide', 'awaiting_supplier', 'ai', 'all'],
  AdminServiceDisputesApi: { list: vi.fn(), counts: vi.fn(), get: vi.fn(), resolve: vi.fn(), aiSettings: vi.fn(), saveAiSettings: vi.fn() },
}));
vi.mock('@/api/admin-service-payments.api', () => ({ AdminServicePaymentsApi: { get: vi.fn() } }));
const flags = vi.hoisted(() => ({ value: {} as Record<string, boolean> }));
vi.mock('@/hooks/use-feature-flags', () => ({ useFeatureFlags: () => ({ flags: flags.value, isLoading: false }) }));
vi.mock('@/components/layout/page-header', () => ({ PageHeader: ({ title }: { title: string }) => createElement('h1', null, title) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const summary: AdminServiceDispute = {
  id: 'd1',
  serviceRequestId: 'r1',
  paymentId: 'p1',
  supplierOrgId: 's1',
  supplierName: 'TEST Pulizie',
  status: 'AwaitingDecision',
  reason: 'poor_quality',
  openedBy: 'host',
  noShow: false,
  openedAt: '2026-12-03T10:00:00Z',
  supplierReplyDueAt: '2026-12-04T10:00:00Z',
  supplierRepliedAt: '2026-12-03T18:00:00Z',
  decisionDueAt: '2026-12-06T10:00:00Z',
  overdue: false,
  resolvedAt: null,
  amountCents: 11000,
  netCents: 10000,
  refundedCents: 0,
  refundableCents: 10000,
  decidedRefundCents: null,
  settled: false,
  guaranteed: true,
};

const detail: AdminServiceDisputeDetail = {
  ...summary,
  paymentStatus: 'Disputed',
  commissionCents: 1000,
  serviceName: 'Pulizia di fine soggiorno',
  requestStatus: 'Completato',
  scheduledStartUtc: '2026-12-03T08:00:00Z',
  scheduledEndUtc: '2026-12-03T09:00:00Z',
  customerText: 'Il bagno non è stato pulito.',
  supplierReply: 'Il bagno era chiuso a chiave.',
  adminNote: null,
  resolvedByUserId: null,
};

const proposal: ServiceDisputeAi = {
  outcome: 'for_customer',
  refundCents: 2000,
  confidence: 72,
  reasons: ['Nessuna delle foto finali mostra il bagno al piano di sopra.', 'Il resto della casa risulta pulito.'],
  read: ['customer_text', 'supplier_reply', 'checklist', 'photo_times'],
  notRead: ['photos', 'payment_data'],
  hold: 'below_threshold',
  assessedAt: '2026-12-03T18:10:00Z',
  appliesAt: null,
  decidedByAi: false,
  humanReviewRequestedAt: null,
  humanReviewRequestedBy: null,
};

const settings: ServiceDisputeAiSettings = {
  autoDecide: true,
  confidenceThresholdPercent: 90,
  maxAutoRefundCents: null,
  providerConfigured: true,
  minThresholdPercent: 50,
  maxThresholdPercent: 100,
  reviewHours: 12,
  updatedAt: null,
};

function renderPage(path = '/app/admin/service-disputes') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(createElement(QueryClientProvider, { client }, createElement(MemoryRouter, { initialEntries: [path] }, createElement(AdminServiceDisputesPage))));
}

async function openDispute() {
  renderPage();
  fireEvent.click(await findOpen());
  return screen.findByTestId('service-dispute-resolve');
}

const findRows = async () => (await screen.findAllByTestId(/^list-row-/)).filter((row) => row.tagName === 'TR');
const findOpen = async () => (await screen.findAllByTestId('service-disputes-open'))[0];

function decide() {
  fireEvent.click(screen.getByTestId('service-dispute-review'));
  fireEvent.click(screen.getByTestId('service-dispute-send'));
}

beforeEach(async () => {
  vi.resetAllMocks();
  flags.value = {};
  await i18n.changeLanguage('it');
  vi.mocked(AdminServiceDisputesApi.list).mockResolvedValue({ items: [summary], totalCount: 1, page: 1, pageSize: 20 });
  vi.mocked(AdminServiceDisputesApi.counts).mockResolvedValue({ toDecide: 1, ai: 0, all: 3 });
  vi.mocked(AdminServiceDisputesApi.aiSettings).mockResolvedValue(settings);
  vi.mocked(AdminServiceDisputesApi.saveAiSettings).mockImplementation(async (body) => ({ ...settings, ...body, updatedAt: '2026-12-03T19:00:00Z' }));
  vi.mocked(AdminServiceDisputesApi.get).mockResolvedValue(detail);
  vi.mocked(AdminServiceDisputesApi.resolve).mockResolvedValue({ ...detail, status: 'ResolvedForCustomer', decidedRefundCents: 4000 });
});

afterEach(() => {
  cleanup();
});

describe('«Contestazioni» of the staff console (guarantee, decision of 2026-12-04)', () => {
  it('AdminServiceDisputes_OpensOnTheDisputesToDecide_WithWhatCanStillBeRefunded', async () => {
    renderPage();

    const rows = await findRows();
    expect(AdminServiceDisputesApi.list).toHaveBeenCalledWith({ view: 'to_decide', page: 1, pageSize: 20 });
    expect(rows).toHaveLength(1);
    expect(within(rows[0]).getByText('TEST Pulizie')).toBeInTheDocument();
    expect(rows[0]).toHaveTextContent(i18n.t('serviceDispute.reasons.poor_quality'));
    expect(rows[0]).toHaveTextContent(i18n.t('admin.serviceDisputes.status.AwaitingDecision'));
    expect(rows[0]).toHaveTextContent(/100/);
  });

  it('AdminServiceDisputes_Row_ShowsEachStateWithAnIconAndItsWords', async () => {
    vi.mocked(AdminServiceDisputesApi.list).mockResolvedValue({ items: [{ ...summary, overdue: true }], totalCount: 1, page: 1, pageSize: 20 });
    renderPage();

    const [row] = await findRows();
    const state = within(row).getByText(i18n.t('admin.serviceDisputes.status.AwaitingDecision')).parentElement;
    expect(state?.querySelector('svg.lucide-scale')).not.toBeNull();
    const overdue = within(row).getByText(i18n.t('admin.serviceDisputes.overdue')).parentElement;
    expect(overdue?.querySelector('svg')).not.toBeNull();
  });

  it('AdminServiceDisputes_AllShowsTheDecidedOnesToo', async () => {
    renderPage();
    await findRows();

    fireEvent.click(screen.getByTestId('list-chip-all'));

    await waitFor(() => expect(AdminServiceDisputesApi.list).toHaveBeenLastCalledWith({ view: 'all', page: 1, pageSize: 20 }));
  });

  it('AdminServiceDisputes_AwaitingSupplierTab_CountsAndListsWhatWaitsForTheSupplier', async () => {
    vi.mocked(AdminServiceDisputesApi.counts).mockResolvedValue({ toDecide: 1, awaitingSupplier: 4, ai: 0, all: 9 });
    renderPage();
    await findRows();

    await waitFor(() => expect(screen.getByTestId('list-chip-awaiting_supplier')).toHaveTextContent(/In attesa del fornitore.*4/));
    fireEvent.click(screen.getByTestId('list-chip-awaiting_supplier'));

    await waitFor(() => expect(AdminServiceDisputesApi.list).toHaveBeenLastCalledWith({ view: 'awaiting_supplier', page: 1, pageSize: 20 }));
  });

  it('AdminServiceDisputes_Row_SaysThePropertyWhoPaysAndTheCurrencyOfThePayment', async () => {
    vi.mocked(AdminServiceDisputesApi.list).mockResolvedValue({
      items: [{ ...summary, propertyName: 'Casa del Lago', payerKind: 'private', payerName: 'Mario Bianchi', currency: 'CHF' }],
      totalCount: 1,
      page: 1,
      pageSize: 20,
    });
    renderPage();

    const [row] = await findRows();
    const request = within(row).getByTestId('service-disputes-request');
    expect(request).toHaveTextContent('Casa del Lago');
    expect(request).toHaveTextContent(i18n.t('admin.serviceDisputes.payer.privateNamed', { name: 'Mario Bianchi' }));
    expect(row).toHaveTextContent('CHF');
    expect(row).not.toHaveTextContent('€');
  });

  it('AdminServiceDisputes_LinkToADispute_OpensItsDetail', async () => {
    renderPage('/app/admin/service-disputes?dispute=d1');

    expect(await screen.findByTestId('service-dispute-resolve')).toBeInTheDocument();
    expect(AdminServiceDisputesApi.get).toHaveBeenCalledWith('d1');
  });

  it('AdminServiceDisputes_OldLinkWithTheTab_OpensThatTab', async () => {
    renderPage('/app/admin/service-disputes?view=awaiting_supplier&dispute=d1');

    expect(await screen.findByTestId('service-dispute-resolve')).toBeInTheDocument();
    expect(AdminServiceDisputesApi.list).toHaveBeenLastCalledWith({ view: 'awaiting_supplier', page: 1, pageSize: 20 });
  });

  it('AdminServiceDisputes_Detail_SaysWhenTheSystemRefundsByItselfAndWhoDecided', async () => {
    vi.mocked(AdminServiceDisputesApi.get).mockResolvedValue({ ...detail, autoRefundAt: '2026-12-06T18:30:00Z' });
    await openDispute();
    expect(screen.getByTestId('service-dispute-outcome')).toHaveTextContent(/19:30 il sistema rimborsa da solo 100,00\s?€/);
    cleanup();

    vi.mocked(AdminServiceDisputesApi.get).mockResolvedValue({ ...detail, status: 'ResolvedForSupplier', resolvedAt: '2026-12-05T10:00:00Z', resolvedByName: 'Marta R.' });
    renderPage('/app/admin/service-disputes?dispute=d1');
    expect(await screen.findByTestId('service-dispute-decided-by')).toHaveTextContent('Decisa da Marta R.');
  });

  it('AdminServiceDisputes_Detail_ShowsTheAnswerToTheOfferToComeBack', async () => {
    vi.mocked(AdminServiceDisputesApi.get).mockResolvedValue({ ...detail, supplierOffer: 'redo', redoAnswer: 'declined', redoAnsweredAt: '2026-12-03T19:00:00Z' });
    await openDispute();

    const answer = screen.getByTestId('service-dispute-redo-answer');
    expect(answer).toHaveAttribute('data-answer', 'declined');
    expect(within(screen.getByTestId('service-dispute-offer')).getByTestId('service-dispute-redo-answer')).toBeInTheDocument();
  });

  it('AdminServiceDisputes_WithoutTheAi_HasNoAiTabNoSettingsAndNoAiColumns', async () => {
    renderPage();
    await findRows();

    expect(screen.getByTestId('list-chip-to_decide')).toHaveTextContent('1');
    expect(screen.queryByTestId('list-chip-ai')).not.toBeInTheDocument();
    expect(screen.queryByTestId('service-dispute-ai-settings')).not.toBeInTheDocument();
    expect(screen.queryByText(i18n.t('admin.serviceDisputes.table.aiProposal'))).not.toBeInTheDocument();
    expect(AdminServiceDisputesApi.aiSettings).not.toHaveBeenCalled();
  });

  it('AdminServiceDisputes_Detail_ShowsBothPartiesAndTheGuaranteeCasaZenKeeps', async () => {
    const form = await openDispute();

    expect(screen.getByTestId('service-dispute-customer-text')).toHaveTextContent('Il bagno non è stato pulito.');
    expect(screen.getByTestId('service-dispute-supplier-reply')).toHaveTextContent('Il bagno era chiuso a chiave.');
    const facts = screen.getByTestId('service-dispute-facts');
    expect(facts).toHaveTextContent(i18n.t('admin.serviceDisputes.detail.appointment'));
    expect(facts).toHaveTextContent(i18n.t('admin.serviceDisputes.detail.serviceEnd'));
    expect(facts).toHaveTextContent(i18n.t('admin.serviceDisputes.detail.supplierPrice'));
    expect(facts).toHaveTextContent(i18n.t('admin.serviceDisputes.detail.refundable'));
    expect(screen.getByTestId('service-dispute-request')).toHaveTextContent('Pulizia di fine soggiorno');

    fireEvent.click(within(form).getByTestId('service-dispute-outcome-partial'));
    expect(form).toHaveTextContent(/la garanzia resta a CasaZen/);
    fireEvent.click(within(form).getByTestId('service-dispute-outcome-total'));
    expect(within(form).getByTestId('service-dispute-preview')).toHaveTextContent(/Rimborsati al cliente100,00\s?€Restano a CasaZen10,00\s?€Totale pagato110,00\s?€/);
  });

  it('AdminServiceDisputes_ForTheCustomer_NeverMoreThanTheSupplierPrice', async () => {
    const form = await openDispute();
    fireEvent.click(within(form).getByTestId('service-dispute-outcome-partial'));
    fireEvent.change(within(form).getByTestId('service-dispute-amount'), { target: { value: '110' } });

    fireEvent.click(screen.getByTestId('service-dispute-review'));

    expect(await within(form).findByRole('alert')).toBeInTheDocument();
    expect(screen.queryByTestId('service-dispute-confirm')).not.toBeInTheDocument();
    expect(AdminServiceDisputesApi.resolve).not.toHaveBeenCalled();
  });

  it('AdminServiceDisputes_ForTheCustomer_SendsThePartialRefundInCentsAndTheNote', async () => {
    const decided: AdminServiceDisputeDetail = { ...detail, status: 'ResolvedForCustomer', decidedRefundCents: 4000 };
    vi.mocked(AdminServiceDisputesApi.get).mockResolvedValueOnce(detail).mockResolvedValue(decided);
    const form = await openDispute();
    fireEvent.click(within(form).getByTestId('service-dispute-outcome-partial'));
    fireEvent.change(within(form).getByTestId('service-dispute-amount'), { target: { value: '40' } });
    fireEvent.change(within(form).getByTestId('service-dispute-note'), { target: { value: '  Foto del cliente chiare.  ' } });

    fireEvent.click(screen.getByTestId('service-dispute-review'));
    expect(screen.getByTestId('service-dispute-confirm')).toHaveTextContent(/40,00\s?€/);
    expect(AdminServiceDisputesApi.resolve).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('service-dispute-send'));

    await waitFor(() =>
      expect(AdminServiceDisputesApi.resolve).toHaveBeenCalledWith('d1', { outcome: 'for_customer', refundCents: 4000, note: 'Foto del cliente chiare.' }),
    );
    expect(await screen.findByTestId('service-dispute-outcome')).toHaveTextContent(/40/);
  });

  it('AdminServiceDisputes_ForTheSupplier_SendsNoRefund', async () => {
    vi.mocked(AdminServiceDisputesApi.resolve).mockResolvedValue({ ...detail, status: 'ResolvedForSupplier' });
    const form = await openDispute();
    fireEvent.click(within(form).getByTestId('service-dispute-outcome-none'));

    decide();

    await waitFor(() => expect(AdminServiceDisputesApi.resolve).toHaveBeenCalledWith('d1', { outcome: 'for_supplier', refundCents: null, note: null }));
  });

  it('AdminServiceDisputes_FullRefund_SendsAllThatCanGoBack', async () => {
    const form = await openDispute();
    fireEvent.click(within(form).getByTestId('service-dispute-outcome-total'));

    decide();

    await waitFor(() => expect(AdminServiceDisputesApi.resolve).toHaveBeenCalledWith('d1', { outcome: 'for_customer', refundCents: 10000, note: null }));
  });

  it('AdminServiceDisputes_WhileTheSupplierHasTime_NothingCanBeDecided', async () => {
    vi.mocked(AdminServiceDisputesApi.list).mockResolvedValue({ items: [{ ...summary, status: 'AwaitingSupplier' }], totalCount: 1, page: 1, pageSize: 20 });
    vi.mocked(AdminServiceDisputesApi.get).mockResolvedValue({ ...detail, status: 'AwaitingSupplier', supplierReply: null, supplierRepliedAt: null });
    renderPage();

    fireEvent.click(await findOpen());

    expect(await screen.findByTestId('service-dispute-detail')).toHaveAttribute('data-status', 'AwaitingSupplier');
    expect(screen.queryByTestId('service-dispute-resolve')).not.toBeInTheDocument();
    expect(screen.getByTestId('service-dispute-supplier-reply')).toHaveTextContent(/prima di allora non si decide/);
  });
  it('AdminServiceDisputes_BackFromTheConfirmation_SendsNothing', async () => {
    const form = await openDispute();
    fireEvent.click(within(form).getByTestId('service-dispute-outcome-none'));
    fireEvent.click(screen.getByTestId('service-dispute-review'));

    fireEvent.click(screen.getByTestId('service-dispute-confirm-back'));

    expect(screen.queryByTestId('service-dispute-confirm')).not.toBeInTheDocument();
    expect(within(form).getByTestId('service-dispute-outcome-none')).toBeChecked();
    expect(AdminServiceDisputesApi.resolve).not.toHaveBeenCalled();
  });
});

describe('«Contestazioni» with the first AI assessment', () => {
  beforeEach(() => {
    flags.value = { serviceDisputeAiTriage: true, serviceDisputeEvidence: true };
  });

  it('AiTriage_Tabs_CountWhatIsLeftToDecideAndWhatTheAiDecided', async () => {
    vi.mocked(AdminServiceDisputesApi.counts).mockResolvedValue({ toDecide: 2, ai: 5, all: 9 });
    renderPage();
    await findRows();

    await waitFor(() => expect(screen.getByTestId('list-chip-to_decide')).toHaveTextContent(/Da decidere.*2/));
    expect(screen.getByTestId('list-chip-ai')).toHaveTextContent(/Decise dall’AI.*5/);

    fireEvent.click(screen.getByTestId('list-chip-ai'));

    await waitFor(() => expect(AdminServiceDisputesApi.list).toHaveBeenLastCalledWith({ view: 'ai', page: 1, pageSize: 20 }));
  });

  it('AiTriage_Row_ShowsTheProposalItsConfidenceAndReviewForWhatTheAiDecided', async () => {
    vi.mocked(AdminServiceDisputesApi.list).mockResolvedValue({
      items: [
        { ...summary, ai: proposal },
        { ...summary, id: 'd2', status: 'ResolvedForSupplier', ai: { ...proposal, outcome: 'for_supplier', refundCents: null, confidence: 94, hold: 'none', decidedByAi: true } },
        { ...summary, id: 'd3', status: 'AwaitingSupplier', supplierReplyDueAt: '2026-12-04T14:15:00Z', ai: null },
      ],
      totalCount: 3,
      page: 1,
      pageSize: 20,
    });
    renderPage();

    const rows = await findRows();
    expect(within(rows[0]).getByTestId('service-disputes-ai-proposal')).toHaveTextContent(/Rimborso parziale di 20,00\s?€/);
    expect(within(rows[0]).getByTestId('service-dispute-confidence')).toHaveTextContent('72%');
    expect(within(rows[0]).getByTestId('service-disputes-open')).toHaveTextContent(i18n.t('admin.serviceDisputes.open'));
    expect(rows[1]).toHaveTextContent(i18n.t('admin.serviceDisputes.statusAi.ResolvedForSupplier'));
    expect(within(rows[1]).getByTestId('service-disputes-ai-proposal')).toHaveTextContent(i18n.t('admin.serviceDisputes.ai.proposal.forSupplier'));
    expect(within(rows[1]).getByTestId('service-disputes-open')).toHaveTextContent(i18n.t('admin.serviceDisputes.view'));
    expect(within(rows[2]).getByTestId('service-disputes-ai-proposal')).toHaveTextContent('Dopo la risposta, entro le 15:15');
  });

  it('AiTriage_Settings_SaysWhatTheAiReadsAndSavesOnlyValidValues', async () => {
    vi.mocked(AdminServiceDisputesApi.aiSettings).mockResolvedValue({ ...settings, providerConfigured: false });
    renderPage();

    const panel = await screen.findByTestId('service-dispute-ai-settings');
    expect(await within(panel).findByTestId('service-dispute-ai-provider-missing')).toBeInTheDocument();
    expect(panel).toHaveTextContent('Non vede le foto né i dati di pagamento.');
    expect(panel).toHaveTextContent('dopo 12 ore');
    expect(within(panel).getByTestId('service-dispute-ai-max')).toHaveValue('');

    fireEvent.change(within(panel).getByTestId('service-dispute-ai-threshold'), { target: { value: '40' } });
    fireEvent.click(within(panel).getByTestId('service-dispute-ai-save'));
    expect(await within(panel).findByText(i18n.t('admin.serviceDisputes.ai.settings.thresholdProblem', { min: 50, max: 100 }))).toBeInTheDocument();
    expect(AdminServiceDisputesApi.saveAiSettings).not.toHaveBeenCalled();

    fireEvent.change(within(panel).getByTestId('service-dispute-ai-threshold'), { target: { value: '85' } });
    fireEvent.change(within(panel).getByTestId('service-dispute-ai-max'), { target: { value: '30,50' } });
    fireEvent.click(within(panel).getByTestId('service-dispute-ai-auto'));
    fireEvent.click(within(panel).getByTestId('service-dispute-ai-save'));

    await waitFor(() => expect(AdminServiceDisputesApi.saveAiSettings).toHaveBeenCalledWith({ autoDecide: false, confidenceThresholdPercent: 85, maxAutoRefundCents: 3050 }));
    expect(await within(panel).findByText(/Salvate alle/)).toBeInTheDocument();
  });

  it('AiTriage_EmptyMaximum_SendsNullSoTheAiNeverRefundsAlone', async () => {
    vi.mocked(AdminServiceDisputesApi.aiSettings).mockResolvedValue({ ...settings, maxAutoRefundCents: 2500 });
    renderPage();
    const panel = await screen.findByTestId('service-dispute-ai-settings');
    const max = await within(panel).findByTestId('service-dispute-ai-max');
    expect(max).toHaveValue('25');

    fireEvent.change(max, { target: { value: '' } });
    fireEvent.click(within(panel).getByTestId('service-dispute-ai-save'));

    await waitFor(() => expect(AdminServiceDisputesApi.saveAiSettings).toHaveBeenCalledWith({ autoDecide: true, confidenceThresholdPercent: 90, maxAutoRefundCents: null }));
  });

  it('AiTriage_Detail_UsesTheProposalAfterAConfirmation', async () => {
    vi.mocked(AdminServiceDisputesApi.get).mockResolvedValue({ ...detail, ai: proposal, ask: 'partial_refund' });
    renderPage();
    await screen.findByTestId('service-dispute-ai-settings');
    await waitFor(() => expect(AdminServiceDisputesApi.aiSettings).toHaveBeenCalled());
    fireEvent.click(await findOpen());

    const ai = await screen.findByTestId('service-dispute-ai');
    expect(within(ai).getByTestId('service-dispute-ai-proposal')).toHaveTextContent(/Rimborso parziale di 20,00\s?€/);
    await waitFor(() => expect(within(ai).getByTestId('service-dispute-ai-hold')).toHaveTextContent('Fiducia 72%, sotto la soglia del 90%: decide una persona.'));
    expect(within(ai).getByTestId('service-dispute-ai-reasons')).toHaveTextContent('Il resto della casa risulta pulito.');
    expect(within(ai).getByTestId('service-dispute-ai-read')).toHaveTextContent('Non ha letto: le foto, i dati di pagamento.');
    expect(screen.getByTestId('service-dispute-ask')).toHaveTextContent('Chiede: un rimborso parziale.');

    fireEvent.click(within(ai).getByTestId('service-dispute-ai-use'));

    expect(screen.getByTestId('service-dispute-confirm')).toHaveTextContent(/20,00\s?€/);
    expect(AdminServiceDisputesApi.resolve).not.toHaveBeenCalled();

    fireEvent.click(screen.getByTestId('service-dispute-send'));

    await waitFor(() => expect(AdminServiceDisputesApi.resolve).toHaveBeenCalledWith('d1', { outcome: 'for_customer', refundCents: 2000, note: null }));
  });

  it('AiTriage_Detail_DecideDifferently_StartsFromAnEmptyForm', async () => {
    vi.mocked(AdminServiceDisputesApi.get).mockResolvedValue({ ...detail, ai: proposal });
    renderPage();
    fireEvent.click(await findOpen());
    const ai = await screen.findByTestId('service-dispute-ai');
    fireEvent.click(within(ai).getByTestId('service-dispute-ai-use'));

    fireEvent.click(screen.getByTestId('service-dispute-confirm-back'));
    expect(screen.getByTestId('service-dispute-outcome-partial')).toBeChecked();
    expect(screen.getByTestId('service-dispute-amount')).toHaveValue('20');
    fireEvent.click(screen.getByTestId('service-dispute-ai-other'));

    const form = screen.getByTestId('service-dispute-resolve');
    expect(within(form).getByTestId('service-dispute-outcome-partial')).not.toBeChecked();
    expect(within(form).getByTestId('service-dispute-outcome-none')).not.toBeChecked();
    expect(screen.queryByTestId('service-dispute-confirm')).not.toBeInTheDocument();
  });

  it('AiTriage_Detail_ShowsBothSidesPhotosTheOfferAndTheWorkProof', async () => {
    vi.mocked(AdminServiceDisputesApi.get).mockResolvedValue({
      ...detail,
      supplierOffer: 'redo',
      photos: [
        { id: 'a', side: 'payer', url: '/api/admin/service-payment-disputes/d1/photos/a', addedAt: '2026-12-03T10:01:00Z' },
        { id: 'b', side: 'supplier', url: '/api/admin/service-payment-disputes/d1/photos/b', addedAt: '2026-12-03T18:01:00Z' },
      ],
      workProof: {
        proofKind: 'OnSite',
        checklist: [
          { id: 'cleaning.rooms', done: true, doneAt: '2026-12-03T09:24:00Z' },
          { id: 'cleaning.bathrooms', done: false },
        ],
        photos: [
          { id: 'w1', url: '/api/admin/service-payment-disputes/d1/work-photos/w1', uploadedAt: '2026-12-03T08:05:00Z', phase: 'Before' },
          { id: 'w2', url: '/api/admin/service-payment-disputes/d1/work-photos/w2', uploadedAt: '2026-12-03T09:48:00Z', phase: 'After' },
        ],
        completionNotes: 'Il bagno di sopra era chiuso.',
        startedAt: '2026-12-03T08:00:00Z',
        completedAt: '2026-12-03T09:50:00Z',
      },
    });
    renderPage();
    fireEvent.click(await findOpen());

    expect(await screen.findByTestId('service-dispute-offer')).toHaveTextContent(i18n.t('admin.serviceDisputes.detail.offerRedo'));
    expect(screen.getByTestId('service-dispute-customer-photos-list')).toBeInTheDocument();
    expect(screen.getByTestId('service-dispute-supplier-photos-list')).toBeInTheDocument();
    const proof = screen.getByTestId('service-dispute-proof');
    expect(proof).toHaveTextContent('Lista 1 di 2 · 1 foto all’arrivo · 1 foto finale');
    expect(within(proof).getByTestId('service-dispute-proof-list')).toHaveTextContent(i18n.t('workProof.items.cleaning.rooms'));
    expect(within(proof).getByTestId('service-dispute-proof-list')).toHaveTextContent(i18n.t('workProof.itemOpen'));
    expect(proof).toHaveTextContent('Il bagno di sopra era chiuso.');
  });
});

it('fetches the audit only on demand for the supplier in the dispute without deciding', async () => {
  vi.mocked(fetchSupplierAudit).mockResolvedValue([]);
  await openDispute();
  expect(fetchSupplierAudit).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: i18n.t('admin.suppliers.audit.title', { name: 'TEST Pulizie' }) }));
  expect(await screen.findByTestId('supplier-audit-empty')).toBeVisible();
  expect(fetchSupplierAudit).toHaveBeenCalledWith('s1');
  expect(AdminServiceDisputesApi.resolve).not.toHaveBeenCalled();
});
