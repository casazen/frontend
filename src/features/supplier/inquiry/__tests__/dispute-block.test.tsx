import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import i18n from '@/i18n/config';
import { addSupplierDisputePhoto, fetchSupplierDispute, replySupplierDispute, requestSupplierDisputeReview } from '@/api/supplier-inquiry.api';
import type { ServiceDisputeAi } from '@/types/service-dispute';
import type { SupplierServiceRequest } from '@/types/service-request';
import type { SupplierServiceDispute } from '@/types/supplier-inquiry';
import { RequestDispute } from '../dispute-block';

vi.mock('@/api/supplier-inquiry.api', () => ({
  fetchSupplierDispute: vi.fn(),
  replySupplierDispute: vi.fn(),
  addSupplierDisputePhoto: vi.fn(),
  requestSupplierDisputeReview: vi.fn(),
}));
const flags = vi.hoisted(() => ({ value: {} as Record<string, boolean> }));
vi.mock('@/hooks/use-feature-flags', () => ({ useFeatureFlags: () => ({ flags: flags.value, isLoading: false }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const NOW = new Date('2026-12-17T14:00:00Z');

const request = {
  id: 'sr-1',
  rentalContext: 'ShortRent',
  status: 'Completato',
  category: 'cleaning',
  urgency: 'Normal',
  paymentMode: 'Online',
  clientName: 'Marta TEST',
  createdAt: '2026-12-16T08:00:00Z',
  updatedAt: '2026-12-17T11:52:00Z',
  price: { amountCents: 7000, basis: 'estimated', currency: 'EUR' },
  checklist: [
    { id: 'cleaning.rooms', done: true, doneAt: '2026-12-17T09:24:00Z' },
    { id: 'cleaning.bathrooms', done: true, doneAt: '2026-12-17T09:41:00Z' },
  ],
  workPhotos: [
    { id: 'w1', url: '/api/supplier/requests/sr-1/photos/w1', uploadedAt: '2026-12-17T09:05:00Z', phase: 'Before' },
    { id: 'w2', url: '/api/supplier/requests/sr-1/photos/w2', uploadedAt: '2026-12-17T10:48:00Z', phase: 'After' },
  ],
  requiredBeforePhotos: 1,
  requiredAfterPhotos: 1,
} as unknown as SupplierServiceRequest;

const dispute: SupplierServiceDispute = {
  id: 'd1',
  serviceRequestId: 'sr-1',
  status: 'AwaitingSupplier',
  reason: 'incomplete',
  openedBy: 'customer',
  noShow: false,
  customerText: 'Il bagno al piano di sopra non è stato pulito.',
  openedAt: '2026-12-17T11:40:00Z',
  replyDueAt: '2026-12-17T17:40:00Z',
  reply: null,
  repliedAt: null,
  canReply: true,
  ask: 'partial_refund',
  supplierOffer: null,
  photos: [{ id: 'c1', side: 'payer', url: '/api/supplier/requests/sr-1/dispute/photos/c1', addedAt: '2026-12-17T11:41:00Z' }],
  canAddPhotos: true,
};

const decided: ServiceDisputeAi = {
  outcome: 'for_customer',
  refundCents: 2000,
  confidence: 95,
  reasons: ['Nessuna foto finale mostra il bagno al piano di sopra.'],
  read: ['customer_text', 'supplier_reply', 'checklist'],
  notRead: ['photos', 'payment_data'],
  hold: 'none',
  assessedAt: '2026-12-17T15:00:00Z',
  appliesAt: '2026-12-18T03:00:00Z',
  decidedByAi: false,
  humanReviewRequestedAt: null,
  humanReviewRequestedBy: null,
};

function renderBlock() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(createElement(QueryClientProvider, { client }, createElement(RequestDispute, { request, suspended: false })));
}

beforeEach(async () => {
  vi.resetAllMocks();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  flags.value = { supplierOnlinePayments: true, serviceDisputeEvidence: true };
  await i18n.changeLanguage('it');
  vi.mocked(fetchSupplierDispute).mockResolvedValue(dispute);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('The reply of the supplier to a dispute', () => {
  it('Dispute_Open_ShowsTheDeadlineWhatTheCustomerAsksAndTheProofAlreadyAttached', async () => {
    renderBlock();

    const block = await screen.findByTestId('supplier-dispute');
    expect(within(block).getByTestId('supplier-dispute-deadline')).toHaveTextContent('Hai tempo fino alle 18:40 per rispondere. Se non rispondi, decide comunque CasaZen.');
    expect(within(block).getByTestId('supplier-dispute-text')).toHaveTextContent('Il bagno al piano di sopra non è stato pulito.');
    expect(within(block).getByTestId('supplier-dispute-ask')).toHaveTextContent('Chiede: un rimborso parziale');
    expect(within(block).getByTestId('supplier-dispute-client-photos-list')).toBeInTheDocument();
    expect(within(block).getByTestId('supplier-dispute-proof-summary')).toHaveTextContent('Lista 2 di 2 · 1 foto all’arrivo · 1 foto finale');
    expect(within(block).getByText(i18n.t('supplier.dispute.replyHint'))).toBeInTheDocument();
    expect(within(block).getByTestId('supplier-dispute-money')).toHaveTextContent(i18n.t('supplier.dispute.money.AwaitingSupplier'));
  });

  it('Dispute_OneTap_OffersToComeBackWithoutWriting', async () => {
    vi.mocked(replySupplierDispute).mockResolvedValue({ ...dispute, status: 'AwaitingDecision', canReply: false, supplierOffer: 'redo', repliedAt: '2026-12-17T14:01:00Z' });
    renderBlock();

    fireEvent.click(await screen.findByTestId('supplier-dispute-redo-send'));

    await waitFor(() => expect(replySupplierDispute).toHaveBeenCalledWith('sr-1', { offer: 'redo' }));
  });

  it('Dispute_OneTap_SendsTheWordsAlreadyWrittenAlongWithTheOffer', async () => {
    vi.mocked(replySupplierDispute).mockResolvedValue({ ...dispute, canReply: false, supplierOffer: 'redo' });
    renderBlock();

    fireEvent.change(await screen.findByTestId('supplier-dispute-reply-text'), { target: { value: '  Il bagno era chiuso a chiave.  ' } });
    fireEvent.click(screen.getByTestId('supplier-dispute-redo-send'));

    await waitFor(() => expect(replySupplierDispute).toHaveBeenCalledWith('sr-1', { text: 'Il bagno era chiuso a chiave.', offer: 'redo' }));
  });

  it('Dispute_WrittenReply_NeedsWordsAndSendsThemTrimmed', async () => {
    vi.mocked(replySupplierDispute).mockResolvedValue({ ...dispute, canReply: false, reply: 'Il bagno era chiuso a chiave.' });
    renderBlock();

    fireEvent.click(await screen.findByTestId('supplier-dispute-send'));
    expect(await screen.findByText(i18n.t('supplier.dispute.replyRequired'))).toBeInTheDocument();
    expect(replySupplierDispute).not.toHaveBeenCalled();

    fireEvent.change(screen.getByTestId('supplier-dispute-reply-text'), { target: { value: ' Il bagno era chiuso a chiave. ' } });
    fireEvent.click(screen.getByTestId('supplier-dispute-send'));

    await waitFor(() => expect(replySupplierDispute).toHaveBeenCalledWith('sr-1', { text: 'Il bagno era chiuso a chiave.' }));
  });

  it('Dispute_Photo_GoesUpOneAtATimeAndSaysWhichOneWasRefused', async () => {
    vi.mocked(addSupplierDisputePhoto).mockResolvedValue(dispute);
    renderBlock();

    fireEvent.change(await screen.findByTestId('supplier-dispute-photo'), {
      target: { files: [new File(['x'], 'bagno.jpg', { type: 'image/jpeg' }), new File(['x'], 'nota.txt', { type: 'text/plain' })] },
    });

    await waitFor(() => expect(addSupplierDisputePhoto).toHaveBeenCalledTimes(1));
    expect(vi.mocked(addSupplierDisputePhoto).mock.calls[0][1].name).toBe('bagno.jpg');
    expect(await screen.findByTestId('supplier-dispute-photo-failures')).toHaveTextContent('nota.txt');
  });

  it('Dispute_WithoutTheEvidenceFlag_HasNoOneTapAndNoPhotos', async () => {
    flags.value = { supplierOnlinePayments: true };
    renderBlock();

    await screen.findByTestId('supplier-dispute');
    expect(screen.queryByTestId('supplier-dispute-quick')).not.toBeInTheDocument();
    expect(screen.queryByTestId('supplier-dispute-photo')).not.toBeInTheDocument();
    expect(screen.queryByTestId('supplier-dispute-ask')).not.toBeInTheDocument();
  });

  it('Dispute_AiDecision_LetsTheSupplierAskForAPerson', async () => {
    flags.value = { supplierOnlinePayments: true, serviceDisputeEvidence: true, serviceDisputeAiTriage: true };
    const replied: SupplierServiceDispute = {
      ...dispute,
      status: 'AwaitingDecision',
      canReply: false,
      reply: 'Il bagno era chiuso a chiave.',
      repliedAt: '2026-12-17T13:05:00Z',
      ai: decided,
      canRequestHumanReview: true,
    };
    vi.mocked(fetchSupplierDispute).mockResolvedValue(replied);
    vi.mocked(requestSupplierDisputeReview).mockResolvedValue({ ...replied, ai: { ...decided, humanReviewRequestedAt: '2026-12-17T15:10:00Z', humanReviewRequestedBy: 'supplier' }, canRequestHumanReview: false });
    renderBlock();

    const ai = await screen.findByTestId('dispute-ai');
    expect(within(ai).getByTestId('dispute-ai-outcome')).toHaveTextContent(/L’AI dà ragione al cliente: al cliente tornano 20\s?€/);
    expect(ai).toHaveTextContent('Non ha letto: le foto, i dati di pagamento.');

    fireEvent.click(within(ai).getByTestId('dispute-ai-review'));

    await waitFor(() => expect(requestSupplierDisputeReview).toHaveBeenCalledWith('sr-1'));
  });

  it('Dispute_RedoAnswered_TellsTheSupplierWhatTheCustomerChose', async () => {
    vi.mocked(fetchSupplierDispute).mockResolvedValue({ ...dispute, status: 'AwaitingDecision', canReply: false, supplierOffer: 'redo', redoAnswer: 'accepted', redoAnsweredAt: '2026-12-17T15:00:00Z' });
    renderBlock();

    const answer = await screen.findByTestId('supplier-dispute-redo-answer');
    expect(answer).toHaveTextContent(i18n.t('serviceDispute.redo.supplierAccepted'));
    expect(answer).toHaveAttribute('data-answer', 'accepted');
  });

  it('Dispute_RedoNotAnsweredYet_SaysNothingOfAnAnswer', async () => {
    vi.mocked(fetchSupplierDispute).mockResolvedValue({ ...dispute, status: 'AwaitingDecision', canReply: false, supplierOffer: 'redo', redoAnswer: 'none' });
    renderBlock();

    await screen.findByTestId('supplier-dispute-redo');
    expect(screen.queryByTestId('supplier-dispute-redo-answer')).not.toBeInTheDocument();
  });
});
