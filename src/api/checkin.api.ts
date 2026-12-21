import axios from '@/lib/axios';
import { readPublicTouristTax, readTouristTaxPaymentIntent } from '@/features/checkin/lib/tourist-tax-model';
import { UnexpectedApiResponseError } from '@/lib/api-errors';
import { ApiClient, type ApiRequestOptions } from './client';
import type {
  AlloggiatiCodeEntryDto,
  AlloggiatiCodeList,
  BiometricConsentRequest,
  BiometricConsentResponse,
  CheckInAccessCode,
  CheckInDocumentReadResult,
  CheckInLegalTextsResponse,
  DocumentSide,
  DoorCheckInRequest,
  DoorCheckInResponse,
  DoorQr,
  IdentityDocumentResponse,
  IdentityOpenRequest,
  IdentityOpenResponse,
  IdentityOperatorResponse,
  IdentityPresenceResponse,
  IdentitySelfieResponse,
  PresenceChallenge,
  PresencePose,
  PresenceSequence,
  PublicCheckInContextDto,
  PublicCheckInInvoiceRequest,
  PublicCheckInLanguageResponse,
  PublicCheckInSubmitRequest,
} from '@/types/public-checkin.types';

const PUBLIC_MULTIPART: ApiRequestOptions = { public: true, headers: { 'Content-Type': 'multipart/form-data' } };

// Allow for mobile upload followed by local OCR, zone extraction and optional AI review.
const DOCUMENT_READ_TIMEOUT_MS = 120_000;
const PRESENCE_UPLOAD_TIMEOUT_MS = 45_000;

export interface SelfiePose { turnedSelfie: Blob; challengeToken: string }

export const publicCheckinApi = {
  requestInvoice: async (token: string, request: PublicCheckInInvoiceRequest) => {
    await axios.post(`/public/checkin/${token}/invoice`, request, { public: true });
  },
  /**
   * The context of the link: what the form starts from. For the invoice step (FIS-01) it carries two flags, `invoiceRequested` and
   * `hasInvoiceData`, and never the invoice data itself: that is write-only from this page, because the link is anonymous.
   */
  getContext: (token: string) =>
    ApiClient.get<PublicCheckInContextDto>(`/public/checkin/${token}`, undefined, { public: true }),

  setLanguage: (token: string, language: string) =>
    ApiClient.put<PublicCheckInLanguageResponse>(`/public/checkin/${token}/language`, { language }, { public: true }),

  /**
   * Sends the check-in. The optional `invoice` block («Ti serve la fattura?», FIS-01) is there only for a yes; the server saves it with the check-in
   * or, when its data is not valid, answers 422 `invoice_data_*` with the `field` (and the list of `errors`) and saves nothing.
   */
  submit: (token: string, data: PublicCheckInSubmitRequest) =>
    ApiClient.post<{ sessionId: string; message: string; accessCode?: string | null }>(`/public/checkin/${token}`, data, { public: true }),

  revealAccessCode: (token: string) =>
    ApiClient.post<CheckInAccessCode>(`/public/checkin/${token}/access-code`, undefined, { public: true }),

  searchCodes: (token: string, list: AlloggiatiCodeList, q: string) =>
    ApiClient.get<AlloggiatiCodeEntryDto[]>(`/public/checkin/${token}/codes`, { list, q }, { public: true }),

  readDocument: async (token: string, file: File, options: { aiReviewConsent?: boolean; captureSide?: DocumentSide | 'single' } = {}) => {
    const body = new FormData();
    body.append('file', file);
    if (options.aiReviewConsent) body.append('aiReviewConsent', 'true');
    if (options.captureSide) body.append('captureSide', options.captureSide);
    const response = await axios.post<CheckInDocumentReadResult>(`/public/checkin/${token}/read-document`, body, {
      public: true,
      timeout: DOCUMENT_READ_TIMEOUT_MS,
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },

  postBiometricConsent: (token: string, request: BiometricConsentRequest) =>
    ApiClient.post<BiometricConsentResponse>(`/public/checkin/${token}/biometric-consent`, request, { public: true }),

  openIdentity: (token: string, noticeVersion: string) => {
    const request: IdentityOpenRequest = { noticeVersion };
    return ApiClient.post<IdentityOpenResponse>(`/public/checkin/${token}/identity/open`, request, { public: true });
  },

  getLegalTexts: (token: string, language: string) =>
    ApiClient.get<CheckInLegalTextsResponse>(`/public/checkin/${token}/legal-texts`, { lang: language }, { public: true }),

  openDoor: (doorToken: string, request: DoorCheckInRequest) =>
    ApiClient.post<DoorCheckInResponse>(`/public/checkin/door/${encodeURIComponent(doorToken)}`, request, { public: true }),

  /**
   * The photo of the identity document of the guest who verifies: the answer carries the capture guidance (`acceptable`, `guidanceCodes`). The photo is
   * read in memory by the API; outside Ticino it is kept encrypted until the verification is over, in Ticino nothing is kept.
   *
   * A document of two sides (the Italian electronic identity card has the face on the front and the lines of letters on the back, E22/F01/US01/T02) is sent one side at a time with `side`
   * (`front`, then `back` when the answer asks for it with `document_back_needed`); a passport sent as `front` is complete with that one picture. Without `side` the call is what it always was
   * (`single`: one picture with the face and the lines of letters).
   */
  postDocument: (token: string, photo: Blob | null, side?: DocumentSide) => {
    const body = new FormData();
    if (photo) {
      body.append('document', photo, 'document.jpg');
      body.append('saveTemporarily', 'true');
    } else {
      body.append('reuseScan', 'true');
    }
    if (side) body.append('side', side);
    return ApiClient.post<IdentityDocumentResponse>(`/public/checkin/${token}/document`, body, PUBLIC_MULTIPART);
  },

  /**
   * The selfie of the guest who verifies (ADR-013-R1: compared in the request, ADR-013-R2: nothing of it is kept). For a property in Ticino the photo
   * of the document comes again with it (`documentPhoto`, and `documentPhotoBack` for a document of two sides). The answer is `ok` (with the lock code), `retry` or `operator`.
   */
  startSelfieChallenge: (token: string) =>
    ApiClient.post<{ challengeToken: string; noseToRight: boolean; expiresAt: string }>(
      `/public/checkin/${token}/selfie-challenge`, undefined, { public: true }),

  postSelfie: (token: string, selfie: Blob, documentPhoto?: Blob | null, documentPhotoBack?: Blob | null, pose?: SelfiePose) => {
    const body = new FormData();
    body.append('selfie', selfie, 'selfie.jpg');
    if (pose) {
      body.append('turnedSelfie', pose.turnedSelfie, 'turned.jpg');
      body.append('challengeToken', pose.challengeToken);
    }
    if (documentPhoto) body.append('documentPhoto', documentPhoto, 'document.jpg');
    if (documentPhotoBack) body.append('documentPhotoBack', documentPhotoBack, 'document-back.jpg');
    return ApiClient.post<IdentitySelfieResponse>(`/public/checkin/${token}/selfie`, body, PUBLIC_MULTIPART);
  },

  probePresencePose: (token: string, challengeToken: string, frame: Blob, signal: AbortSignal) => {
    const body = new FormData();
    body.append('challengeToken', challengeToken);
    body.append('frame', frame, 'pose.jpg');
    return ApiClient.post<PresencePose | null>(`/public/checkin/${token}/presence-pose`, body, { ...PUBLIC_MULTIPART, signal, timeout: 5000 });
  },

  /**
   * The challenge of the presence of a self-hosted verification (E72/F02/US01/T01, NF-192), which takes the place of `startSelfieChallenge`: the moves to follow and for how long, when it expires and how the frames
   * are to be taken. A challenge is consumed only by the server, when it closes the verification, so asking for another one is always fine. 409 `presence_challenge_unavailable` (the automatic check cannot be done
   * for this session: a person verifies, and the state in the body says why) and 409 `identity_already_closed` (the verification is over; unlike the one of the other steps this 409 carries NO state in the body, so the
   * caller reads the state of the link, `getContext`, to know how it ended). Never cached: it is private to the attempt.
   */
  startPresenceChallenge: (token: string) =>
    ApiClient.post<PresenceChallenge>(`/public/checkin/${token}/presence-challenge?guided=true`, undefined, { public: true }),

  /**
   * The sequence of frames of the presence (E72/F02/US01/T01, NF-192, ADR-013-R11): the JPEG frames as `frames` parts in order, `timestamps` (a JSON array of whole numbers of milliseconds, the first 0) and the `challengeToken`
   * they answer; for a property that keeps no document (Ticino) the picture(s) of the document come again as `documentPhoto` and `documentPhotoBack`, as with the legacy selfie. `idempotencyKey` (8-64 of letters, digits and
   * hyphens) is made once for each recording and goes in the `Idempotency-Key` header: a request that reached the server and is sent again with the same key gets the stored answer, so a repeat never decides twice.
   * 400 `idempotency_key_required`; 409 `presence_challenge_required`, `presence_challenge_expired`, `identity_already_closed` (with the state); 413 `presence_sequence_too_large`; 422 `presence_sequence_invalid`.
   * The sequence of a phone on a slow network is a few megabytes, so the call waits longer than the default. `signal` is the guest stopping the upload (E72/F02/US01/T02): the request that is on its way is cancelled with it.
   */
  postPresence: (token: string, sequence: PresenceSequence, idempotencyKey: string, signal?: AbortSignal) => {
    const body = new FormData();
    sequence.frames.forEach((frame, index) => body.append('frames', frame, `frame-${index}.jpg`));
    body.append('timestamps', JSON.stringify(sequence.timestamps));
    body.append('challengeToken', sequence.challengeToken);
    if (sequence.documentPhoto) body.append('documentPhoto', sequence.documentPhoto, 'document.jpg');
    if (sequence.documentPhotoBack) body.append('documentPhotoBack', sequence.documentPhotoBack, 'document-back.jpg');
    return ApiClient.post<IdentityPresenceResponse>(`/public/checkin/${token}/presence`, body, {
      public: true,
      timeout: PRESENCE_UPLOAD_TIMEOUT_MS,
      headers: { 'Content-Type': 'multipart/form-data', 'Idempotency-Key': idempotencyKey },
      ...(signal ? { signal } : {}),
    });
  },

  /** The guest asks for a person, at any step, also after a retry or a failed attempt (GDPR art. 22, AC-NF51-11): the operators are told at once. */
  requestOperator: (token: string) =>
    ApiClient.post<IdentityOperatorResponse>(`/public/checkin/${token}/request-operator`, undefined, { public: true }),

  /**
   * The tourist tax of the stay of the link (E25/F01/US02/T01, NF-119): what the guest can pay online now, in the currency of the API, the tax guest by guest by position (no name,
   * never the reason of an exemption) and where the collection stands. Behind the flag `touristTaxOnlinePayment`: 404 while it is off or for a link that reaches no stay, 409
   * `tourist_tax_payment_not_available` while the organization does not offer the payment or its account does not take payments. An answer that is not the tax is an error, never a
   * tax of 0.
   */
  getTouristTax: async (token: string) => {
    const view = readPublicTouristTax(await ApiClient.get<unknown>(`/public/checkin/${token}/tourist-tax`, undefined, { public: true }));
    if (!view) throw new UnexpectedApiResponseError('/public/checkin/{token}/tourist-tax');
    return view;
  },

  /**
   * The PaymentIntent of what the guest can pay online now, on the organization's connected account (one per stay and amount: asking again for the same amount gives the same one):
   * the client secret, the platform's publishable key and the account the Payment Element is opened with, and the amount and the currency that will be charged. The payment is
   * recorded by the server from what the payment provider says, never by this call. 409 `tourist_tax_nothing_to_pay`, `tourist_tax_payment_in_progress` or
   * `tourist_tax_payment_not_available`.
   */
  createTouristTaxPaymentIntent: async (token: string) => {
    const intent = readTouristTaxPaymentIntent(
      await ApiClient.post<unknown>(`/public/checkin/${token}/tourist-tax/payment-intent`, undefined, { public: true }),
    );
    if (!intent) throw new UnexpectedApiResponseError('/public/checkin/{token}/tourist-tax/payment-intent');
    return intent;
  },
};

/**
 * The QR code of the door of a property, for the host (E22/F01/US02/T01): it leads the guest who arrives to `/checkin/porta/{doorToken}`. The token is made the first time it is asked and
 * is replaced by `rotate` («Rigenera»), after which the printed code stops working at once. `property.write` is needed (403 otherwise; 404 `property_not_found` for another org's property).
 * Behind the flag `checkInIdentityVerification` (404 while it is off). The answers hold the door token: private, never cached.
 *
 * The read keeps a 403 on its page (`localAuthRecovery`): the page tells that the permission is missing, as it does for the people the permission of the context already leaves out, instead of
 * the app opening «no access» for a read of a property the person may see but not write (a collaborator «Solo alcuni» without it).
 */
export const propertyDoorQrApi = {
  get: (propertyId: string) => ApiClient.get<DoorQr>(`/properties/${encodeURIComponent(propertyId)}/door-qr`, undefined, { localAuthRecovery: true }),

  rotate: (propertyId: string) => ApiClient.post<DoorQr>(`/properties/${encodeURIComponent(propertyId)}/door-qr/rotate`),
};
