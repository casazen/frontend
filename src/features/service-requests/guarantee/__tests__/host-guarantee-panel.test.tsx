import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import i18n from '@/i18n/config';
import {
  addHostServiceProblemPhoto,
  answerHostServiceRedo,
  confirmHostServiceOk,
  fetchServiceDocumentUrl,
  fetchHostServicePayment,
  fetchHostServiceProblem,
  reportHostServiceProblem,
  requestHostServiceProblemReview,
  withdrawHostServiceProblem,
  type HostServicePayment,
  type HostServiceProblem,
} from '@/api/service-guarantee.api';
import { fetchServicePaymentTerms } from '@/api/service-payment-terms.api';
import type { ServiceDisputeAi } from '@/types/service-dispute';
import type { ServiceRequest } from '@/types/service-request';
import { HostGuaranteePanel } from '../host-guarantee-panel';

vi.mock('@/api/service-guarantee.api', () => ({
  fetchServiceDocumentUrl: vi.fn(),
  fetchHostServicePayment: vi.fn(),
  fetchHostServiceProblem: vi.fn(),
  confirmHostServiceOk: vi.fn(),
  reportHostServiceProblem: vi.fn(),
  withdrawHostServiceProblem: vi.fn(),
  addHostServiceProblemPhoto: vi.fn(),
  requestHostServiceProblemReview: vi.fn(),
  answerHostServiceRedo: vi.fn(),
}));
vi.mock('@/api/service-payment-terms.api', () => ({ fetchServicePaymentTerms: vi.fn() }));
const flags = vi.hoisted(() => ({ value: {} as Record<string, boolean> }));
vi.mock('@/hooks/use-feature-flags', () => ({ useFeatureFlags: () => ({ flags: flags.value, isLoading: false }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const request = { id: 'sr-1', status: 'Completato' } as ServiceRequest;

const held: HostServicePayment = {
  status: 'Held',
  heldByCasaZen: true,
  guaranteed: true,
  amountCents: 11000,
  guaranteeCents: 1000,
  refundedCents: 0,
  releaseAt: '2026-12-05T10:00:00Z',
  canConfirmOk: true,
  canReportProblem: true,
};

const problem: HostServiceProblem = {
  id: 'd1',
  status: 'AwaitingSupplier',
  reason: 'incomplete',
  openedBy: 'host',
  noShow: false,
  text: 'Mancano le finestre.',
  openedAt: '2026-12-04T12:00:00Z',
  supplierReplyDueAt: '2026-12-05T12:00:00Z',
  supplierReplied: false,
  resolvedAt: null,
  refundCents: null,
  settled: false,
};

function renderPanel(shown: ServiceRequest = request, canAct = true) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(createElement(QueryClientProvider, { client }, createElement(HostGuaranteePanel, { context: 'short-rent', request: shown, canAct })));
}

const photo = (name: string, type = 'image/jpeg') => new File(['x'], name, { type });

const aiDecision: ServiceDisputeAi = {
  outcome: 'for_supplier',
  refundCents: null,
  confidence: 94,
  reasons: ['La lista è completa e gli orari sono coerenti.'],
  read: ['customer_text', 'supplier_reply', 'checklist'],
  notRead: ['photos', 'payment_data'],
  hold: 'none',
  assessedAt: '2026-12-04T15:00:00Z',
  appliesAt: '2026-12-05T15:00:00Z',
  decidedByAi: false,
  humanReviewRequestedAt: null,
  humanReviewRequestedBy: null,
};

beforeEach(async () => {
  vi.resetAllMocks();
  vi.mocked(fetchServicePaymentTerms).mockRejectedValue(new Error('offline'));
  flags.value = {};
  await i18n.changeLanguage('it');
  vi.mocked(fetchHostServicePayment).mockResolvedValue(held);
  vi.mocked(fetchHostServiceProblem).mockResolvedValue(null);
  vi.mocked(confirmHostServiceOk).mockResolvedValue(request);
  vi.mocked(reportHostServiceProblem).mockResolvedValue(problem);
  vi.mocked(withdrawHostServiceProblem).mockResolvedValue({ ...problem, status: 'Withdrawn' });
});

afterEach(() => {
  cleanup();
});

describe('The guarantee of CasaZen on a marketplace job, as the host sees it (decision of 2026-12-04)', () => {
  it('Panel_BeforeTheJobIsDone_AsksNothing', () => {
    renderPanel({ ...request, status: 'PresoInCarico' });

    expect(fetchHostServicePayment).not.toHaveBeenCalled();
    expect(screen.queryByTestId('host-guarantee-panel')).not.toBeInTheDocument();
  });

  it('Panel_HeldPayment_ShowsTheTotalTheGuaranteeAndUntilWhenCasaZenHoldsTheMoney', async () => {
    renderPanel();

    const panel = await screen.findByTestId('host-guarantee-panel');
    expect(fetchHostServicePayment).toHaveBeenCalledWith('short-rent', 'sr-1');
    expect(panel).toHaveTextContent(/110/);
    expect(panel).toHaveTextContent(i18n.t('serviceGuarantee.guarantee'));
    expect(screen.getByTestId('host-guarantee-text')).toHaveTextContent(i18n.t('serviceGuarantee.refundRule'));
    expect(screen.getByTestId('host-guarantee-confirm-ok')).toBeInTheDocument();
    expect(screen.getByTestId('host-guarantee-report')).toBeInTheDocument();
  });

  it('Panel_PaymentOutsideCasaZen_ShowsNothing', async () => {
    vi.mocked(fetchHostServicePayment).mockResolvedValue(null);
    renderPanel();

    await waitFor(() => expect(fetchHostServicePayment).toHaveBeenCalled());
    expect(screen.queryByTestId('host-guarantee-panel')).not.toBeInTheDocument();
  });

  it('Panel_TuttoAPosto_ReleasesThePaymentAfterTheHostConfirms', async () => {
    renderPanel();
    fireEvent.click(await screen.findByTestId('host-guarantee-confirm-ok'));

    fireEvent.click(within(screen.getByTestId('host-guarantee-confirm-dialog')).getByTestId('host-guarantee-confirm-send'));

    await waitFor(() => expect(confirmHostServiceOk).toHaveBeenCalledWith('short-rent', 'sr-1'));
  });

  it('Panel_ReportProblem_NeedsAReasonAndTheWordsForOther', async () => {
    renderPanel();
    fireEvent.click(await screen.findByTestId('host-guarantee-report'));
    const dialog = screen.getByTestId('host-guarantee-report-dialog');

    fireEvent.click(within(dialog).getByTestId('host-guarantee-report-send'));
    expect(within(dialog).getByText(i18n.t('serviceGuarantee.report.reasonRequired'))).toBeInTheDocument();

    fireEvent.click(within(dialog).getByLabelText(i18n.t('serviceDispute.reasons.other')));
    fireEvent.click(within(dialog).getByTestId('host-guarantee-report-send'));
    expect(within(dialog).getByText(i18n.t('serviceGuarantee.report.textRequired'))).toBeInTheDocument();
    expect(reportHostServiceProblem).not.toHaveBeenCalled();

    fireEvent.click(within(dialog).getByLabelText(i18n.t('serviceDispute.reasons.incomplete')));
    fireEvent.change(within(dialog).getByTestId('host-guarantee-report-text'), { target: { value: ' Mancano le finestre. ' } });
    fireEvent.click(within(dialog).getByTestId('host-guarantee-report-send'));

    await waitFor(() => expect(reportHostServiceProblem).toHaveBeenCalledWith('short-rent', 'sr-1', { reason: 'incomplete', text: 'Mancano le finestre.', ask: null }));
    expect(within(dialog).queryByTestId('host-guarantee-report-ask')).not.toBeInTheDocument();
    expect(addHostServiceProblemPhoto).not.toHaveBeenCalled();
  });

  it('Panel_ReportProblem_SendsWhatTheHostAsksAndThenEachPhoto', async () => {
    flags.value = { serviceDisputeEvidence: true };
    vi.mocked(addHostServiceProblemPhoto).mockResolvedValue(problem);
    const done = {
      ...request,
      checklist: [
        { id: 'cleaning.rooms', done: true, doneAt: '2026-12-04T10:24:00Z' },
        { id: 'cleaning.bathrooms', done: true, doneAt: '2026-12-04T10:41:00Z' },
      ],
      workPhotos: [
        { id: 'p1', url: '/api/x/1', uploadedAt: '2026-12-04T10:05:00Z', phase: 'Before' as const },
        { id: 'p2', url: '/api/x/2', uploadedAt: '2026-12-04T11:48:00Z', phase: 'After' as const },
      ],
    } as ServiceRequest;
    renderPanel(done);
    fireEvent.click(await screen.findByTestId('host-guarantee-report'));
    const dialog = screen.getByTestId('host-guarantee-report-dialog');

    expect(within(dialog).getByTestId('host-guarantee-report-proof-summary')).toHaveTextContent('Lista 2 di 2 con gli orari · 1 foto all’arrivo · 1 foto finale. Non devi caricare nulla.');
    expect(within(dialog).getByText(i18n.t('serviceGuarantee.report.textHint'))).toBeInTheDocument();

    fireEvent.click(within(dialog).getByLabelText(i18n.t('serviceDispute.reasons.incomplete')));
    fireEvent.click(within(within(dialog).getByTestId('host-guarantee-report-ask')).getByLabelText(i18n.t('serviceDispute.asks.redo')));
    fireEvent.change(within(dialog).getByTestId('host-guarantee-report-photo'), {
      target: { files: [photo('bagno.jpg'), photo('nota.pdf', 'application/pdf'), photo('scala.png', 'image/png')] },
    });
    expect(within(dialog).getByTestId('host-guarantee-report-photo-rejected')).toHaveTextContent('nota.pdf');
    expect(within(dialog).getByTestId('host-guarantee-report-photos')).toHaveTextContent('bagno.jpg');
    fireEvent.click(within(dialog).getByTestId('host-guarantee-report-send'));

    await waitFor(() => expect(addHostServiceProblemPhoto).toHaveBeenCalledTimes(2));
    expect(reportHostServiceProblem).toHaveBeenCalledWith('short-rent', 'sr-1', { reason: 'incomplete', text: '', ask: 'redo' });
    expect(vi.mocked(reportHostServiceProblem).mock.invocationCallOrder[0]).toBeLessThan(vi.mocked(addHostServiceProblemPhoto).mock.invocationCallOrder[0]);
    expect(vi.mocked(addHostServiceProblemPhoto).mock.calls.map(([, , file]) => file.name)).toEqual(['bagno.jpg', 'scala.png']);
    await waitFor(() => expect(screen.queryByTestId('host-guarantee-report-dialog')).not.toBeInTheDocument());
  });

  it('Panel_ReportProblem_APhotoThatFails_KeepsTheReportAndSaysWhichOne', async () => {
    flags.value = { serviceDisputeEvidence: true };
    vi.mocked(addHostServiceProblemPhoto).mockResolvedValueOnce(problem).mockRejectedValueOnce(new Error('network'));
    renderPanel();
    fireEvent.click(await screen.findByTestId('host-guarantee-report'));
    const dialog = screen.getByTestId('host-guarantee-report-dialog');

    fireEvent.click(within(dialog).getByLabelText(i18n.t('serviceDispute.reasons.not_done')));
    fireEvent.change(within(dialog).getByTestId('host-guarantee-report-photo'), { target: { files: [photo('uno.jpg'), photo('due.jpg')] } });
    fireEvent.click(within(dialog).getByTestId('host-guarantee-report-send'));

    const sent = await screen.findByText(i18n.t('serviceGuarantee.report.sentTitle'));
    const phase = sent.closest('[data-testid="host-guarantee-report-dialog"]') as HTMLElement;
    expect(phase).toHaveAttribute('data-phase', 'sent');
    expect(within(phase).getByTestId('host-guarantee-report-photo-failures')).toHaveTextContent('due.jpg');
    expect(within(phase).getByTestId('host-guarantee-report-photo-failures')).not.toHaveTextContent('uno.jpg');
    expect(reportHostServiceProblem).toHaveBeenCalledTimes(1);
  });

  it('Panel_OpenProblem_ShowsItsStateAndCanBeWithdrawn', async () => {
    vi.mocked(fetchHostServicePayment).mockResolvedValue({ ...held, status: 'Disputed', canConfirmOk: false, canReportProblem: false });
    vi.mocked(fetchHostServiceProblem).mockResolvedValue(problem);
    renderPanel();

    const note = await screen.findByTestId('host-guarantee-problem');
    expect(note).toHaveAttribute('data-status', 'AwaitingSupplier');
    expect(note).toHaveTextContent(i18n.t('serviceDispute.reasons.incomplete'));
    expect(screen.queryByTestId('host-guarantee-confirm-ok')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('host-guarantee-withdraw'));

    await waitFor(() => expect(withdrawHostServiceProblem).toHaveBeenCalledWith('short-rent', 'sr-1'));
  });

  it('Panel_SupplierReply_ShowsTheOfferToComeBackAndBothSidesPhotos', async () => {
    flags.value = { serviceDisputeEvidence: true };
    vi.mocked(fetchHostServicePayment).mockResolvedValue({ ...held, status: 'Disputed', canConfirmOk: false, canReportProblem: false });
    vi.mocked(fetchHostServiceProblem).mockResolvedValue({
      ...problem,
      status: 'AwaitingDecision',
      ask: 'partial_refund',
      supplierReplied: true,
      supplierReply: 'Il bagno di sopra era chiuso a chiave.',
      supplierOffer: 'redo',
      photos: [
        { id: 'a', side: 'payer', url: '/api/service-requests/sr-1/problem/photos/a', addedAt: '2026-12-04T12:01:00Z' },
        { id: 'b', side: 'supplier', url: '/api/service-requests/sr-1/problem/photos/b', addedAt: '2026-12-04T13:01:00Z' },
      ],
      canAddPhotos: true,
    });
    renderPanel();

    expect(await screen.findByTestId('host-guarantee-problem-ask')).toHaveTextContent('Chiedi: un rimborso parziale.');
    expect(screen.getByTestId('host-guarantee-problem-reply')).toHaveTextContent('Il bagno di sopra era chiuso a chiave.');
    expect(screen.getByTestId('host-guarantee-problem-redo')).toHaveTextContent(i18n.t('serviceDispute.redo.offer'));
    expect(screen.getByTestId('host-guarantee-problem-your-photos')).toBeInTheDocument();
    expect(screen.getByTestId('host-guarantee-problem-supplier-photos')).toBeInTheDocument();
  });

  it('Panel_RedoOffer_TheHostAccepts_AndTheAnswerReplacesTheButtons', async () => {
    vi.mocked(fetchHostServicePayment).mockResolvedValue({ ...held, status: 'Disputed', canConfirmOk: false, canReportProblem: false });
    vi.mocked(fetchHostServiceProblem).mockResolvedValue({ ...problem, status: 'AwaitingDecision', supplierReplied: true, supplierOffer: 'redo', redoAnswer: 'none', canAnswerRedo: true });
    vi.mocked(answerHostServiceRedo).mockImplementation(async () => {
      const answered: HostServiceProblem = { ...problem, status: 'AwaitingDecision', supplierReplied: true, supplierOffer: 'redo', redoAnswer: 'accepted', redoAnsweredAt: '2026-12-04T14:00:00Z', canAnswerRedo: false };
      vi.mocked(fetchHostServiceProblem).mockResolvedValue(answered);
      return answered;
    });
    renderPanel();

    fireEvent.click(await screen.findByTestId('dispute-redo-accept'));

    await waitFor(() => expect(answerHostServiceRedo).toHaveBeenCalledWith('short-rent', 'sr-1', true));
    expect(answerHostServiceRedo).toHaveBeenCalledTimes(1);
    expect(await screen.findByTestId('dispute-redo-answer')).toHaveTextContent(i18n.t('serviceDispute.redo.accepted'));
    expect(screen.getByTestId('dispute-redo-answer')).toHaveTextContent(i18n.t('serviceDispute.redo.withdrawWhenFine'));
    expect(screen.queryByTestId('dispute-redo-decline')).not.toBeInTheDocument();
  });

  it('Panel_RedoOffer_WithoutThePermission_ShowsTheOfferButNoAnswer', async () => {
    vi.mocked(fetchHostServicePayment).mockResolvedValue({ ...held, status: 'Disputed', canConfirmOk: false, canReportProblem: false });
    vi.mocked(fetchHostServiceProblem).mockResolvedValue({ ...problem, status: 'AwaitingDecision', supplierReplied: true, supplierOffer: 'redo', redoAnswer: 'none', canAnswerRedo: true });
    renderPanel(request, false);

    expect(await screen.findByTestId('host-guarantee-problem-redo')).toBeInTheDocument();
    expect(screen.queryByTestId('dispute-redo-accept')).not.toBeInTheDocument();
  });

  it('shows the charge, the settled refund and its credit note with the actual net spend', async () => {
    vi.mocked(fetchHostServicePayment).mockResolvedValue({
      ...held, status: 'Refunded', amountCents: 22000, refundedCents: 22000, canConfirmOk: false, canReportProblem: false,
      stripeHistory: {
        paidAt: '2026-12-18T14:42:00Z', paymentIntentId: 'pi_example', chargeId: 'ch_example',
        invoice: { reference: 'in_example', number: 'INV-01' },
        refunds: [{ status: 'Succeeded', amountCents: 22000, at: '2026-12-23T04:00:00Z', refundId: 're_example',
          creditNote: { reference: 'cn_example', number: 'INV-01-CN-01' } }],
      },
    });
    vi.mocked(fetchServiceDocumentUrl).mockRejectedValue(new Error('offline'));
    renderPanel({ ...request, status: 'Annullato', cancelledBy: 'System', cancellationReason: 'DisputeResolved' });
    const history = await screen.findByTestId('stripe-history');
    for (const text of ['220 €', 'pi_example', 'ch_example', 're_example', 'INV-01', 'INV-01-CN-01']) {
      expect(history).toHaveTextContent(text);
    }
    fireEvent.click(within(history).getByRole('button', { name: /Ricevuta Stripe/ }));
    expect(fetchServiceDocumentUrl).toHaveBeenCalledWith('short-rent', 'sr-1', 'ch_example');
    expect(await screen.findByText(/Ricevuta non disponibile/)).toBeInTheDocument();
    fireEvent.click(within(history).getByRole('button', { name: /Nota di credito/ }));
    expect(fetchServiceDocumentUrl).toHaveBeenCalledWith('short-rent', 'sr-1', 'cn_example');
    expect(await screen.findByText(/PDF non disponibile/)).toBeInTheDocument();
  });

  it.each([
    [20000, null, '200 €'],
    [22000, 'open', '220 €'],
    [22000, 'paid', '200 €'],
  ] as const)('accounts for the guarantee after refund %s and correction %s', async (refundedCents, status, net) => {
    vi.mocked(fetchHostServicePayment).mockResolvedValue({
      ...held, amountCents: 22000, guaranteeCents: 2000, refundedCents, canConfirmOk: false, canReportProblem: false,
      stripeHistory: {
        paidAt: '2026-12-18T14:42:00Z',
        refunds: [{ status: 'Succeeded', amountCents: refundedCents, at: '2026-12-23T04:00:00Z' }],
        guaranteeCorrection: status ? { status, amountCents: 2000, chargeId: status === 'paid' ? 'ch_correction' : null, invoice: { reference: 'in_guarantee', number: 'G-01' } } : null,
      },
    });
    vi.mocked(fetchHostServiceProblem).mockResolvedValue({ ...problem, status: 'ResolvedForCustomer', settled: true, refundCents: refundedCents });
    renderPanel(request);
    expect(await screen.findByTestId('stripe-history')).toBeInTheDocument();
    expect(screen.getByTestId('host-guarantee-panel')).toHaveTextContent(new RegExp(`Rimborso netto\\s*${net}`));
    if (status === 'paid') {
      expect(screen.getByTestId('stripe-history')).toHaveTextContent('ch_correction');
      expect(screen.getByTestId('host-guarantee-panel')).toHaveTextContent(/Rimborso netto\s*200 €/);
      expect(await screen.findByTestId('host-guarantee-problem-refund')).toHaveTextContent('Rimborso netto ricevuto di 200 €');
    }
    if (status) expect(screen.getByTestId('stripe-history')).toHaveTextContent('G-01');
  });

  it.each(['Pending', 'Failed', 'Canceled'])('does not subtract an unconfirmed refund (%s)', async (status) => {
    vi.mocked(fetchHostServicePayment).mockResolvedValue({
      ...held, stripeHistory: { paidAt: '2026-12-18T14:42:00Z', chargeId: 'ch_example',
        refunds: [{ status, amountCents: 11000, at: '2026-12-23T04:00:00Z' }] },
    });
    renderPanel(request);
    expect(await screen.findByTestId('stripe-history')).not.toHaveTextContent(/Rimborso[^€]*€\s*Riuscito/);
    expect(screen.getByTestId('host-guarantee-panel')).not.toHaveTextContent('Rimborso netto');
  });

  it.each([true, false])('shows the actual refund state after closure (settled %s)', async (settled) => {
    vi.mocked(fetchHostServicePayment).mockResolvedValue({ ...held, status: settled ? 'Refunded' : 'Disputed', refundedCents: settled ? 22000 : 0, amountCents: 22000, canConfirmOk: false, canReportProblem: false });
    vi.mocked(fetchHostServiceProblem).mockResolvedValue({ ...problem, status: 'ResolvedForCustomer', settled, refundCents: 22000, noShow: true, openedBy: 'system' });
    renderPanel({ ...request, status: 'Annullato', cancelledBy: 'System', cancellationReason: 'DisputeResolved' });
    const refund = await screen.findByTestId('host-guarantee-problem-refund');
    expect(refund).toHaveTextContent(i18n.t(settled ? 'serviceGuarantee.problem.refundDone' : 'serviceGuarantee.problem.refundPending', { amount: '220 €' }));
    expect(fetchHostServicePayment).toHaveBeenCalledWith('short-rent', 'sr-1');
  });

  it('Panel_NoShow_TakenJobPastItsEnd_ReadsTheGuarantee', async () => {
    renderPanel({ ...request, status: 'PresoInCarico', scheduledEnd: '2020-01-01T10:00:00Z' });

    await screen.findByTestId('host-guarantee-panel');
    expect(fetchHostServicePayment).toHaveBeenCalledWith('short-rent', 'sr-1');
  });

  it('Panel_NoShow_TakenJobNotYetEnded_AsksNothing', () => {
    renderPanel({ ...request, status: 'InCorso', scheduledEnd: '2099-01-01T10:00:00Z' });

    expect(fetchHostServicePayment).not.toHaveBeenCalled();
  });

  it('Panel_AiDecision_SaysWhatItReadAndLetsTheHostAskForAPerson', async () => {
    flags.value = { serviceDisputeAiTriage: true };
    vi.mocked(fetchHostServicePayment).mockResolvedValue({ ...held, status: 'Disputed', canConfirmOk: false, canReportProblem: false });
    vi.mocked(fetchHostServiceProblem).mockResolvedValue({ ...problem, status: 'AwaitingDecision', ai: aiDecision, canRequestHumanReview: true });
    const reviewed: HostServiceProblem = {
      ...problem,
      status: 'AwaitingDecision',
      ai: { ...aiDecision, humanReviewRequestedAt: '2026-12-04T16:00:00Z', humanReviewRequestedBy: 'payer' },
      canRequestHumanReview: false,
    };
    vi.mocked(requestHostServiceProblemReview).mockImplementation(async () => {
      vi.mocked(fetchHostServiceProblem).mockResolvedValue(reviewed);
      return reviewed;
    });
    renderPanel();

    const ai = await screen.findByTestId('dispute-ai');
    expect(within(ai).getByTestId('dispute-ai-outcome')).toHaveTextContent(i18n.t('serviceDispute.ai.payer.forSupplier'));
    expect(within(ai).getByTestId('dispute-ai-reasons')).toHaveTextContent('La lista è completa e gli orari sono coerenti.');
    expect(ai).toHaveTextContent('Non ha letto: le foto, i dati di pagamento.');
    expect(within(ai).getByTestId('dispute-ai-applies')).toHaveTextContent(/Diventa definitiva il 5 dicembre/);

    fireEvent.click(within(ai).getByTestId('dispute-ai-review'));

    await waitFor(() => expect(requestHostServiceProblemReview).toHaveBeenCalledWith('short-rent', 'sr-1'));
    expect(await screen.findByTestId('dispute-ai-review-requested')).toBeInTheDocument();
    expect(screen.queryByTestId('dispute-ai-review')).not.toBeInTheDocument();
  });

  it('Panel_AiDecision_StaysHiddenWithTheFlagOff', async () => {
    vi.mocked(fetchHostServicePayment).mockResolvedValue({ ...held, status: 'Disputed', canConfirmOk: false, canReportProblem: false });
    vi.mocked(fetchHostServiceProblem).mockResolvedValue({ ...problem, ai: aiDecision, canRequestHumanReview: true });
    renderPanel();

    await screen.findByTestId('host-guarantee-problem');
    expect(screen.queryByTestId('dispute-ai')).not.toBeInTheDocument();
  });

  it('Panel_WithoutThePermission_ShowsTheGuaranteeButNoAction', async () => {
    renderPanel(request, false);

    await screen.findByTestId('host-guarantee-panel');
    expect(screen.queryByTestId('host-guarantee-confirm-ok')).not.toBeInTheDocument();
    expect(screen.queryByTestId('host-guarantee-report')).not.toBeInTheDocument();
  });
});
