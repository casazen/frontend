import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import '@/config/detail-kinds';
import i18n from '@/i18n/config';
import { AdminServiceDisputesApi, type AdminServiceDispute, type AdminServiceDisputeDetail, type ServiceDisputeAiSettings } from '@/api/admin-service-disputes.api';
import type { ServiceDisputeAi } from '@/types/service-dispute';
import { fetchSupplierAudit } from '@/services/supplier-api';
import { DetailDrawerHost } from '@/components/shared/detail-drawer/detail-drawer-host';
import { STAFF_DRAWER_KINDS } from '../service-payments/paths';
import { AdminServiceDisputesPage } from '../admin-service-disputes-page';

vi.mock('@/services/supplier-api', () => ({ fetchSupplierAudit: vi.fn() }));
vi.mock('@/api/admin-service-disputes.api', () => ({
  ADMIN_SERVICE_DISPUTE_VIEWS: ['to_decide', 'awaiting_supplier', 'ai', 'all'],
  AdminServiceDisputesApi: { list: vi.fn(), counts: vi.fn(), get: vi.fn(), resolve: vi.fn(), aiSettings: vi.fn(), saveAiSettings: vi.fn() },
}));
const flags = vi.hoisted(() => ({ value: {} as Record<string, boolean> }));
vi.mock('@/hooks/use-feature-flags', () => ({ useFeatureFlags: () => ({ flags: flags.value, isLoading: false }) }));
vi.mock('@/components/layout/page-header', () => ({ PageHeader: ({ title }: { title: string }) => createElement('h1', null, title) }));
vi.mock('@/api/admin-service-payments.api', () => ({ AdminServicePaymentsApi: { get: vi.fn().mockRejectedValue(new Error('offline')) } }));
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

// The panel is a chunk of its own, read when it opens.
const WAIT = { timeout: 5000 };

function renderPage(path = '/app/admin/service-disputes') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(createElement(QueryClientProvider, { client }, createElement(MemoryRouter, { initialEntries: [path] }, createElement(AdminServiceDisputesPage), createElement(DetailDrawerHost, { kinds: STAFF_DRAWER_KINDS }))));
}

async function openDispute() {
  renderPage();
  fireEvent.click((await screen.findAllByTestId('service-disputes-open'))[0]);
  return screen.findByTestId('service-dispute-resolve', undefined, WAIT);
}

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

    const rows = await screen.findAllByRole('row', { name: /TEST Pulizie/ });
    expect(AdminServiceDisputesApi.list).toHaveBeenCalledWith({ view: 'to_decide', page: 1, pageSize: 20 });
    expect(rows).toHaveLength(1);
    expect(within(rows[0]).getByText('TEST Pulizie')).toBeInTheDocument();
    expect(rows[0]).toHaveTextContent(i18n.t('admin.serviceDisputes.status.AwaitingDecision'));
    expect(rows[0]).toHaveTextContent(/100/);
  });

  it('AdminServiceDisputes_Row_SaysWhichDecisionIsLate', async () => {
    vi.mocked(AdminServiceDisputesApi.list).mockResolvedValue({ items: [{ ...summary, overdue: true }], totalCount: 1, page: 1, pageSize: 20 });
    renderPage();

    const [row] = await screen.findAllByRole('row', { name: /TEST Pulizie/ });
    expect(within(row).getByTestId('service-dispute-state')).toHaveAttribute('data-state', 'AwaitingDecision');
    expect(row).toHaveTextContent(i18n.t('admin.serviceDisputes.overdue'));
  });

  it('AdminServiceDisputes_AllShowsTheDecidedOnesToo', async () => {
    renderPage();
    await screen.findAllByRole('row', { name: /TEST Pulizie/ });

    fireEvent.click(screen.getByTestId('list-chip-all'));

    await waitFor(() => expect(AdminServiceDisputesApi.list).toHaveBeenLastCalledWith({ view: 'all', page: 1, pageSize: 20 }));
  });

  it('AdminServiceDisputes_AwaitingSupplierTab_CountsAndListsWhatWaitsForTheSupplier', async () => {
    vi.mocked(AdminServiceDisputesApi.counts).mockResolvedValue({ toDecide: 1, awaitingSupplier: 4, ai: 0, all: 9 });
    renderPage();
    await screen.findAllByRole('row', { name: /TEST Pulizie/ });

    await waitFor(() => expect(screen.getByTestId('list-chip-awaiting_supplier')).toHaveTextContent(/In attesa del fornitore.*4/));
    fireEvent.click(screen.getByTestId('list-chip-awaiting_supplier'));

    await waitFor(() => expect(AdminServiceDisputesApi.list).toHaveBeenLastCalledWith({ view: 'awaiting_supplier', page: 1, pageSize: 20 }));
  });

  it('AdminServiceDisputes_Row_SaysWhoPaysAndTheCurrencyOfThePayment', async () => {
    vi.mocked(AdminServiceDisputesApi.list).mockResolvedValue({
      items: [{ ...summary, propertyName: 'Casa del Lago', payerKind: 'private', payerName: 'Mario Bianchi', currency: 'CHF' }],
      totalCount: 1,
      page: 1,
      pageSize: 20,
    });
    renderPage();

    const [row] = await screen.findAllByRole('row', { name: /TEST Pulizie/ });
    expect(row).toHaveTextContent('Mario Bianchi');
    expect(row).toHaveTextContent('CHF');
    expect(row).not.toHaveTextContent('€');
  });

  it('AdminServiceDisputes_LinkToADispute_OpensItsDetail', async () => {
    renderPage('/app/admin/service-disputes?dispute=d1');

    expect(await screen.findByTestId('service-dispute-resolve', undefined, WAIT)).toBeInTheDocument();
    expect(AdminServiceDisputesApi.get).toHaveBeenCalledWith('d1');
  });

  it('AdminServiceDisputes_Detail_ShowsTheAnswerToTheOfferToComeBack', async () => {
    vi.mocked(AdminServiceDisputesApi.get).mockResolvedValue({ ...detail, supplierOffer: 'redo', redoAnswer: 'declined', redoAnsweredAt: '2026-12-03T19:00:00Z' });
    await openDispute();

    expect(screen.getByTestId('service-dispute-offer')).toHaveTextContent(i18n.t('admin.serviceDisputes.detail.redoAnswer.declined', { when: 'gio 3 dic, 20:00' }));
  });

  it('AdminServiceDisputes_WithoutTheAi_HasNoAiTabNoSettingsAndNoAiColumns', async () => {
    renderPage();
    await screen.findAllByRole('row', { name: /TEST Pulizie/ });

    expect(screen.getByTestId('list-chip-to_decide')).toHaveTextContent('1');
    expect(screen.queryByTestId('list-chip-ai')).not.toBeInTheDocument();
    expect(screen.queryByTestId('service-dispute-ai-settings')).not.toBeInTheDocument();
    expect(screen.queryByText(i18n.t('admin.serviceDisputes.table.aiProposal'))).not.toBeInTheDocument();
    expect(AdminServiceDisputesApi.aiSettings).not.toHaveBeenCalled();
  });

  it('AdminServiceDisputes_Detail_ShowsBothPartiesAndTheGuaranteeCasaZenKeeps', async () => {
    const form = await openDispute();

    expect(screen.getByTestId('service-dispute-customer')).toHaveTextContent('Il bagno non è stato pulito.');
    expect(screen.getByTestId('service-dispute-supplier')).toHaveTextContent('Il bagno era chiuso a chiave.');
    const facts = screen.getByTestId('service-dispute-facts');
    expect(facts).toHaveTextContent('110,00 €');
    expect(facts).toHaveTextContent('100,00 €');
    expect(facts).toHaveTextContent('10,00 €');

    fireEvent.click(within(form).getByTestId('service-dispute-choice-full'));
    expect(screen.getByTestId('service-dispute-preview')).toHaveTextContent('100,00 €');
    expect(screen.getByTestId('service-dispute-preview')).toHaveTextContent('10,00 €');
  });

  it('AdminServiceDisputes_ForTheCustomer_NeverMoreThanTheSupplierPrice', async () => {
    const form = await openDispute();
    fireEvent.click(within(form).getByTestId('service-dispute-choice-partial'));
    fireEvent.change(within(form).getByTestId('service-dispute-amount'), { target: { value: '110' } });

    fireEvent.click(screen.getByTestId('service-dispute-review'));

    expect(await within(form).findByRole('alert')).toBeInTheDocument();
    expect(screen.queryByTestId('service-dispute-confirm')).not.toBeInTheDocument();
    expect(AdminServiceDisputesApi.resolve).not.toHaveBeenCalled();
  });

  it('AdminServiceDisputes_ForTheCustomer_SendsThePartialRefundInCentsAndTheNote', async () => {
    const form = await openDispute();
    fireEvent.click(within(form).getByTestId('service-dispute-choice-partial'));
    fireEvent.change(within(form).getByTestId('service-dispute-amount'), { target: { value: '40' } });
    fireEvent.change(screen.getByTestId('service-dispute-note'), { target: { value: '  Foto del cliente chiare.  ' } });

    fireEvent.click(screen.getByTestId('service-dispute-review'));
    expect(screen.getByTestId('service-dispute-confirm')).toHaveTextContent('40,00 €');
    expect(AdminServiceDisputesApi.resolve).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('service-dispute-send'));

    await waitFor(() =>
      expect(AdminServiceDisputesApi.resolve).toHaveBeenCalledWith('d1', { outcome: 'for_customer', refundCents: 4000, note: 'Foto del cliente chiare.' }),
    );
  });

  it('AdminServiceDisputes_ForTheSupplier_SendsNoRefund', async () => {
    vi.mocked(AdminServiceDisputesApi.resolve).mockResolvedValue({ ...detail, status: 'ResolvedForSupplier' });
    const form = await openDispute();
    fireEvent.click(within(form).getByTestId('service-dispute-choice-none'));

    decide();

    await waitFor(() => expect(AdminServiceDisputesApi.resolve).toHaveBeenCalledWith('d1', { outcome: 'for_supplier', refundCents: null, note: null }));
  });

  it('AdminServiceDisputes_WhileTheSupplierHasTime_NothingCanBeDecided', async () => {
    vi.mocked(AdminServiceDisputesApi.get).mockResolvedValue({ ...detail, status: 'AwaitingSupplier', supplierReply: null, supplierRepliedAt: null });
    renderPage();

    fireEvent.click((await screen.findAllByTestId('service-disputes-open'))[0]);

    expect(await screen.findByTestId('service-dispute-next', undefined, WAIT)).toHaveTextContent(i18n.t('admin.serviceDisputes.notice.wait.title'));
    expect(screen.queryByTestId('service-dispute-resolve')).not.toBeInTheDocument();
    expect(screen.queryByTestId('service-dispute-review')).not.toBeInTheDocument();
  });
  it('AdminServiceDisputes_BackFromTheConfirmation_SendsNothing', async () => {
    const form = await openDispute();
    fireEvent.click(within(form).getByTestId('service-dispute-choice-none'));
    fireEvent.click(screen.getByTestId('service-dispute-review'));

    fireEvent.click(screen.getByTestId('service-dispute-confirm-back'));

    expect(screen.queryByTestId('service-dispute-confirm')).not.toBeInTheDocument();
    expect(screen.getByTestId('service-dispute-choice-none')).toBeChecked();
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
    await screen.findAllByRole('row', { name: /TEST Pulizie/ });

    await waitFor(() => expect(screen.getByTestId('list-chip-to_decide')).toHaveTextContent(/Da decidere.*2/));
    expect(screen.getByTestId('list-chip-ai')).toHaveTextContent(/Decise dall’AI.*5/);

    fireEvent.click(screen.getByTestId('list-chip-ai'));

    await waitFor(() => expect(AdminServiceDisputesApi.list).toHaveBeenLastCalledWith({ view: 'ai', page: 1, pageSize: 20 }));
  });

  it('AiTriage_Row_SaysWhatTheAiDecided', async () => {
    vi.mocked(AdminServiceDisputesApi.list).mockResolvedValue({
      items: [{ ...summary, status: 'ResolvedForSupplier', settled: true, ai: { ...proposal, outcome: 'for_supplier', refundCents: null, confidence: 94, hold: 'none', decidedByAi: true } }],
      totalCount: 1,
      page: 1,
      pageSize: 20,
    });
    renderPage();

    const [row] = await screen.findAllByRole('row', { name: /TEST Pulizie/ });
    expect(row).toHaveTextContent(i18n.t('admin.serviceDisputes.statusAi.ResolvedForSupplier'));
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

  it('AiTriage_Detail_StartsFromTheProposal_AndSendsItOnlyAfterAConfirmation', async () => {
    vi.mocked(AdminServiceDisputesApi.get).mockResolvedValue({ ...detail, ai: proposal, ask: 'partial_refund' });
    const form = await openDispute();

    const ai = screen.getByTestId('service-dispute-ai');
    expect(ai).toHaveTextContent(/Rimborso parziale.*20/);
    await waitFor(() => expect(ai).toHaveTextContent(/72%.*90%/));
    const why = within(ai).getByTestId('service-dispute-ai-why');
    (why as HTMLDetailsElement).open = true;
    fireEvent(why, new Event('toggle'));
    expect(await within(why).findByTestId('service-dispute-ai-reasons')).toHaveTextContent('Il resto della casa risulta pulito.');
    expect(ai).toHaveTextContent('Non ha letto: le foto, i dati di pagamento.');

    expect(within(form).getByTestId('service-dispute-choice-partial')).toBeChecked();
    expect(within(form).getByTestId('service-dispute-amount')).toHaveValue('20,00');
    fireEvent.click(screen.getByTestId('service-dispute-review'));
    expect(AdminServiceDisputesApi.resolve).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('service-dispute-send'));

    await waitFor(() => expect(AdminServiceDisputesApi.resolve).toHaveBeenCalledWith('d1', { outcome: 'for_customer', refundCents: 2000, note: null }));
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
    await openDispute();

    expect(screen.getByTestId('service-dispute-offer')).toHaveTextContent(i18n.t('admin.serviceDisputes.detail.offerRedo'));
    expect(screen.getByTestId('service-dispute-customer-photos')).toBeInTheDocument();
    expect(within(screen.getByTestId('service-dispute-supplier-photos')).getAllByRole('listitem')).toHaveLength(3);
    expect(screen.getByTestId('service-dispute-proof')).toHaveTextContent(i18n.t('requestDesk.listPartly', { done: 1, total: 2 }));
    const more = screen.getByTestId('service-dispute-proof-more');
    (more as HTMLDetailsElement).open = true;
    fireEvent(more, new Event('toggle'));
    expect(await within(more).findByTestId('service-dispute-proof-list')).toHaveTextContent(i18n.t('workProof.items.cleaning.rooms'));
    expect(more).toHaveTextContent('Il bagno di sopra era chiuso.');
  });
});

it('fetches the audit only on demand for the supplier in the dispute without deciding', async () => {
  vi.mocked(fetchSupplierAudit).mockResolvedValue([]);
  await openDispute();
  expect(fetchSupplierAudit).not.toHaveBeenCalled();
  const history = screen.getByTestId('service-dispute-supplier-history');
  (history as HTMLDetailsElement).open = true;
  fireEvent(history, new Event('toggle'));
  expect(await screen.findByTestId('supplier-audit-empty')).toBeVisible();
  expect(fetchSupplierAudit).toHaveBeenCalledWith('s1');
  expect(AdminServiceDisputesApi.resolve).not.toHaveBeenCalled();
});
