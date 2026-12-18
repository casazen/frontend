import axios from '@/lib/axios';
import { ApiClient } from './client';
import type {
  AccessCodeDelivery,
  AccessCodeReveal,
  GuestMessageSent,
  IdentityEvidenceItem,
  IdentityEvidenceUploadKind,
  IdentityRegisterFilter,
  IdentityRegisterPage,
  NewPhotoRequested,
  VerificationCase,
  WhatsAppEvidenceCandidate,
  WorkbenchDecision,
  WorkbenchDecisionRequest,
  PendingVerification,
  VerificationDecisionRequest,
  VerificationMetrics,
  VerificationMetricsPeriod,
  VerificationRejectionRequest,
  VideoCallProposed,
  VideoCallRequest,
} from '@/types/verification.types';

export const verificationApi = {
  getPending: () =>
    ApiClient.get<PendingVerification[]>('/verification/pending'),

  getMetrics: (period?: VerificationMetricsPeriod) =>
    ApiClient.get<VerificationMetrics>('/verification/metrics', period),

  requestNewPhoto: (bookingId: string) =>
    ApiClient.post<NewPhotoRequested | undefined>(`/verification/${bookingId}/request-photo`),

  proposeVideoCall: (bookingId: string, request: VideoCallRequest) =>
    ApiClient.post<VideoCallProposed>(`/verification/${bookingId}/video-call`, request),

  recordVerification: (bookingId: string, data: VerificationDecisionRequest) =>
    ApiClient.post<void>(`/verification/${bookingId}/verify`, data),

  rejectVerification: (bookingId: string, data: VerificationRejectionRequest) =>
    ApiClient.post<void>(`/verification/${bookingId}/reject`, data),

  getEvidence: (bookingId: string) =>
    ApiClient.get<IdentityEvidenceItem[]>(`/verification/${encodeURIComponent(bookingId)}/evidence`),

  getEvidencePicture: async (bookingId: string, evidenceId: string, signal?: AbortSignal) =>
    (
      await axios.get<Blob>(`/verification/${encodeURIComponent(bookingId)}/evidence/${encodeURIComponent(evidenceId)}`, {
        responseType: 'blob',
        signal,
      })
    ).data,

  getCase: (bookingId: string) =>
    ApiClient.get<VerificationCase>(`/verification/${encodeURIComponent(bookingId)}/case`),

  decide: (bookingId: string, data: WorkbenchDecisionRequest) =>
    ApiClient.post<WorkbenchDecision>(`/verification/${encodeURIComponent(bookingId)}/decision`, data),

  addEvidence: (bookingId: string, file: File, kind: IdentityEvidenceUploadKind) => {
    const form = new FormData();
    form.append('file', file);
    form.append('kind', kind);
    form.append('source', 'operator');
    return ApiClient.post<IdentityEvidenceItem>(`/verification/${encodeURIComponent(bookingId)}/evidence`, form);
  },

  getWhatsAppCandidates: (bookingId: string) =>
    ApiClient.get<WhatsAppEvidenceCandidate[]>(`/verification/${encodeURIComponent(bookingId)}/evidence/whatsapp`),

  addWhatsAppEvidence: (bookingId: string, threadId: string, messageId: string, kind: IdentityEvidenceUploadKind) =>
    ApiClient.post<IdentityEvidenceItem>(`/verification/${encodeURIComponent(bookingId)}/evidence/whatsapp`, { threadId, messageId, kind }),

  reopen: (bookingId: string, note: string) =>
    ApiClient.post<void>(`/verification/${encodeURIComponent(bookingId)}/reopen`, { note }),

  messageGuest: (bookingId: string, text: string) =>
    ApiClient.post<GuestMessageSent>(`/verification/${encodeURIComponent(bookingId)}/message`, { text }),

  sendAccessCode: (bookingId: string) =>
    ApiClient.post<AccessCodeDelivery>(`/verification/${encodeURIComponent(bookingId)}/access-code/send`),

  revealAccessCode: (bookingId: string) =>
    ApiClient.post<AccessCodeReveal>(`/verification/${encodeURIComponent(bookingId)}/access-code/reveal`),

  getRegister: (filter: IdentityRegisterFilter) =>
    ApiClient.get<IdentityRegisterPage>('/verification/register', registerParams(filter)),

  exportRegister: async (filter: IdentityRegisterFilter) =>
    (await axios.get<Blob>('/verification/register/export.csv', { params: registerParams(filter), responseType: 'blob' })).data,
};

function registerParams(filter: IdentityRegisterFilter): Record<string, string | number> {
  const params: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(filter)) {
    if (value !== undefined && value !== null && value !== '') params[key] = value as string | number;
  }
  return params;
}
