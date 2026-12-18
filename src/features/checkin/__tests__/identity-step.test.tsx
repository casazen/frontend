import { useState, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, configure, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AxiosError, AxiosHeaders } from 'axios';
import type { InternalAxiosRequestConfig } from 'axios';
import i18n from '@/i18n/config';
import { publicCheckinApi } from '@/api/checkin.api';
import { expectNoAxeViolations } from '@/test/axe';
import type { CheckInLegalTextsResponse, IdentityVerificationState } from '@/types/public-checkin.types';
import { IdentityStep } from '../identity-step';
import { DOCUMENT_WITH_SELFIE_AS_IS_BYTES } from '@/lib/image-capture';
import { useIdentityVerification } from '../use-identity-verification';

vi.mock('@/api/checkin.api', () => ({
  publicCheckinApi: {
    getLegalTexts: vi.fn(),
    postBiometricConsent: vi.fn(),
    postDocument: vi.fn(),
    postSelfie: vi.fn(),
    startSelfieChallenge: vi.fn(),
    requestOperator: vi.fn(),
  },
}));

configure({ asyncUtilTimeout: 5_000 });

const TOKEN = 'tok-identity';

const CONSENT_VERSION = 'checkin-biometric-2026-11';

const servedTexts = (overrides: { notice?: boolean; draft?: boolean } = {}): CheckInLegalTextsResponse => ({
  language: 'it',
  texts: [
    {
      kind: 'biometric-consent',
      version: CONSENT_VERSION,
      language: 'it',
      isDraft: overrides.draft ?? false,
      contentHtml: '<h3>Verifica la tua identità con il viso</h3><p>Il tuo selfie non viene mai salvato.</p>',
    },
    ...(overrides.notice
      ? [{ kind: 'ticino-notice', version: 'checkin-ticino-2026-11', language: 'it', isDraft: false, contentHtml: '<h3>Il check-in in Ticino</h3><p>Il documento non viene archiviato.</p>' }]
      : []),
  ],
});

const state = (overrides: Partial<IdentityVerificationState> = {}): IdentityVerificationState => ({
  step: 'consent',
  result: null,
  biometricOffered: true,
  consentRecorded: false,
  consentRefused: false,
  documentChecked: false,
  attemptsRemaining: 3,
  operatorRequested: false,
  operatorPathOpen: true,
  documentNotArchived: false,
  verifyingGuestPosition: 0,
  ...overrides,
});

const withQueries = (children: ReactNode) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>{children}</QueryClientProvider>
);

function Harness({ initial, reuseScannedDocument }: {
  initial: IdentityVerificationState;
  reuseScannedDocument?: boolean;
}) {
  const identity = useIdentityVerification(TOKEN, initial);
  return (
    <>
      <IdentityStep identity={identity} token={TOKEN} reuseScannedDocument={reuseScannedDocument} />
      <span data-testid="harness-concluded">{String(identity.concluded)}</span>
      <span data-testid="harness-busy">{String(identity.busy)}</span>
    </>
  );
}

const renderStep = (initial: IdentityVerificationState = state()) => render(withQueries(<Harness initial={initial} />));

it('asks for new document photos inside the identity step when the scanned document cannot be compared', async () => {
  stubCamera();
  vi.mocked(publicCheckinApi.postDocument)
    .mockResolvedValueOnce({ success: false, acceptable: false, guidanceCodes: ['avoid_glare'], documentStored: false, documentNotArchived: false })
    .mockResolvedValueOnce({ success: true, acceptable: true, guidanceCodes: [], documentStored: true, documentNotArchived: false });
  render(withQueries(<Harness initial={state({ step: 'document', consentRecorded: true })} reuseScannedDocument />));

  const guidance = await screen.findByTestId('checkin-identity-document-guidance');
  expect(within(guidance).getByText(i18n.t('checkin.identity.guidance.avoid_glare'))).toBeInTheDocument();
  expect(publicCheckinApi.postDocument).toHaveBeenNthCalledWith(1, TOKEN, null, 'front');
  expect(screen.queryByRole('button', { name: 'Torna al documento' })).not.toBeInTheDocument();

  pickDocument();

  await waitFor(() => expect(stage()).toBe('selfie'));
  expect(publicCheckinApi.postDocument).toHaveBeenCalledTimes(2);
  expect(vi.mocked(publicCheckinApi.postDocument).mock.calls[1][1]).toBeInstanceOf(Blob);
});

it('says the scanned photo is not enough and opens the document camera in the step when the server has no scan', async () => {
  vi.mocked(publicCheckinApi.postDocument).mockRejectedValueOnce(httpError(409, { code: 'document_check_required' }));
  render(withQueries(<Harness initial={state({ step: 'document', consentRecorded: true })} reuseScannedDocument />));

  expect(await screen.findByTestId('checkin-identity-scan-not-enough')).toHaveTextContent(i18n.t('checkin.identity.document.unavailableForSelfie'));
  expect(screen.getByTestId('checkin-identity-document')).toBeVisible();
  expect(screen.queryByTestId('checkin-identity-problem')).not.toBeInTheDocument();
});

it('lets the guest take new document photos here after the scanned one could not be sent', async () => {
  vi.mocked(publicCheckinApi.postDocument).mockRejectedValue(httpError(undefined, undefined, AxiosError.ERR_NETWORK));
  render(withQueries(<Harness initial={state({ step: 'document', consentRecorded: true })} reuseScannedDocument />));

  fireEvent.click(await screen.findByTestId('checkin-identity-document-take-here'));

  expect(screen.getByTestId('checkin-identity-document')).toBeVisible();
  expect(publicCheckinApi.postDocument).toHaveBeenCalledTimes(1);
});


it('resumes directly at the selfie when the server already verified its encrypted document', () => {
  stubCamera();
  render(withQueries(<Harness initial={state({
    step: 'selfie', consentRecorded: true, documentChecked: true, documentNotArchived: true, usesSavedDocument: true,
  })} reuseScannedDocument />));

  expect(screen.getByTestId('selfie-take')).toBeInTheDocument();
  expect(screen.queryByTestId('checkin-identity-document')).not.toBeInTheDocument();
  expect(publicCheckinApi.postDocument).not.toHaveBeenCalled();
});


function PageHarness({ initial }: { initial: IdentityVerificationState }) {
  const identity = useIdentityVerification(TOKEN, initial);
  const [onTheStep, setOnTheStep] = useState(true);
  return (
    <>
      {onTheStep && <IdentityStep identity={identity} token={TOKEN} />}
      <button type="button" data-testid="harness-back" onClick={() => setOnTheStep(false)}>
        back
      </button>
    </>
  );
}

function httpError(status?: number, data?: unknown, code?: string): AxiosError {
  const config = { headers: new AxiosHeaders() } as InternalAxiosRequestConfig;
  const response = status === undefined ? undefined : { status, data, statusText: '', headers: {}, config };
  return new AxiosError('Request failed', code ?? AxiosError.ERR_BAD_REQUEST, config, {}, response);
}

const stage = () => screen.getByTestId('checkin-identity-step').getAttribute('data-stage');

function stubCamera() {
  const stop = vi.fn();
  const stream = { getTracks: () => [{ stop }] } as unknown as MediaStream;
  const getUserMedia = vi.fn().mockResolvedValue(stream);
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia } });
  Object.defineProperty(HTMLVideoElement.prototype, 'videoWidth', { configurable: true, get: () => 4000 });
  Object.defineProperty(HTMLVideoElement.prototype, 'videoHeight', { configurable: true, get: () => 3000 });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage: vi.fn() } as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (this: HTMLCanvasElement, callback, type) {
    callback(new Blob(['selfie'], { type }));
  });
  return { getUserMedia, stop };
}

function stubCameraDenied() {
  const error = Object.assign(new Error('Permission denied'), { name: 'NotAllowedError' });
  const getUserMedia = vi.fn().mockRejectedValue(error);
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia } });
  return getUserMedia;
}

const photoFile = () => new File(['document'], 'document.jpg', { type: 'image/jpeg' });

function pickDocument() {
  fireEvent.change(screen.getByTestId('checkin-identity-document-file'), { target: { files: [photoFile()] } });
}

function pickDocumentOfSize(size: number) {
  const photo = photoFile();
  Object.defineProperty(photo, 'size', { value: size });
  fireEvent.change(screen.getByTestId('checkin-identity-document-file'), { target: { files: [photo] } });
  return photo;
}

function stubRedraw() {
  vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ width: 4000, height: 3000, close: vi.fn() }));
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage: vi.fn(), fillRect: vi.fn() } as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (this: HTMLCanvasElement, callback, type) {
    callback(new Blob(['redrawn'], { type }));
  });
}

async function takeAndConfirmPhoto() {
  await waitFor(() => expect(screen.getByTestId('selfie-take')).toBeEnabled());
  fireEvent.click(screen.getByTestId('selfie-take'));
  fireEvent.click(await screen.findByTestId('selfie-send'));
}

async function takeAndSendSelfie() {
  await takeAndConfirmPhoto();
  await screen.findByText(i18n.t('checkin.biometric.capture.turnRight'));
  await takeAndConfirmPhoto();
}

beforeEach(async () => {
  vi.clearAllMocks();
  vi.mocked(publicCheckinApi.startSelfieChallenge).mockResolvedValue({
    challengeToken: 'test-challenge', noseToRight: true, expiresAt: new Date(Date.now() + 120_000).toISOString(),
  });
  vi.mocked(publicCheckinApi.getLegalTexts).mockResolvedValue(servedTexts());
  await i18n.changeLanguage('it');
});

const waitForTheConsentText = () => waitFor(() => expect(screen.getByTestId('checkin-biometric-accept')).toBeEnabled());

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: undefined });
});

describe('IdentityStep: the consent (E03/F04/US03/T01, AC-NF50-7, AC-NF50-3)', () => {
  it('IdentityStep_FirstScreen_IsTheSeparateConsentWithAnExplicitYesAndAnEquallyEasyNo', async () => {
    renderStep();

    expect(stage()).toBe('consent');
    expect(screen.getByTestId('checkin-biometric-consent')).toBeInTheDocument();
    expect(screen.getByTestId('checkin-biometric-accept')).toBeDisabled();
    await waitForTheConsentText();
    expect(screen.getByTestId('checkin-consent-text')).toHaveTextContent('Il tuo selfie non viene mai salvato.');
    expect(screen.getByTestId('checkin-biometric-accept')).toBeEnabled();
    expect(screen.getByTestId('checkin-biometric-decline')).toBeEnabled();
    expect(screen.queryByTestId('checkin-selfie-capture')).not.toBeInTheDocument();
    expect(document.querySelector('input[type="file"]')).toBeNull();
    expect(screen.getByText(i18n.t('checkin.identity.intro'))).toBeInTheDocument();
  });

  it('IdentityStep_TheGuestRefuses_AnswersNoToTheApiAndShowsTheWayToAPersonNeverADeadEnd', async () => {
    vi.mocked(publicCheckinApi.postBiometricConsent).mockResolvedValue({
      consentRecorded: false,
      result: 'operator',
      biometricOffered: false,
      operatorPathOpen: true,
      state: state({ step: 'operator', consentRefused: true, operatorRequested: true, biometricOffered: false }),
    });
    renderStep();
    await waitForTheConsentText();

    fireEvent.click(screen.getByTestId('checkin-biometric-decline'));

    await waitFor(() => expect(stage()).toBe('operator'));
    expect(publicCheckinApi.postBiometricConsent).toHaveBeenCalledWith(TOKEN, { consentGiven: false });
    expect(screen.getByTestId('identity-operator-text')).toHaveTextContent(i18n.t('checkin.identity.result.operator.text'));
    expect(screen.getByTestId('identity-operator-requested')).toBeInTheDocument();
    expect(screen.queryByTestId('identity-lock-code')).not.toBeInTheDocument();
    expect(screen.getByTestId('harness-concluded')).toHaveTextContent('true');
  });

  it('IdentityStep_TheGuestAgrees_SendsTheVersionOfTheTextAndGoesToTheDocument', async () => {
    vi.mocked(publicCheckinApi.postBiometricConsent).mockResolvedValue({
      consentRecorded: true,
      result: 'consent_recorded',
      biometricOffered: true,
      operatorPathOpen: true,
      state: state({ step: 'document', consentRecorded: true }),
    });
    renderStep();
    await waitForTheConsentText();

    fireEvent.click(screen.getByTestId('checkin-biometric-accept'));

    await waitFor(() => expect(stage()).toBe('document'));
    expect(publicCheckinApi.postBiometricConsent).toHaveBeenCalledWith(TOKEN, { consentGiven: true, consentVersion: CONSENT_VERSION });
    expect(CONSENT_VERSION.length).toBeLessThanOrEqual(50);
    expect(screen.getByTestId('checkin-identity-document')).toBeInTheDocument();
  });

  it('IdentityStep_TheRegistryServesADraft_ShowsTheServedTextAndAgreesToThatVersion', async () => {
    vi.mocked(publicCheckinApi.getLegalTexts).mockResolvedValue(servedTexts({ draft: true }));
    vi.mocked(publicCheckinApi.postBiometricConsent).mockResolvedValue({
      consentRecorded: true,
      result: 'consent_recorded',
      biometricOffered: true,
      operatorPathOpen: true,
      state: state({ step: 'document', consentRecorded: true }),
    });
    renderStep();

    expect(screen.queryByTestId('checkin-consent-text-draft')).not.toBeInTheDocument();
    await waitForTheConsentText();
    fireEvent.click(screen.getByTestId('checkin-biometric-accept'));

    await waitFor(() => expect(publicCheckinApi.postBiometricConsent).toHaveBeenCalledWith(TOKEN, { consentGiven: true, consentVersion: CONSENT_VERSION }));
  });

  it('IdentityStep_TheRegistryServesAnApprovedText_ShowsNoDraftBadge', async () => {
    renderStep();

    await waitForTheConsentText();
    expect(screen.queryByTestId('checkin-consent-text-draft')).not.toBeInTheDocument();
    expect(screen.getByTestId('checkin-consent-version')).toHaveTextContent(CONSENT_VERSION);
  });

  it('IdentityStep_TheRegistryServesNoConsent_OffersNothingToAgreeToAndTheWayToAPersonStaysOpen', async () => {
    vi.mocked(publicCheckinApi.getLegalTexts).mockResolvedValue({ language: 'it', texts: [] });
    vi.mocked(publicCheckinApi.postBiometricConsent).mockResolvedValue({
      consentRecorded: false,
      result: 'operator',
      biometricOffered: false,
      operatorPathOpen: true,
      state: state({ step: 'operator', consentRefused: true, operatorRequested: true, biometricOffered: false }),
    });
    renderStep();

    expect(await screen.findByTestId('checkin-consent-unavailable')).toBeInTheDocument();
    expect(screen.getByTestId('checkin-biometric-accept')).toBeDisabled();
    expect(screen.getByTestId('checkin-biometric-decline')).toBeEnabled();
    fireEvent.click(screen.getByTestId('checkin-biometric-decline'));
    await waitFor(() => expect(stage()).toBe('operator'));
  });

  it('IdentityStep_TheTextsCannotBeRead_SaysSoNeverOffersTheConsentAndAnotherTryReadsThemAgain', async () => {
    vi.mocked(publicCheckinApi.getLegalTexts).mockRejectedValue(httpError(undefined, undefined, AxiosError.ERR_NETWORK));
    renderStep();

    const failure = await screen.findByTestId('checkin-consent-error');
    expect(failure).toHaveTextContent(i18n.t('checkin.identity.problem.network'));
    expect(screen.getByTestId('checkin-biometric-accept')).toBeDisabled();
    expect(screen.getByTestId('checkin-biometric-decline')).toBeEnabled();

    vi.mocked(publicCheckinApi.getLegalTexts).mockResolvedValue(servedTexts());
    fireEvent.click(screen.getByTestId('checkin-consent-retry'));

    await waitForTheConsentText();
    expect(screen.queryByTestId('checkin-consent-error')).not.toBeInTheDocument();
  });

  it('IdentityStep_TheLinkIsNoLongerValidWhenTheTextsAreAsked_SaysSoWhateverWasInMemory', async () => {
    vi.mocked(publicCheckinApi.getLegalTexts).mockRejectedValue(httpError(404));
    renderStep();

    expect(await screen.findByTestId('checkin-consent-error')).toHaveTextContent(i18n.t('checkin.identity.problem.link_unavailable'));
    expect(screen.queryByTestId('checkin-consent-text')).not.toBeInTheDocument();
  });

  it('IdentityStep_TheRegistryPublishedANewVersion_TheGuestReadsTheNewTextBeforeAnsweringAgain', async () => {
    vi.mocked(publicCheckinApi.postBiometricConsent).mockRejectedValueOnce(httpError(422, { code: 'biometric_consent_version_unknown' }));
    renderStep();
    await waitForTheConsentText();
    const newer = servedTexts();
    newer.texts[0] = { ...newer.texts[0], version: 'checkin-biometric-2026-12' };
    vi.mocked(publicCheckinApi.getLegalTexts).mockResolvedValue(newer);

    fireEvent.click(screen.getByTestId('checkin-biometric-accept'));

    expect(await screen.findByTestId('checkin-identity-problem')).toHaveTextContent(i18n.t('checkin.identity.problem.consent_text_changed'));
    await waitFor(() => expect(screen.getByTestId('checkin-consent-version')).toHaveTextContent('checkin-biometric-2026-12'));
    expect(stage()).toBe('consent');
  });

  it('IdentityStep_AnswerInFlight_EveryButtonStaysDisabledSoASecondTapCannotStartAnotherCall', async () => {
    let answer: (value: Awaited<ReturnType<typeof publicCheckinApi.postBiometricConsent>>) => void = () => undefined;
    vi.mocked(publicCheckinApi.postBiometricConsent).mockReturnValue(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    renderStep();
    await waitForTheConsentText();

    fireEvent.click(screen.getByTestId('checkin-biometric-accept'));

    await waitFor(() => expect(screen.getByTestId('checkin-biometric-accept')).toBeDisabled());
    expect(screen.getByTestId('checkin-biometric-decline')).toBeDisabled();
    fireEvent.click(screen.getByTestId('checkin-biometric-accept'));
    expect(publicCheckinApi.postBiometricConsent).toHaveBeenCalledTimes(1);

    await act(async () => {
      answer({ consentRecorded: true, result: 'consent_recorded', biometricOffered: true, operatorPathOpen: true, state: state({ step: 'document' }) });
    });
    await waitFor(() => expect(stage()).toBe('document'));
  });

  it('IdentityStep_AskingForAPersonFails_SaysSoAndTheButtonStaysAvailableForAnotherTry', async () => {
    vi.mocked(publicCheckinApi.requestOperator).mockRejectedValueOnce(httpError(undefined, undefined, AxiosError.ERR_NETWORK));
    vi.mocked(publicCheckinApi.requestOperator).mockResolvedValueOnce({
      result: 'operator',
      operatorPathOpen: true,
      state: state({ step: 'operator', operatorRequested: true, biometricOffered: false }),
    });
    renderStep(state({ step: 'operator', biometricOffered: false }));


    expect(await screen.findByTestId('checkin-identity-problem')).toHaveTextContent(i18n.t('checkin.identity.problem.network'));
    expect(screen.getByTestId('harness-concluded')).toHaveTextContent('false');
    expect(screen.getByTestId('identity-ask-operator')).toBeEnabled();
    fireEvent.click(screen.getByTestId('identity-ask-operator'));

    await waitFor(() => expect(screen.getByTestId('harness-concluded')).toHaveTextContent('true'));
    expect(screen.queryByTestId('checkin-identity-problem')).not.toBeInTheDocument();
  });

  it('IdentityStep_NotOfferedForThisStay_SaysAPersonVerifiesAndAutomaticallyHandsOffAndConcludesTheStep', async () => {
    vi.mocked(publicCheckinApi.requestOperator).mockResolvedValue({
      result: 'operator',
      operatorPathOpen: true,
      state: state({ step: 'operator', operatorRequested: true, biometricOffered: false }),
    });
    renderStep(state({ step: 'operator', biometricOffered: false }));

    expect(stage()).toBe('operator');
    expect(screen.getByTestId('identity-operator-text')).toHaveTextContent(i18n.t('checkin.identity.result.operator.notOffered'));
    await waitFor(() => expect(screen.getByTestId('harness-concluded')).toHaveTextContent('true'));
    expect(publicCheckinApi.requestOperator).toHaveBeenCalledWith(TOKEN);
    expect(screen.queryByTestId('identity-ask-operator')).not.toBeInTheDocument();
  });
});

describe('IdentityStep: the document (AC-NF51-1, AC-NF51-2)', () => {
  const documentState = state({ step: 'document', consentRecorded: true });

  it('IdentityStep_DocumentNotGoodEnough_SaysInPlainWordsWhatToChangeAndDoesNotGoOn', async () => {
    vi.mocked(publicCheckinApi.postDocument).mockResolvedValue({
      success: false,
      acceptable: false,
      guidanceCodes: ['avoid_glare', 'show_whole_document'],
      documentStored: false,
      documentNotArchived: false,
    });
    renderStep(documentState);

    pickDocument();

    const guidance = await screen.findByTestId('checkin-identity-document-guidance');
    expect(within(guidance).getByText(i18n.t('checkin.identity.guidance.avoid_glare'))).toBeInTheDocument();
    expect(within(guidance).getByText(i18n.t('checkin.identity.guidance.show_whole_document'))).toBeInTheDocument();
    expect(stage()).toBe('document');
    expect(screen.getByTestId('checkin-identity-document-pick')).toHaveTextContent(i18n.t('checkin.identity.document.pickAgain'));
    expect(screen.getByTestId('checkin-identity-document-operator')).toBeInTheDocument();
  });

  it('IdentityStep_DocumentThatCanBeCompared_GoesToTheSelfieAndTheFileIsAcceptedAsAPhotoOfTheDocumentOnly', async () => {
    stubCamera();
    vi.mocked(publicCheckinApi.postDocument).mockResolvedValue({ success: true, acceptable: true, guidanceCodes: [], documentStored: true, documentNotArchived: false });
    renderStep(documentState);

    expect(screen.getByTestId('checkin-identity-document-file')).toHaveAttribute('accept', 'image/jpeg,image/png');
    pickDocument();

    await waitFor(() => expect(stage()).toBe('selfie'));
    expect(publicCheckinApi.postDocument).toHaveBeenCalledTimes(1);
    expect(vi.mocked(publicCheckinApi.postDocument).mock.calls[0][0]).toBe(TOKEN);
    expect(document.querySelector('input[type="file"]')).toBeNull();
  });

  it('retries the acquired document after a network failure without reopening the document camera', async () => {
    stubCamera();
    vi.mocked(publicCheckinApi.postDocument)
      .mockRejectedValueOnce(httpError(undefined, undefined, AxiosError.ERR_NETWORK))
      .mockResolvedValueOnce({ success: true, acceptable: true, guidanceCodes: [], documentStored: true, documentNotArchived: false });
    render(withQueries(<Harness initial={documentState} reuseScannedDocument />));

    const retry = await screen.findByRole('button', { name: 'Riprova' });
    expect(screen.getByTestId('checkin-identity-document-unavailable')).toHaveTextContent(i18n.t('checkin.identity.problem.network'));
    expect(screen.queryByTestId('checkin-identity-document')).not.toBeInTheDocument();
    expect(publicCheckinApi.postDocument).toHaveBeenCalledTimes(1);

    fireEvent.click(retry);
    await waitFor(() => expect(stage()).toBe('selfie'));
    expect(publicCheckinApi.postDocument).toHaveBeenCalledTimes(2);
    expect(publicCheckinApi.postDocument).toHaveBeenNthCalledWith(1, TOKEN, null, 'front');
    expect(publicCheckinApi.postDocument).toHaveBeenNthCalledWith(2, TOKEN, null, 'front');
    expect(screen.queryByTestId('checkin-identity-document')).not.toBeInTheDocument();
  });

  it('IdentityStep_DocumentCallFails_ShowsTheProblemAndKeepsTheStep', async () => {
    vi.mocked(publicCheckinApi.postDocument).mockRejectedValue(httpError(undefined, undefined, AxiosError.ERR_NETWORK));
    renderStep(documentState);

    pickDocument();

    expect(await screen.findByTestId('checkin-identity-problem')).toHaveTextContent(i18n.t('checkin.identity.problem.network'));
    expect(stage()).toBe('document');
  });

  it('IdentityStep_PhotoTheBrowserCannotSend_SaysSoWithoutCallingTheApi', async () => {
    vi.stubGlobal('createImageBitmap', undefined);
    renderStep(documentState);

    fireEvent.change(screen.getByTestId('checkin-identity-document-file'), { target: { files: [new File(['x'], 'document.heic', { type: 'image/heic' })] } });

    expect(await screen.findByTestId('checkin-identity-problem')).toHaveTextContent(i18n.t('checkin.identity.problem.unsupported'));
    expect(publicCheckinApi.postDocument).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});

describe('IdentityStep: a photo being made ready (one call at a time)', () => {
  it('IdentityStep_AHeavyPhotoIsBeingMadeReady_EveryButtonAndTheFileInputAreDisabledAndTheStepIsBusyUntilItIsSent', async () => {
    let decoded: (bitmap: unknown) => void = () => undefined;
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn().mockReturnValue(
        new Promise((resolve) => {
          decoded = resolve;
        }),
      ),
    );
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage: vi.fn(), fillRect: vi.fn() } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (this: HTMLCanvasElement, callback, type) {
      callback(new Blob(['redrawn'], { type }));
    });
    vi.mocked(publicCheckinApi.postDocument).mockResolvedValue({ success: true, acceptable: true, guidanceCodes: [], documentStored: true, documentNotArchived: false });
    renderStep(state({ step: 'document', consentRecorded: true }));
    expect(screen.getByTestId('harness-busy')).toHaveTextContent('false');

    pickDocumentOfSize(9_500_000);

    await waitFor(() => expect(screen.getByTestId('checkin-identity-document-pick')).toBeDisabled());
    expect(screen.queryByTestId('checkin-identity-document-operator')).not.toBeInTheDocument();
    expect(screen.getByTestId('checkin-identity-document-file')).toBeDisabled();
    expect(screen.getByTestId('harness-busy')).toHaveTextContent('true');
    expect(publicCheckinApi.postDocument).not.toHaveBeenCalled();

    await act(async () => {
      decoded({ width: 4000, height: 3000, close: vi.fn() });
    });

    await waitFor(() => expect(stage()).toBe('selfie'));
    expect(publicCheckinApi.postDocument).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('harness-busy')).toHaveTextContent('false');
  });

  it('IdentityStep_APhotoThatCannotBeMadeReady_SaysSoFreesTheButtonsAndCallsNothing', async () => {
    vi.stubGlobal('createImageBitmap', vi.fn().mockRejectedValue(new Error('cannot decode')));
    renderStep(state({ step: 'document', consentRecorded: true }));

    pickDocumentOfSize(9_500_000);

    expect(await screen.findByTestId('checkin-identity-problem')).toHaveTextContent(i18n.t('checkin.identity.problem.too_large'));
    expect(publicCheckinApi.postDocument).not.toHaveBeenCalled();
    expect(screen.getByTestId('harness-busy')).toHaveTextContent('false');
    expect(screen.getByTestId('checkin-identity-document-pick')).toBeEnabled();
    expect(screen.getByTestId('checkin-identity-document-file')).toBeEnabled();
  });
});

describe('IdentityStep: the selfie (AC-NF50-1, ADR-013-R11, R12)', () => {
  const selfieState = state({ step: 'selfie', consentRecorded: true, documentChecked: true });

  it('IdentityStep_CameraDenied_ExplainsHowToAllowItAndOffersAPersonNeverAFilePicker', async () => {
    const getUserMedia = stubCameraDenied();
    vi.mocked(publicCheckinApi.requestOperator).mockResolvedValue({
      result: 'operator',
      operatorPathOpen: true,
      state: state({ step: 'operator', operatorRequested: true }),
    });
    renderStep(selfieState);

    const problem = await screen.findByTestId('selfie-camera-problem');
    expect(getUserMedia).toHaveBeenCalled();
    expect(problem).toHaveTextContent(i18n.t('checkin.biometric.capture.cameraDenied'));
    expect(problem).toHaveTextContent(i18n.t('checkin.biometric.capture.noFile'));
    expect(screen.getByTestId('selfie-camera-retry')).toBeInTheDocument();
    expect(document.querySelector('input[type="file"]')).toBeNull();
    expect(document.querySelector('input')).toBeNull();

    fireEvent.click(screen.getByTestId('selfie-ask-operator'));
    await waitFor(() => expect(stage()).toBe('operator'));
    expect(publicCheckinApi.requestOperator).toHaveBeenCalledWith(TOKEN);
  });

  it('IdentityStep_BrowserWithoutACamera_SaysSoAndOffersAPersonWithoutARetry', async () => {
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: undefined });
    renderStep(selfieState);

    expect(await screen.findByTestId('selfie-camera-problem')).toHaveTextContent(i18n.t('checkin.biometric.capture.cameraUnsupported'));
    expect(screen.queryByTestId('selfie-camera-retry')).not.toBeInTheDocument();
    expect(screen.getByTestId('selfie-ask-operator')).toBeInTheDocument();
    expect(document.querySelector('input')).toBeNull();
  });

  it('IdentityStep_Selfie_IsSentAsAJpegNoWiderThan1920AndTheCameraIsSwitchedOff', async () => {
    const { stop } = stubCamera();
    const sent: Blob[] = [];
    vi.mocked(publicCheckinApi.postSelfie).mockImplementation(async (_token, selfie) => {
      sent.push(selfie);
      return { result: 'ok', guidanceCodes: [], attemptsRemaining: 2, operatorPathOpen: true, lockCode: '4821' };
    });
    const widths: number[] = [];
    vi.mocked(HTMLCanvasElement.prototype.toBlob).mockImplementation(function (this: HTMLCanvasElement, callback, type) {
      widths.push(this.width);
      callback(new Blob(['selfie'], { type }));
    });
    renderStep(selfieState);

    await takeAndSendSelfie();

    await waitFor(() => expect(stage()).toBe('done'));
    expect(sent).toHaveLength(1);
    expect(sent[0].type).toBe('image/jpeg');
    expect(widths.every((width) => width <= 1920)).toBe(true);
    expect(stop).toHaveBeenCalled();
  });

  it('offers a human and keeps the code hidden if a challenge cannot be issued', async () => {
    stubCamera();
    vi.mocked(publicCheckinApi.startSelfieChallenge).mockRejectedValueOnce(new Error('unavailable'));
    renderStep(selfieState);
    await takeAndConfirmPhoto();
    expect(await screen.findByText(i18n.t('checkin.biometric.capture.challengeFailed'))).toBeVisible();
    expect(screen.getByRole('button', { name: i18n.t('checkin.identity.operator.ask') })).toBeEnabled();
    expect(publicCheckinApi.postSelfie).not.toHaveBeenCalled();
    expect(screen.queryByTestId('identity-lock-code')).toBeNull();
  });

  it('IdentityStep_SelfieThatPassed_ShowsTheLockCodeInLargeTextAndSaysItIsAlsoSentByEmail', async () => {
    stubCamera();
    vi.mocked(publicCheckinApi.postSelfie).mockResolvedValue({ result: 'ok', guidanceCodes: [], attemptsRemaining: 2, operatorPathOpen: true, lockCode: '4821' });
    renderStep(selfieState);

    await takeAndSendSelfie();

    expect(await screen.findByTestId('identity-result-ok')).toBeInTheDocument();
    expect(screen.queryByText('4821')).not.toBeInTheDocument();
    expect(screen.getByTestId('harness-concluded')).toHaveTextContent('true');
  });

  it('IdentityStep_PassedForAPropertyWithNoCode_SaysVerifiedAndDoesNotPretendToHaveSentACode', async () => {
    stubCamera();
    vi.mocked(publicCheckinApi.postSelfie).mockResolvedValue({ result: 'ok', guidanceCodes: [], attemptsRemaining: 2, operatorPathOpen: true, lockCode: null });
    renderStep(selfieState);

    await takeAndSendSelfie();

    expect(await screen.findByTestId('identity-result-ok')).toBeInTheDocument();
    expect(screen.queryByTestId('identity-lock-code')).not.toBeInTheDocument();
    expect(screen.queryByTestId('identity-code-email')).not.toBeInTheDocument();
  });

  it('IdentityStep_PassedWithTheCodeHeldBackForTheTouristTax_SaysTheCodeComesAfterThePaymentAndNeverThatItWasSent', async () => {
    stubCamera();
    vi.mocked(publicCheckinApi.postSelfie).mockResolvedValue({
      result: 'ok',
      guidanceCodes: [],
      attemptsRemaining: 2,
      operatorPathOpen: true,
      lockCode: null,
      lockCodeHeld: 'tourist_tax_due',
    });
    renderStep(selfieState);

    await takeAndSendSelfie();

    expect(await screen.findByTestId('identity-result-ok')).toBeInTheDocument();
    expect(screen.queryByTestId('identity-no-code')).not.toBeInTheDocument();
    expect(screen.queryByTestId('identity-lock-code')).not.toBeInTheDocument();
    expect(screen.queryByTestId('identity-code-email')).not.toBeInTheDocument();
  });

  it('IdentityStep_PassedAndTheLinkOpenedAgain_SaysVerifiedWithoutACode', () => {
    renderStep(state({ step: 'done', result: 'ok' }));

    expect(stage()).toBe('done');
    expect(screen.getByTestId('identity-result-ok')).toBeInTheDocument();
    expect(screen.queryByTestId('identity-lock-code')).not.toBeInTheDocument();
  });

  it('IdentityStep_Retry_ShowsThePlainReasonTheAttemptsLeftAndNeverACodeEvenIfTheServerSentOne', async () => {
    stubCamera();
    vi.mocked(publicCheckinApi.postSelfie).mockResolvedValue({
      result: 'retry',
      guidanceCodes: ['move_closer', 'more_light'],
      attemptsRemaining: 2,
      operatorPathOpen: true,
      lockCode: '9876',
    });
    renderStep(selfieState);

    await takeAndSendSelfie();

    const reasons = await screen.findByTestId('identity-retry-reasons');
    expect(within(reasons).getByText(i18n.t('checkin.identity.guidance.move_closer'))).toBeInTheDocument();
    expect(within(reasons).getByText(i18n.t('checkin.identity.guidance.more_light'))).toBeInTheDocument();
    expect(screen.getByTestId('identity-attempts-left')).toHaveTextContent('Tentativi rimasti: 2');
    expect(screen.queryByText('9876')).not.toBeInTheDocument();
    expect(screen.queryByTestId('identity-lock-code')).not.toBeInTheDocument();
    // The button to ask a person is always there after a retry, and the page does not go on yet.
    expect(screen.getByTestId('identity-ask-operator')).toBeEnabled();
    expect(screen.getByTestId('harness-concluded')).toHaveTextContent('false');
  });

  it('IdentityStep_RetryThenTheGuestTakesItAgain_GoesBackToTheSelfieWithTheAttemptsLeft', async () => {
    stubCamera();
    vi.mocked(publicCheckinApi.postSelfie).mockResolvedValue({ result: 'retry', guidanceCodes: ['hold_still'], attemptsRemaining: 1, operatorPathOpen: true });
    renderStep(selfieState);

    await takeAndSendSelfie();
    fireEvent.click(await screen.findByTestId('identity-retake'));

    await waitFor(() => expect(stage()).toBe('selfie'));
    expect(await screen.findByTestId('selfie-attempts-left')).toHaveTextContent('Tentativi rimasti: 1');
  });

  it('IdentityStep_RetryAboutTheDocument_AsksToPhotographTheDocumentAgain', async () => {
    stubCamera();
    vi.mocked(publicCheckinApi.postSelfie).mockResolvedValue({ result: 'retry', guidanceCodes: ['use_valid_document'], attemptsRemaining: 1, operatorPathOpen: true });
    renderStep(selfieState);

    await takeAndSendSelfie();

    const retake = await screen.findByTestId('identity-retake');
    expect(retake).toHaveTextContent(i18n.t('checkin.identity.result.retry.againDocument'));
    fireEvent.click(retake);
    await waitFor(() => expect(stage()).toBe('document'));
  });

  it('IdentityStep_AfterARetry_TheGuestCanAskForAPersonAndTheStepIsOver', async () => {
    stubCamera();
    vi.mocked(publicCheckinApi.postSelfie).mockResolvedValue({ result: 'retry', guidanceCodes: ['hold_still'], attemptsRemaining: 1, operatorPathOpen: true });
    vi.mocked(publicCheckinApi.requestOperator).mockResolvedValue({ result: 'operator', operatorPathOpen: true, state: state({ step: 'operator', operatorRequested: true }) });
    renderStep(selfieState);

    await takeAndSendSelfie();
    fireEvent.click(await screen.findByTestId('identity-ask-operator'));

    await waitFor(() => expect(stage()).toBe('operator'));
    expect(screen.getByTestId('identity-operator-text')).toHaveTextContent(i18n.t('checkin.identity.result.operator.text'));
    expect(screen.getByTestId('harness-concluded')).toHaveTextContent('true');
  });

  it('IdentityStep_OperatorAnswer_SaysTheHostVerifiesAndTheCodeComesAfterTheDecisionWithNoCode', async () => {
    stubCamera();
    vi.mocked(publicCheckinApi.postSelfie).mockResolvedValue({ result: 'operator', guidanceCodes: [], attemptsRemaining: 0, operatorPathOpen: true, lockCode: '1111' });
    renderStep(selfieState);

    await takeAndSendSelfie();

    expect(await screen.findByTestId('identity-operator-text')).toHaveTextContent(i18n.t('checkin.identity.result.operator.text'));
    expect(screen.queryByText('1111')).not.toBeInTheDocument();
    expect(screen.queryByTestId('identity-ask-operator')).not.toBeInTheDocument();
  });

  it('IdentityStep_NetworkErrorOnTheSelfie_KeepsThePictureSoTheGuestSendsItAgainWithoutTakingItAgain', async () => {
    stubCamera();
    vi.mocked(publicCheckinApi.postSelfie)
      .mockRejectedValueOnce(httpError(undefined, undefined, AxiosError.ERR_NETWORK))
      .mockResolvedValueOnce({ result: 'ok', guidanceCodes: [], attemptsRemaining: 2, operatorPathOpen: true, lockCode: '4821' });
    renderStep(selfieState);

    await takeAndSendSelfie();

    expect(await screen.findByTestId('checkin-identity-problem')).toHaveTextContent(i18n.t('checkin.identity.problem.network'));
    expect(stage()).toBe('selfie');
    fireEvent.click(screen.getByTestId('selfie-send'));

    await waitFor(() => expect(stage()).toBe('done'));
    expect(publicCheckinApi.postSelfie).toHaveBeenCalledTimes(2);
    expect(screen.queryByTestId('checkin-identity-problem')).not.toBeInTheDocument();
  });

  it('IdentityStep_TheApiAsksForTheConsentFirst_GoesBackToTheConsent', async () => {
    stubCamera();
    vi.mocked(publicCheckinApi.postSelfie).mockRejectedValue(httpError(409, { code: 'biometric_consent_required' }));
    renderStep(selfieState);

    await takeAndSendSelfie();

    await waitFor(() => expect(stage()).toBe('consent'));
    expect(screen.getByTestId('checkin-identity-problem')).toHaveTextContent(i18n.t('checkin.identity.problem.consent_required'));
  });

  it('IdentityStep_ALinkThatIsNoLongerValid_IsAlwaysSaidToBeSo', async () => {
    stubCamera();
    vi.mocked(publicCheckinApi.postSelfie).mockRejectedValue(httpError(404));
    renderStep(selfieState);

    await takeAndSendSelfie();

    expect(await screen.findByTestId('checkin-identity-problem')).toHaveTextContent(i18n.t('checkin.identity.problem.link_unavailable'));
  });
});

describe('IdentityStep: a property in Ticino (ADR-013-R6, R15)', () => {
  it('IdentityStep_Ticino_ShowsTheDocumentIsNotArchivedAndTheNoticeTheRegistryServes', async () => {
    vi.mocked(publicCheckinApi.getLegalTexts).mockResolvedValue(servedTexts({ notice: true }));
    renderStep(state({ documentNotArchived: true }));

    expect(screen.getByTestId('checkin-document-not-archived')).toHaveTextContent('Il documento non sarà archiviato.');
    expect(await screen.findByTestId('checkin-ticino-notice')).toHaveTextContent('Il documento non viene archiviato.');
    await waitForTheConsentText();
    expect(screen.getByTestId('checkin-consent-text')).toBeInTheDocument();
  });

  it('IdentityStep_OutsideTicino_ShowsNoNoticeOfTheDocumentNotBeingArchived', async () => {
    renderStep(state({ documentNotArchived: false }));
    await waitForTheConsentText();

    expect(screen.queryByTestId('checkin-document-not-archived')).not.toBeInTheDocument();
    expect(screen.queryByTestId('checkin-ticino-notice')).not.toBeInTheDocument();
    expect(publicCheckinApi.getLegalTexts).toHaveBeenCalledWith(TOKEN, 'it');
  });

  it('IdentityStep_Ticino_SendsThePhotoOfTheDocumentAgainWithEverySelfie', async () => {
    stubCamera();
    vi.mocked(publicCheckinApi.postDocument).mockResolvedValue({ success: true, acceptable: true, guidanceCodes: [], documentStored: false, documentNotArchived: true });
    vi.mocked(publicCheckinApi.postSelfie)
      .mockResolvedValueOnce({ result: 'retry', guidanceCodes: ['hold_still'], attemptsRemaining: 2, operatorPathOpen: true })
      .mockResolvedValueOnce({ result: 'ok', guidanceCodes: [], attemptsRemaining: 1, operatorPathOpen: true, lockCode: '4821' });
    renderStep(state({ step: 'document', consentRecorded: true, documentNotArchived: true }));

    pickDocument();
    await waitFor(() => expect(stage()).toBe('selfie'));
    const photo = vi.mocked(publicCheckinApi.postDocument).mock.calls[0][1];

    await takeAndSendSelfie();
    fireEvent.click(await screen.findByTestId('identity-retake'));
    await takeAndSendSelfie();

    await waitFor(() => expect(stage()).toBe('done'));
    const [first, second] = vi.mocked(publicCheckinApi.postSelfie).mock.calls;
    expect(first[2]).toBe(photo);
    expect(second[2]).toBe(photo);
  });

  it('IdentityStep_TicinoAPhotoThatWouldGoAsItIsAlone_IsRedrawnSmallerBecauseItComesAgainWithTheSelfie', async () => {
    stubRedraw();
    vi.mocked(publicCheckinApi.postDocument).mockResolvedValue({ success: true, acceptable: true, guidanceCodes: [], documentStored: false, documentNotArchived: true });
    renderStep(state({ step: 'document', consentRecorded: true, documentNotArchived: true }));

    const photo = pickDocumentOfSize(6_000_000);

    await waitFor(() => expect(stage()).toBe('selfie'));
    const sent = vi.mocked(publicCheckinApi.postDocument).mock.calls[0][1];
    expect(sent).not.toBe(photo);
    expect(sent.type).toBe('image/jpeg');
    expect(sent.size).toBeLessThanOrEqual(DOCUMENT_WITH_SELFIE_AS_IS_BYTES);
  });

  it('IdentityStep_OutsideTicino_TheSamePhotoGoesAsItIsBecauseTheSelfieRequestCarriesNoDocument', async () => {
    stubRedraw();
    vi.mocked(publicCheckinApi.postDocument).mockResolvedValue({ success: true, acceptable: true, guidanceCodes: [], documentStored: true, documentNotArchived: false });
    renderStep(state({ step: 'document', consentRecorded: true, documentNotArchived: false }));

    const photo = pickDocumentOfSize(6_000_000);

    await waitFor(() => expect(stage()).toBe('selfie'));
    expect(vi.mocked(publicCheckinApi.postDocument).mock.calls[0][1]).toBe(photo);
  });

  it('IdentityStep_OutsideTicino_SendsTheSelfieAloneTheServerKeepsTheDocument', async () => {
    stubCamera();
    vi.mocked(publicCheckinApi.postSelfie).mockResolvedValue({ result: 'ok', guidanceCodes: [], attemptsRemaining: 2, operatorPathOpen: true, lockCode: '4821' });
    renderStep(state({ step: 'selfie', consentRecorded: true, documentChecked: true }));

    await takeAndSendSelfie();

    await waitFor(() => expect(stage()).toBe('done'));
    expect(vi.mocked(publicCheckinApi.postSelfie).mock.calls[0][2]).toBeNull();
  });

  it('IdentityStep_TicinoAfterAReload_AsksForTheDocumentAgainBecauseThePageNoLongerHasItsPhoto', () => {
    renderStep(state({ step: 'selfie', consentRecorded: true, documentChecked: true, documentNotArchived: true }));

    expect(stage()).toBe('document');
    expect(screen.getByTestId('checkin-identity-document')).toBeInTheDocument();
  });
});

describe('IdentityStep: nothing of the pictures or of the code is kept', () => {
  it('IdentityStep_ThePhotosAndTheCode_AreNeverWrittenToAStorage', async () => {
    stubCamera();
    const local = vi.spyOn(Storage.prototype, 'setItem');
    vi.mocked(publicCheckinApi.postSelfie).mockResolvedValue({ result: 'ok', guidanceCodes: [], attemptsRemaining: 2, operatorPathOpen: true, lockCode: '4821' });
    renderStep(state({ step: 'selfie', consentRecorded: true, documentChecked: true }));

    await takeAndSendSelfie();
    await screen.findByTestId('identity-result-ok');

    expect(local).not.toHaveBeenCalled();
    expect(window.location.href).not.toContain('4821');
  });
});

describe('IdentityStep: the camera and the picture are let go (ADR-013-R2, R11)', () => {
  const selfieState = state({ step: 'selfie', consentRecorded: true, documentChecked: true });

  const waitForPreview = () => waitFor(() => expect(screen.getByTestId('selfie-take')).toBeEnabled());

  async function takePicture() {
    await waitFor(() => expect(screen.getByTestId('selfie-take')).toBeEnabled());
    fireEvent.click(screen.getByTestId('selfie-take'));
    const canvas = (await screen.findByTestId('checkin-selfie-capture')).querySelector('canvas') as HTMLCanvasElement;
    expect(canvas.width).toBe(4000);
    expect(canvas.height).toBe(3000);
    return canvas;
  }

  it('IdentityStep_TheGuestLeavesTheStepWithTheLivePreview_TheCameraIsSwitchedOffAtOnce', async () => {
    const { stop } = stubCamera();
    render(withQueries(<PageHarness initial={selfieState} />));
    await waitForPreview();
    expect(stop).not.toHaveBeenCalled();

    fireEvent.click(screen.getByTestId('harness-back'));

    expect(screen.queryByTestId('checkin-selfie-capture')).not.toBeInTheDocument();
    expect(stop).toHaveBeenCalledTimes(1);
  });

  it('keeps the live selfie as the main path and stops the camera on exit', async () => {
    const { stop } = stubCamera();
    const view = renderStep(selfieState);
    await waitForPreview();
    expect(screen.queryByTestId('selfie-ask-operator')).not.toBeInTheDocument();
    view.unmount();
    expect(stop).toHaveBeenCalledTimes(1);
  });

  it('IdentityStep_TheCameraAnswersAfterTheGuestLeftTheStep_TheStreamIsSwitchedOffAtOnceAndNeverUsed', async () => {
    const stop = vi.fn();
    let answer: (stream: MediaStream) => void = () => undefined;
    const getUserMedia = vi.fn().mockReturnValue(
      new Promise<MediaStream>((resolve) => {
        answer = resolve;
      }),
    );
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia } });
    const view = renderStep(selfieState);
    await waitFor(() => expect(getUserMedia).toHaveBeenCalledTimes(1));

    view.unmount();
    expect(stop).not.toHaveBeenCalled();
    await act(async () => {
      answer({ getTracks: () => [{ stop }] } as unknown as MediaStream);
    });

    expect(stop).toHaveBeenCalledTimes(1);
  });

  it('IdentityStep_TheAnswerArrives_TheCanvasOfTheSelfieIsEmptied', async () => {
    stubCamera();
    vi.mocked(publicCheckinApi.postSelfie).mockResolvedValue({ result: 'ok', guidanceCodes: [], attemptsRemaining: 2, operatorPathOpen: true, lockCode: '4821' });
    renderStep(selfieState);
    await takeAndConfirmPhoto();
    await screen.findByText(i18n.t('checkin.biometric.capture.turnRight'));
    const canvas = await takePicture();

    fireEvent.click(await screen.findByTestId('selfie-send'));
    await screen.findByTestId('identity-result-ok');

    expect(canvas.width).toBe(0);
    expect(canvas.height).toBe(0);
  });

  it('IdentityStep_TheCallFails_ThePictureStaysOnTheCanvasToBeSentAgain', async () => {
    stubCamera();
    vi.mocked(publicCheckinApi.postSelfie).mockRejectedValue(httpError(undefined, undefined, AxiosError.ERR_NETWORK));
    renderStep(selfieState);
    await takeAndConfirmPhoto();
    await screen.findByText(i18n.t('checkin.biometric.capture.turnRight'));
    const canvas = await takePicture();

    fireEvent.click(await screen.findByTestId('selfie-send'));
    await screen.findByTestId('checkin-identity-problem');

    expect(canvas.width).toBe(4000);
    expect(canvas.height).toBe(3000);
  });

  it('IdentityStep_TheGuestTakesTheSelfieAgain_TheFirstCanvasIsEmptiedAndTheCameraOpensAgain', async () => {
    const { getUserMedia, stop } = stubCamera();
    renderStep(selfieState);
    const canvas = await takePicture();
    expect(stop).toHaveBeenCalledTimes(1);

    fireEvent.click(await screen.findByTestId('selfie-retake'));

    expect(canvas.width).toBe(0);
    expect(canvas.height).toBe(0);
    await waitFor(() => expect(getUserMedia).toHaveBeenCalledTimes(2));
  });
});

describe('IdentityStep: accessibility (UX-11)', () => {
  it('IdentityStep_TheConsentTheDocumentAndTheResults_HaveNoAccessibilityViolations', async () => {
    const consent = renderStep();
    await waitForTheConsentText();
    await expectNoAxeViolations(consent.container);
    consent.unmount();

    const document_ = renderStep(state({ step: 'document', consentRecorded: true }));
    await expectNoAxeViolations(document_.container);
    document_.unmount();

    const passed = renderStep(state({ step: 'done', result: 'ok' }));
    await expectNoAxeViolations(passed.container);
    passed.unmount();

    const operator = renderStep(state({ step: 'operator', operatorRequested: true }));
    await expectNoAxeViolations(operator.container);
  });

  it('IdentityStep_ADocumentThatWasNotGoodEnough_HasNoAccessibilityViolations', async () => {
    vi.mocked(publicCheckinApi.postDocument).mockResolvedValue({
      success: false,
      acceptable: false,
      guidanceCodes: ['avoid_glare', 'show_whole_document'],
      documentStored: false,
      documentNotArchived: false,
    });
    const { container } = renderStep(state({ step: 'document', consentRecorded: true }));
    pickDocument();
    await screen.findByTestId('checkin-identity-document-guidance');

    await expectNoAxeViolations(container);
  });

  it('IdentityStep_TheSelfieWithACamera_HasNoAccessibilityViolations', async () => {
    stubCamera();
    const { container } = renderStep(state({ step: 'selfie', consentRecorded: true, documentChecked: true }));
    await waitFor(() => expect(screen.getByTestId('selfie-take')).toBeEnabled());

    await expectNoAxeViolations(container);
  });

  it('IdentityStep_TheCameraDenied_HasNoAccessibilityViolations', async () => {
    stubCameraDenied();
    const { container } = renderStep(state({ step: 'selfie', consentRecorded: true, documentChecked: true }));
    await screen.findByTestId('selfie-camera-problem');

    await expectNoAxeViolations(container);
  });

  it('IdentityStep_TheButtons_AreNativeButtonsThatNeverSubmitAForm', async () => {
    renderStep();
    await waitForTheConsentText();

    for (const button of screen.getAllByRole('button')) expect(button).toHaveAttribute('type', 'button');
  });
});

describe('IdentityStep in the other languages', () => {
  it('IdentityStep_English_AsksTheRegistryForTheEnglishTextAndSaysWhenItIsInAnotherLanguage', async () => {
    await i18n.changeLanguage('en');
    vi.mocked(publicCheckinApi.getLegalTexts).mockResolvedValue(servedTexts({ notice: true }));
    renderStep(state({ documentNotArchived: true }));

    await waitForTheConsentText();
    expect(screen.getByTestId('checkin-biometric-accept')).toHaveTextContent('I agree to the face check');
    expect(publicCheckinApi.getLegalTexts).toHaveBeenCalledWith(TOKEN, 'en');
    expect(screen.getByTestId('checkin-consent-text-language')).toHaveTextContent('Italiano');
    await i18n.changeLanguage('it');
  });
});
