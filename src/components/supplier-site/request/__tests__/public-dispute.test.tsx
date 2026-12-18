import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import { publicBookingApi, type PublicBookingAccess, type PublicBookingDispute, type PublicBookingView } from '@/api/public-supplier-booking.api';
import type { ServiceDisputeAi } from '@/types/service-dispute';
import type { BookingRead } from '../public-dispute';
import { RequestView } from '../request-view';

vi.mock('@/api/service-payment-terms.api', () => ({ fetchServicePaymentTerms: () => Promise.reject(new Error('offline')) }));
const flags = vi.hoisted(() => ({ value: {} as Record<string, boolean> }));
vi.mock('@/hooks/use-feature-flags', () => ({ useFeatureFlags: () => ({ flags: flags.value, isLoading: false }) }));

const access: PublicBookingAccess = { slug: 'rossi-servizi', code: '7K2XM-9QD4T', email: 'cliente@example.test' };
const none = { canCancel: false, canReschedule: false, canRespondToProposal: false, canRespondToQuote: false, canConfirmOk: false, canReportProblem: false, canWithdrawProblem: false };

const doneView: PublicBookingView = {
  publicCode: '7K2XM-9QD4T',
  status: 'Completato',
  service: { name: 'Pulizia profonda', slug: 'pulizia-profonda' },
  supplier: { name: 'Rossi Servizi', slug: 'rossi-servizi' },
  startUtc: '2026-11-13T08:00:00Z',
  endUtc: '2026-11-13T10:00:00Z',
  startLocal: '2026-11-13T09:00:00+01:00',
  endLocal: '2026-11-13T11:00:00+01:00',
  place: { city: 'Monza', address: 'Via Roma 12' },
  price: { currency: 'EUR', amountCents: 9000, basis: 'final', lines: [] },
  cancellationTerms: { freeUntilUtc: '2026-11-12T08:00:00Z', freeUntilLocal: '2026-11-12T09:00:00+01:00', isFree: true },
  actions: { ...none, canConfirmOk: true, canReportProblem: true },
  payment: {
    status: 'held',
    amountCents: 9000,
    currency: 'EUR',
    refundedCents: 0,
    guaranteeCents: 500,
    releaseAtUtc: '2099-11-13T11:00:00Z',
    releaseAtLocal: '2099-11-13T12:00:00+01:00',
    workProof: {
      proofKind: 'OnSite',
      checklist: [
        { id: 'cleaning.kitchen', label: null, done: true, doneAt: '2026-11-13T09:10:00Z' },
        { id: 'extra-1', label: 'Pulire il balcone', done: false, doneAt: null },
      ],
      photos: [
        { id: 'w1', url: '', uploadedAt: '2026-11-13T08:05:00Z', phase: 'Before' },
        { id: 'w2', url: '', uploadedAt: '2026-11-13T09:55:00Z', phase: 'After' },
      ],
      completionNotes: null,
      startedAt: '2026-11-13T08:02:00Z',
      completedAt: '2026-11-13T09:58:00Z',
    },
  },
};

const dispute: PublicBookingDispute = {
  status: 'AwaitingDecision',
  reason: 'incomplete',
  noShow: false,
  openedByCasaZen: false,
  text: 'Il bagno non è stato pulito.',
  openedAt: '2026-11-13T12:00:00Z',
  supplierReplyDueAt: '2026-11-13T18:00:00Z',
  supplierReplied: true,
  settled: false,
  ask: 'partial_refund',
  supplierOffer: 'redo',
  supplierReply: 'Il bagno di sopra era chiuso a chiave.',
  photos: [
    { id: 'p1', side: 'payer', url: '', addedAt: '2026-11-13T12:01:00Z' },
    { id: 'p2', side: 'supplier', url: '', addedAt: '2026-11-13T13:01:00Z' },
  ],
  canAddPhotos: true,
  redoAnswer: 'none',
  canAnswerRedo: true,
};

const disputedView: PublicBookingView = {
  ...doneView,
  actions: { ...none, canWithdrawProblem: true },
  payment: { ...doneView.payment!, status: 'review', dispute },
};

const ai: ServiceDisputeAi = {
  outcome: 'ResolvedForSupplier',
  refundCents: null,
  confidence: 0.8,
  reasons: ['La lista è completa e gli orari sono coerenti.'],
  reasonsEn: ['The checklist is complete and the times add up.'],
  reviewDueAt: '2026-11-14T12:00:00Z',
  read: ['checklist'],
  notRead: [],
  hold: null,
  assessedAt: '2026-11-13T14:00:00Z',
  appliesAt: '2026-11-14T14:00:00Z',
  decidedByAi: false,
  humanReviewRequestedAt: '2026-11-13T15:00:00Z',
  humanReviewRequestedBy: 'payer',
};

const actWithAccess = () =>
  vi.fn(async (call: (shown: PublicBookingAccess) => Promise<PublicBookingView>) => {
    await call(access);
    return true;
  });

function renderView(view: PublicBookingView, options: { act?: ReturnType<typeof actWithAccess>; send?: ReturnType<typeof vi.fn>; read?: BookingRead } = {}) {
  const act = options.act ?? actWithAccess();
  const send = options.send ?? vi.fn(async (call: (shown: PublicBookingAccess) => Promise<PublicBookingView>) => void (await call(access)));
  const utils = render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <I18nextProvider i18n={i18n}>
        <MemoryRouter>
          <RequestView view={view} failure={null} pending={false} act={act} quiet={vi.fn().mockResolvedValue({ ok: true })} send={send} read={options.read} />
        </MemoryRouter>
      </I18nextProvider>
    </QueryClientProvider>,
  );
  return { act, send, ...utils };
}

beforeEach(async () => {
  flags.value = { serviceDisputeEvidence: true, serviceDisputeAiTriage: true };
  await i18n.changeLanguage('it');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('La mia richiesta: the dispute of the customer of a vitrine', () => {
  it('Report_WithEvidence_SendsTheAskThenEachPhoto_WithTheCredentialsOfTheBooking', async () => {
    const report = vi.spyOn(publicBookingApi, 'reportProblem').mockResolvedValue(disputedView);
    const photo = vi.spyOn(publicBookingApi, 'addProblemPhoto').mockResolvedValue(disputedView);
    const { act, send } = renderView(doneView);

    fireEvent.click(screen.getByRole('button', { name: 'Segnala un problema' }));
    fireEvent.click(screen.getByLabelText('Il lavoro è incompleto'));
    fireEvent.click(within(screen.getByTestId('supplier-request-report-ask')).getByLabelText(i18n.t('serviceDispute.asks.redo')));
    fireEvent.change(screen.getByTestId('supplier-request-report-photo'), { target: { files: [new File(['x'], 'bagno.jpg', { type: 'image/jpeg' })] } });
    fireEvent.click(screen.getByRole('button', { name: 'Invia la segnalazione' }));

    await waitFor(() => expect(photo).toHaveBeenCalledTimes(1));
    expect(act).toHaveBeenCalledTimes(1);
    expect(report).toHaveBeenCalledWith(access, 'incomplete', '', 'redo');
    expect(send).toHaveBeenCalledTimes(1);
    expect(photo.mock.calls[0][0]).toEqual(access);
    expect(photo.mock.calls[0][1].name).toBe('bagno.jpg');
    expect(report.mock.invocationCallOrder[0]).toBeLessThan(photo.mock.invocationCallOrder[0]);
  });

  it('Report_FlagOff_AsksNeitherTheWishNorThePhotos', () => {
    flags.value = {};
    renderView(doneView);

    fireEvent.click(screen.getByRole('button', { name: 'Segnala un problema' }));

    expect(screen.queryByTestId('supplier-request-report-ask')).not.toBeInTheDocument();
    expect(screen.queryByTestId('supplier-request-report-photo')).not.toBeInTheDocument();
  });

  it('Dispute_ShowsTheAskTheReplyAndBothSidesPhotos_AndTheCustomerAnswersTheOfferToComeBack', async () => {
    const answer = vi.spyOn(publicBookingApi, 'answerRedo').mockResolvedValue(disputedView);
    const { act } = renderView(disputedView);

    const block = screen.getByTestId('supplier-request-dispute');
    expect(within(block).getByTestId('supplier-request-dispute-ask')).toHaveTextContent('un rimborso parziale');
    expect(within(block).getByTestId('supplier-request-dispute-reply')).toHaveTextContent('Il bagno di sopra era chiuso a chiave.');
    expect(within(block).getByTestId('host-guarantee-problem-redo')).toHaveTextContent(i18n.t('serviceDispute.redo.offer'));
    expect(within(block).getByTestId('supplier-request-dispute-your-photos')).toBeInTheDocument();
    expect(within(block).getByTestId('supplier-request-dispute-supplier-photos')).toBeInTheDocument();
    expect(screen.getByTestId('supplier-request-dispute-close')).toBeInTheDocument();

    fireEvent.click(within(block).getByTestId('dispute-redo-decline'));

    await waitFor(() => expect(answer).toHaveBeenCalledWith(access, false));
    expect(act).toHaveBeenCalledTimes(1);
  });

  it('Dispute_RedoAlreadyAnswered_ShowsTheAnswerAndNoButtons', () => {
    renderView({ ...disputedView, payment: { ...disputedView.payment!, dispute: { ...dispute, redoAnswer: 'accepted', canAnswerRedo: false } } });

    expect(screen.getByTestId('dispute-redo-answer')).toHaveTextContent(i18n.t('serviceDispute.redo.accepted'));
    expect(screen.queryByTestId('dispute-redo-accept')).not.toBeInTheDocument();
  });

  it('Dispute_AiDecision_InEnglish_ShowsTheEnglishReasonsAndWhenAPersonDecides', async () => {
    await i18n.changeLanguage('en');
    renderView({ ...disputedView, payment: { ...disputedView.payment!, dispute: { ...dispute, ai } } });

    const block = screen.getByTestId('dispute-ai');
    expect(within(block).getByTestId('dispute-ai-reasons')).toHaveTextContent('The checklist is complete and the times add up.');
    expect(within(block).getByTestId('dispute-ai-reasons')).not.toHaveTextContent('La lista è completa');
    expect(within(block).getByTestId('dispute-ai-review-due')).toHaveTextContent(/A person from the CasaZen team decides by/);
    expect(screen.getByTestId('dispute-photos-after-ai')).toHaveTextContent(i18n.t('serviceDispute.photos.afterAi'));
  });

  it('Dispute_HumanReview_IsAskedWithTheCredentialsOfTheBooking', async () => {
    const review = vi.spyOn(publicBookingApi, 'requestHumanReview').mockResolvedValue(disputedView);
    const shownAi: ServiceDisputeAi = { ...ai, reviewDueAt: null, humanReviewRequestedAt: null, humanReviewRequestedBy: null };
    renderView({ ...disputedView, payment: { ...disputedView.payment!, dispute: { ...dispute, ai: shownAi, canRequestHumanReview: true } } });

    fireEvent.click(screen.getByTestId('dispute-ai-review'));

    await waitFor(() => expect(review).toHaveBeenCalledWith(access));
  });

  it('WorkProof_ShowsTheChecklist_AndReadsEachPhotoWithTheCredentials_ThenLetsItGo', async () => {
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn((blob: Blob) => `blob:${blob.size}`), revokeObjectURL: vi.fn() }));
    const workPhoto = vi.spyOn(publicBookingApi, 'workPhoto').mockResolvedValue(new Blob(['img']));
    const read: BookingRead = (call) => call(access);
    const { unmount } = renderView(doneView, { read });

    const proof = screen.getByTestId('supplier-request-proof');
    expect(within(proof).getByTestId('supplier-request-proof-list')).toHaveTextContent('Pulire il balcone');
    expect(within(proof).getByTestId('supplier-request-proof-list')).toHaveTextContent(i18n.t('workProof.itemOpen'));
    expect(within(proof).getByTestId('supplier-request-proof-before')).toBeInTheDocument();
    expect(within(proof).getByTestId('supplier-request-proof-after')).toBeInTheDocument();

    await waitFor(() => expect(workPhoto).toHaveBeenCalledTimes(2));
    expect(workPhoto.mock.calls.map(([shown, id]) => [shown, id])).toEqual([
      [access, 'w1'],
      [access, 'w2'],
    ]);

    unmount();
    expect(URL.revokeObjectURL).toHaveBeenCalled();
  });

  it('PaymentBlock_WithTheGuarantee_SaysTheRefundStopsAtThePriceOfTheSupplier', () => {
    renderView(doneView);

    expect(screen.getByTestId('supplier-request-refund-rule')).toHaveTextContent(i18n.t('serviceGuarantee.refundRule'));
  });
});
