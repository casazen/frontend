import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';
import i18n from '@/i18n/config';
import { verificationApi } from '@/api/verification.api';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { expectNoAxeViolations } from '@/test/axe';
import type { IdentityRegisterPage, PendingVerification, VerificationCase } from '@/types/verification.types';
import { VerificationQueuePage } from '@/pages/VerificationQueuePage';

vi.mock('@/api/verification.api', () => ({
  verificationApi: {
    getPending: vi.fn(),
    getMetrics: vi.fn(),
    requestNewPhoto: vi.fn(),
    proposeVideoCall: vi.fn(),
    messageGuest: vi.fn(),
    reopen: vi.fn(),
    getEvidencePicture: vi.fn(),
    getCase: vi.fn(),
    decide: vi.fn(),
    addEvidence: vi.fn(),
    getWhatsAppCandidates: vi.fn(),
    addWhatsAppEvidence: vi.fn(),
    sendAccessCode: vi.fn(),
    revealAccessCode: vi.fn(),
    getRegister: vi.fn(),
    exportRegister: vi.fn(),
  },
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: () => ({ hasPermission: () => true }) }));
vi.mock('@/lib/file-download', async (original) => ({ ...(await original<typeof import('@/lib/file-download')>()), saveBlobAs: vi.fn() }));

const TO_REVIEW = '11111111-1111-4111-8111-111111111111';
const AWAITING = '22222222-2222-4222-8222-222222222222';
const WALK_IN = '33333333-3333-4333-8333-333333333333';

const toReview: PendingVerification = {
  bookingId: TO_REVIEW,
  propertyId: 'p-1',
  propertyName: 'Villa Demo',
  checkInDate: '2099-10-10T00:00:00Z',
  checkOutDate: '2099-10-12T00:00:00Z',
  guestName: 'Mario Rossi',
  guestEmail: 'mario@example.com',
  biometricOutcome: 'Escalate',
  biometricAttempts: 1,
  raisedAt: '2099-10-01T08:00:00Z',
  reasons: [{ check: 'similarity', result: 'between_thresholds', value: 0.78, threshold: 0.85 }],
  stage: 'to_review',
};

const awaiting: PendingVerification = {
  ...toReview,
  bookingId: AWAITING,
  propertyName: 'Casa Mare',
  guestName: 'Anna Verdi',
  guestEmail: null,
  stage: 'awaiting_guest',
  photoRequestedAt: '2099-10-02T09:30:00Z',
};

function caseOf(bookingId: string, overrides: Partial<VerificationCase> = {}): VerificationCase {
  return {
    bookingId,
    propertyId: 'p-1',
    propertyName: 'Villa Demo',
    guestName: bookingId === AWAITING ? 'Anna Verdi' : 'Mario Rossi',
    checkInDate: '2099-10-10T00:00:00Z',
    checkOutDate: '2099-10-12T00:00:00Z',
    outcome: 'escalate',
    canDecide: true,
    prefill: { firstName: 'Mario', lastName: 'Rossi', documentType: 'IDENT', documentNumber: 'CA00000AA', birthDate: '1980-02-03' },
    evidence: [
      { id: 'e-doc', kind: 'documentPortrait', createdAt: '2099-10-01T08:00:00Z', expiresAt: '2099-10-13T00:00:00Z', source: 'checkin', contentType: 'image/jpeg' },
      { id: 'e-face', kind: 'frame', createdAt: '2099-10-01T08:00:00Z', expiresAt: '2099-10-13T00:00:00Z', source: 'checkin', contentType: 'image/jpeg' },
    ],
    methods: ['online_review', 'in_person', 'chat', 'whatsapp', 'email', 'other'],
    ...overrides,
  };
}

const register: IdentityRegisterPage = {
  items: [
    {
      id: 'r-1',
      sequence: 7,
      bookingId: TO_REVIEW,
      propertyId: 'p-1',
      propertyName: 'Villa Demo',
      action: 'approved',
      method: 'in_person',
      actorName: 'Operatore Test',
      guestName: 'Mario Rossi',
      note: 'Documento visto',
      document: { documentType: 'IDENT', documentNumber: 'CA00000AA' },
      evidence: [{ kind: 'selfie', source: 'whatsapp', sha256: 'a'.repeat(64), addedAt: '2099-10-01T08:00:00Z' }],
      channels: ['email'],
      createdAt: '2099-10-01T10:00:00Z',
      entryHash: 'b'.repeat(64),
      payloadIntact: true,
    },
  ],
  totalCount: 1,
  page: 1,
  pageSize: 50,
  chain: { intact: true, entries: 7 },
};

function renderPage(path = '/app/short-rent/verifications', flags: Partial<typeof DEFAULT_FEATURE_FLAGS> = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, identityOperatorWorkbench: true, ...flags }, isLoading: false }}>
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[path]}>
          <VerificationQueuePage />
        </MemoryRouter>
      </QueryClientProvider>
    </FeatureFlagsContext.Provider>,
  );
}

function problem(status: number, code: string, detail: string) {
  const config = { headers: new AxiosHeaders() } as InternalAxiosRequestConfig;
  return new AxiosError('failed', String(status), config, undefined, {
    status,
    statusText: '',
    headers: {},
    config,
    data: { status, code, detail },
  });
}

beforeEach(async () => {
  vi.clearAllMocks();
  vi.mocked(verificationApi.getPending).mockResolvedValue([toReview, awaiting]);
  vi.mocked(verificationApi.getCase).mockImplementation(async (bookingId) => caseOf(bookingId));
  vi.mocked(verificationApi.getEvidencePicture).mockResolvedValue(new Blob(['x'], { type: 'image/jpeg' }));
  vi.mocked(verificationApi.getRegister).mockResolvedValue(register);
  globalThis.URL.createObjectURL = vi.fn(() => 'blob:picture');
  globalThis.URL.revokeObjectURL = vi.fn();
  await i18n.changeLanguage('it');
});

afterEach(() => {
  cleanup();
});

async function openCase(name: string) {
  fireEvent.click(await screen.findByRole('button', { name: new RegExp(name) }));
  return screen.findByTestId('verification-case');
}

function tickChecks() {
  for (const check of ['face', 'document', 'data']) fireEvent.click(screen.getByTestId(`workbench-check-${check}`));
}

describe('VerificationWorkbenchPage', () => {
  it('Workbench_FlagOff_ShowsTheOldQueue', async () => {
    vi.mocked(verificationApi.getMetrics).mockReturnValue(new Promise(() => undefined));
    renderPage('/app/short-rent/verifications', { identityOperatorWorkbench: false });

    expect(await screen.findByTestId('verification-list')).toBeInTheDocument();
    expect(screen.queryByTestId('workbench-views')).not.toBeInTheDocument();
  });

  it('Workbench_NewPhotoRequested_KeepsTheVerificationInTheWaitingTab', async () => {
    renderPage();

    expect(await screen.findByTestId('workbench-view-to_review')).toHaveTextContent('Da verificare (1)');
    expect(screen.getByTestId('workbench-view-awaiting_guest')).toHaveTextContent("In attesa dell'ospite (1)");
    expect(within(screen.getByTestId('workbench-queue')).queryByText('Anna Verdi')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('workbench-view-awaiting_guest'));
    const panel = await openCase('Anna Verdi');

    expect(within(panel).getByTestId('awaiting-since')).toBeInTheDocument();
    expect(within(panel).getByTestId('workbench-approve')).toBeInTheDocument();
    expect(within(panel).getByTestId('workbench-request-photo')).toHaveTextContent('Invia di nuovo il link');
  });

  it('Workbench_Case_ShowsFaceAndDocumentSideBySide', async () => {
    renderPage();
    const panel = await openCase('Mario Rossi');

    await waitFor(() => expect(within(panel).getAllByRole('img').length).toBeGreaterThanOrEqual(2));
    expect(within(within(panel).getByTestId('workbench-compare-face')).getByTestId('workbench-evidence')).toHaveAttribute('data-kind', 'frame');
    expect(within(within(panel).getByTestId('workbench-compare-document')).getByTestId('workbench-evidence')).toHaveAttribute('data-kind', 'documentPortrait');
    expect(verificationApi.getEvidencePicture).toHaveBeenCalledWith(TO_REVIEW, 'e-face', expect.anything());
    await expectNoAxeViolations(panel);
  });

  it('Workbench_Approve_IsBlockedUntilTheOperatorConfirmsTheChecks', async () => {
    renderPage();
    const panel = await openCase('Mario Rossi');

    expect(within(panel).getByTestId('workbench-approve')).toBeDisabled();
    tickChecks();
    expect(within(panel).getByTestId('workbench-approve')).toBeEnabled();
  });

  it('Workbench_ManualApproval_RecordsMethodDocumentAndNote_ThenOffersTheCodeWhenNoChannel', async () => {
    vi.mocked(verificationApi.decide).mockResolvedValue({ outcome: 'accept', accessCode: { status: 'no_channel', channels: [] } });
    vi.mocked(verificationApi.revealAccessCode).mockResolvedValue({ code: '4821' });
    renderPage();
    await openCase('Mario Rossi');
    tickChecks();
    fireEvent.click(screen.getByTestId('workbench-approve'));

    const dialog = await screen.findByTestId('decision-dialog-approve');
    fireEvent.click(within(dialog).getByLabelText(/Di persona/));
    expect(within(dialog).getByLabelText(/Numero del documento/)).toHaveValue('CA00000AA');
    expect(within(dialog).getByLabelText(/Data di nascita/)).toHaveValue('1980-02-03');
    fireEvent.change(within(dialog).getByLabelText('Nota per il registro'), { target: { value: 'Documento visto alla consegna delle chiavi' } });
    fireEvent.click(within(dialog).getByTestId('decision-submit'));

    await waitFor(() =>
      expect(verificationApi.decide).toHaveBeenCalledWith(TO_REVIEW, {
        approve: true,
        method: 'in_person',
        note: 'Documento visto alla consegna delle chiavi',
        document: { firstName: 'Mario', lastName: 'Rossi', documentType: 'IDENT', documentNumber: 'CA00000AA', birthDate: '1980-02-03' },
        sendAccessCode: true,
      }),
    );
    const code = await screen.findByTestId('access-code-dialog');
    expect(within(code).getByTestId('access-code-no-channel')).toBeInTheDocument();
    fireEvent.click(within(code).getByRole('button', { name: /Mostra il codice/ }));
    expect(await within(code).findByTestId('access-code-value')).toHaveTextContent('4821');
    expect(verificationApi.revealAccessCode).toHaveBeenCalledWith(TO_REVIEW);
  });

  it('Workbench_ManualApproval_WithoutDocumentNumber_ShowsTheFieldErrorAndSendsNothing', async () => {
    vi.mocked(verificationApi.getCase).mockResolvedValue(caseOf(TO_REVIEW, { prefill: {}, evidence: [] }));
    renderPage();
    await openCase('Mario Rossi');
    tickChecks();
    fireEvent.click(screen.getByTestId('workbench-approve'));

    const dialog = await screen.findByTestId('decision-dialog-approve');
    fireEvent.change(within(dialog).getByLabelText('Nota per il registro'), { target: { value: 'Visto in videochiamata' } });
    fireEvent.click(within(dialog).getByTestId('decision-submit'));

    expect(within(dialog).getAllByText('Campo obbligatorio')).toHaveLength(4);
    expect(within(dialog).getByLabelText(/Numero del documento/)).toHaveAttribute('aria-invalid', 'true');
    expect(verificationApi.decide).not.toHaveBeenCalled();
  });

  it('Workbench_NoPhotos_StillLetsTheOperatorApproveByHand', async () => {
    vi.mocked(verificationApi.getCase).mockResolvedValue(caseOf(TO_REVIEW, { evidence: [] }));
    renderPage();
    const panel = await openCase('Mario Rossi');

    expect(within(panel).getByText('Nessuna foto disponibile')).toBeInTheDocument();
    tickChecks();
    expect(within(panel).getByTestId('workbench-approve')).toBeEnabled();
  });

  it('Workbench_Reject_RequiresANote', async () => {
    vi.mocked(verificationApi.decide).mockResolvedValue({ outcome: 'reject', accessCode: null });
    renderPage();
    await openCase('Mario Rossi');
    fireEvent.click(screen.getByTestId('workbench-reject'));

    const dialog = await screen.findByTestId('decision-dialog-reject');
    fireEvent.click(within(dialog).getByTestId('decision-submit'));
    expect(within(dialog).getByText('Scrivi almeno 3 caratteri.')).toBeInTheDocument();
    expect(verificationApi.decide).not.toHaveBeenCalled();

    fireEvent.change(within(dialog).getByLabelText('Perché rifiuti?'), { target: { value: 'Volto diverso' } });
    fireEvent.click(within(dialog).getByTestId('decision-submit'));
    await waitFor(() =>
      expect(verificationApi.decide).toHaveBeenCalledWith(TO_REVIEW, expect.objectContaining({ approve: false, note: 'Volto diverso', document: null, sendAccessCode: false })),
    );
  });

  it('Workbench_ServerRefusesTheDecision_KeepsTheDialogAndWhatWasTyped', async () => {
    vi.mocked(verificationApi.decide).mockRejectedValue(problem(409, 'verification_already_approved', 'Già approvata'));
    renderPage();
    await openCase('Mario Rossi');
    fireEvent.click(screen.getByTestId('workbench-reject'));
    const dialog = await screen.findByTestId('decision-dialog-reject');
    fireEvent.change(within(dialog).getByLabelText('Perché rifiuti?'), { target: { value: 'Volto diverso' } });
    fireEvent.click(within(dialog).getByTestId('decision-submit'));

    await waitFor(() => expect(verificationApi.decide).toHaveBeenCalled());
    expect(screen.getByTestId('decision-dialog-reject')).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Perché rifiuti?')).toHaveValue('Volto diverso');
  });

  it('Workbench_RequestNewPhoto_ShowsTheLinkToSendByHand', async () => {
    vi.mocked(verificationApi.requestNewPhoto).mockResolvedValue({ link: 'https://example.com/checkin/abc', channels: [] });
    renderPage();
    await openCase('Mario Rossi');
    fireEvent.click(screen.getByTestId('workbench-request-photo'));

    const dialog = await screen.findByTestId('new-photo-dialog');
    expect(within(dialog).getByTestId('new-photo-link')).toHaveTextContent('https://example.com/checkin/abc');
    expect(within(dialog).getByText(/non ha email né chat/)).toBeInTheDocument();
  });

  it('Workbench_MessageGuest_SendsTheEditedTextAndSaysOnWhichChannels', async () => {
    vi.mocked(verificationApi.messageGuest).mockResolvedValue({ channels: ['chat', 'whatsapp'] });
    renderPage();
    await openCase('Mario Rossi');
    expect(screen.queryByText(/videochiamata/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('workbench-message-guest'));

    const text = await screen.findByTestId('guest-message-text');
    expect(text).toHaveValue("Ciao Mario Rossi, per completare il check-in di Villa Demo ci serve ancora una conferma della tua identità. Puoi mandarci qui una foto del documento e un selfie? Grazie!");
    fireEvent.change(text, { target: { value: '  Mandaci il retro del documento, grazie  ' } });
    fireEvent.click(screen.getByTestId('guest-message-send'));

    expect(await screen.findByTestId('guest-message-result')).toHaveTextContent('Messaggio inviato: Chat CasaZen, WhatsApp.');
    expect(verificationApi.messageGuest).toHaveBeenCalledWith(TO_REVIEW, 'Mandaci il retro del documento, grazie');
  });

  it('Workbench_MessageGuest_EmptyText_ShowsTheFieldErrorAndSendsNothing', async () => {
    renderPage();
    await openCase('Mario Rossi');
    fireEvent.click(screen.getByTestId('workbench-message-guest'));
    fireEvent.change(await screen.findByTestId('guest-message-text'), { target: { value: '   ' } });
    fireEvent.click(screen.getByTestId('guest-message-send'));

    expect(await screen.findByText('Scrivi il messaggio.')).toBeInTheDocument();
    expect(verificationApi.messageGuest).not.toHaveBeenCalled();
  });

  it('Workbench_MessageGuest_NoChannel_OffersTheTextToCopy', async () => {
    vi.mocked(verificationApi.messageGuest).mockResolvedValue({ channels: [] });
    renderPage();
    await openCase('Mario Rossi');
    fireEvent.click(screen.getByTestId('workbench-message-guest'));
    fireEvent.change(await screen.findByTestId('guest-message-text'), { target: { value: 'Ci serve il selfie' } });
    fireEvent.click(screen.getByTestId('guest-message-send'));

    expect(await screen.findByText('Messaggio non inviato')).toBeInTheDocument();
    expect(screen.getByTestId('guest-message-copy')).toHaveTextContent('Ci serve il selfie');
  });

  it('Workbench_MessageGuest_ServerRefuses_KeepsWhatWasTyped', async () => {
    vi.mocked(verificationApi.messageGuest).mockRejectedValue(problem(409, 'verification_stay_not_active', 'Il soggiorno è concluso'));
    renderPage();
    await openCase('Mario Rossi');
    fireEvent.click(screen.getByTestId('workbench-message-guest'));
    fireEvent.change(await screen.findByTestId('guest-message-text'), { target: { value: 'Ci serve il selfie' } });
    fireEvent.click(screen.getByTestId('guest-message-send'));

    expect(await screen.findByText('Il soggiorno è concluso')).toBeInTheDocument();
    expect(screen.getByTestId('guest-message-text')).toHaveValue('Ci serve il selfie');
  });

  it('Workbench_BookingNotInTheQueue_OpensItsCaseAnyway', async () => {
    vi.mocked(verificationApi.getCase).mockResolvedValue(caseOf(WALK_IN, { evidence: [], prefill: {} }));
    renderPage(`/app/short-rent/verifications?booking=${WALK_IN}`);

    expect(await screen.findByTestId('verification-case')).toBeInTheDocument();
    expect(screen.getByText(/non è nella coda/)).toBeInTheDocument();
    expect(verificationApi.getCase).toHaveBeenCalledWith(WALK_IN);
  });

  it('Workbench_ApprovedCase_OffersTheCodeAgain', async () => {
    vi.mocked(verificationApi.getCase).mockResolvedValue(caseOf(WALK_IN, { outcome: 'accept', evidence: [] }));
    vi.mocked(verificationApi.sendAccessCode).mockResolvedValue({ status: 'sent', channels: ['whatsapp'] });
    renderPage(`/app/short-rent/verifications?booking=${WALK_IN}`);

    fireEvent.click(await screen.findByTestId('workbench-open-code'));
    const dialog = await screen.findByTestId('access-code-dialog');
    fireEvent.click(within(dialog).getByTestId('access-code-send'));

    expect(await within(dialog).findByTestId('access-code-sent')).toHaveTextContent('WhatsApp');
    expect(screen.queryByTestId('workbench-approve')).not.toBeInTheDocument();
  });

  it('Workbench_RejectedCase_IsReopenedWithAReason_AndTheActionsComeBack', async () => {
    let outcome: VerificationCase['outcome'] = 'reject';
    vi.mocked(verificationApi.getCase).mockImplementation(async () => caseOf(WALK_IN, { outcome, evidence: [] }));
    vi.mocked(verificationApi.reopen).mockImplementation(async () => {
      outcome = null;
    });
    renderPage(`/app/short-rent/verifications?booking=${WALK_IN}`);

    fireEvent.click(await screen.findByTestId('workbench-reopen'));
    expect(screen.queryByTestId('workbench-approve')).not.toBeInTheDocument();
    fireEvent.click(await screen.findByTestId('reopen-submit'));
    expect(await screen.findByText('Scrivi il motivo (almeno 3 caratteri).')).toBeInTheDocument();
    expect(verificationApi.reopen).not.toHaveBeenCalled();

    fireEvent.change(screen.getByTestId('reopen-note'), { target: { value: ' Documento leggibile arrivato su WhatsApp ' } });
    fireEvent.click(screen.getByTestId('reopen-submit'));

    await waitFor(() => expect(verificationApi.reopen).toHaveBeenCalledWith(WALK_IN, 'Documento leggibile arrivato su WhatsApp'));
    expect(await screen.findByTestId('workbench-approve')).toBeInTheDocument();
    expect(screen.queryByTestId('workbench-reopen')).not.toBeInTheDocument();
  });

  it('Workbench_RejectedCaseOfAStayNoLongerActive_CannotBeReopened', async () => {
    vi.mocked(verificationApi.getCase).mockResolvedValue(caseOf(WALK_IN, { outcome: 'reject', canDecide: false, evidence: [] }));
    renderPage(`/app/short-rent/verifications?booking=${WALK_IN}`);

    expect(await screen.findByText(/Verifica rifiutata/)).toBeInTheDocument();
    expect(screen.queryByTestId('workbench-reopen')).not.toBeInTheDocument();
  });

  it('Workbench_Register_ShowsTheChainAndExportsTheCsv', async () => {
    vi.mocked(verificationApi.exportRegister).mockResolvedValue(new Blob(['csv']));
    const { saveBlobAs } = await import('@/lib/file-download');
    renderPage('/app/short-rent/verifications?view=register');

    expect(await screen.findByTestId('register-intact')).toHaveTextContent('Registro integro: 7 voci verificate');
    const row = screen.getByTestId('register-row');
    expect(row).toHaveTextContent('Approvata');
    expect(row).toHaveTextContent('Di persona');
    expect(row).toHaveTextContent('Documento visto');

    fireEvent.click(screen.getByTestId('register-filters-button'));
    fireEvent.change(screen.getByLabelText('Evento'), { target: { value: 'rejected' } });
    await waitFor(() => expect(verificationApi.getRegister).toHaveBeenLastCalledWith(expect.objectContaining({ action: 'rejected', page: 1 })));

    fireEvent.click(screen.getByTestId('register-export'));
    await waitFor(() => expect(saveBlobAs).toHaveBeenCalledWith(expect.any(Blob), expect.stringMatching(/^registro-verifiche-\d{4}-\d{2}-\d{2}\.csv$/)));
    expect(verificationApi.exportRegister).toHaveBeenCalledWith(expect.objectContaining({ action: 'rejected' }));
  });

  it('Workbench_Register_TellsWhenTheChainIsBroken', async () => {
    vi.mocked(verificationApi.getRegister).mockResolvedValue({ ...register, chain: { intact: false, entries: 7, firstBrokenSequence: 4 } });
    renderPage('/app/short-rent/verifications?view=register');

    expect(await screen.findByTestId('register-broken')).toHaveTextContent('Registro alterato dalla voce #4');
  });
});
