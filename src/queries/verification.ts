import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { verificationApi } from '@/api/verification.api';
import type {
  IdentityEvidenceUploadKind,
  IdentityRegisterFilter,
  VerificationDecisionRequest,
  WorkbenchDecisionRequest,
  VerificationMetricsPeriod,
  VerificationRejectionRequest,
} from '@/types/verification.types';
import { toast } from 'sonner';
import i18n from '@/i18n/config';
import { getProblemMessage } from '@/lib/api-errors';
import { COMPLIANCE_KEY } from '@/features/compliance/use-compliance';
import { withoutRequest } from '@/features/marketplace/activation/use-sequential-run';
import { classifyVideoCallError, videoCallProblemKey } from '@/features/verification/lib/video-call-model';
import { retryTransientErrors } from '@/lib/query-client';
import { CHECKIN_SESSION_KEY } from '@/queries/use-checkin';

export const VERIFICATION_KEY = 'verification';

export function usePendingVerifications(enabled = true, badge = false) {
  return useQuery({
    enabled,
    queryKey: [VERIFICATION_KEY, 'pending'],
    queryFn: () => verificationApi.getPending(),
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: badge ? false : 'always',
    retryOnMount: !badge,
    retry: retryTransientErrors(1),
  });
}

// The pictures are a guest's face and document: kept in the cache only while a screen shows them, and read again each time.
export function useIdentityEvidence(bookingId: string, enabled: boolean) {
  return useQuery({
    queryKey: [VERIFICATION_KEY, 'evidence', bookingId],
    queryFn: () => verificationApi.getEvidence(bookingId),
    enabled: enabled && !!bookingId,
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
}

export function useIdentityEvidencePicture(bookingId: string, evidenceId: string) {
  return useQuery({
    queryKey: [VERIFICATION_KEY, 'evidence', bookingId, evidenceId],
    queryFn: ({ signal }) => verificationApi.getEvidencePicture(bookingId, evidenceId, signal),
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
  });
}

export function useVerificationMetrics(period?: VerificationMetricsPeriod) {
  return useQuery({
    queryKey: [VERIFICATION_KEY, 'metrics', period?.from ?? null, period?.to ?? null],
    queryFn: () => verificationApi.getMetrics(period),
    staleTime: 0,
    refetchOnMount: 'always',
    retry: retryTransientErrors(1),
  });
}

const isEvidencePicture = (key: readonly unknown[]) => key[1] === 'evidence' && key.length === 4;

function useRefreshAfterDecision() {
  const queryClient = useQueryClient();
  return () => {
    // A decision deletes the pictures: reading one again would only fetch a 404.
    void queryClient.invalidateQueries({ queryKey: [VERIFICATION_KEY], predicate: ({ queryKey }) => !isEvidencePicture(queryKey) });
    void queryClient.invalidateQueries({ queryKey: [COMPLIANCE_KEY] });
    void queryClient.invalidateQueries({ queryKey: [CHECKIN_SESSION_KEY] });
  };
}

const DECISION_MUTATION_OPTIONS = { gcTime: 0 } as const;

export function useRequestNewPhoto() {
  const refresh = useRefreshAfterDecision();

  return useMutation({
    ...DECISION_MUTATION_OPTIONS,
    mutationKey: [VERIFICATION_KEY, 'request-photo'],
    mutationFn: async (bookingId: string) => {
      try {
        return await verificationApi.requestNewPhoto(bookingId);
      } catch (error) {
        throw withoutRequest(error);
      }
    },
    onSuccess: () => {
      toast.success(i18n.t('verification.action.photoRequested'));
    },
    onError: (error) => {
      toast.error(getProblemMessage(error, i18n.t) ?? i18n.t('verification.action.photoRequestFailed'));
    },
    onSettled: refresh,
  });
}

/**
 * Proposes a video call to the guest of a verification (E22/F02/US01/T02): the address of the meeting goes to the guest by e-mail, and the verification keeps waiting for the decision of the
 * operator after the call. The address is in the variables of the call, so the mutation does not outlive the card (`gcTime: 0`) and what it keeps of a failure is the answer without the request
 * (`withoutRequest`). A failure is told in the dialog, next to the field (an address that is refused, a guest with no e-mail, an e-mail that did not leave), and also by a toast, so that it is
 * never lost when the card is gone before the answer comes (the dialog cannot be closed while the e-mail is queued, but the page can be left): `onError` is an option of the mutation, which
 * runs whether or not the card is still there. The words are the dialog's own, so an answer nobody can confirm (a server that failed, no answer at all) never says that nothing was sent. An
 * address the server refuses is told in the dialog only: the operator is looking at its field. The queue is read again either way (a verification that another operator decided in the meantime is gone from it).
 */
export function useProposeVideoCall() {
  const refresh = useRefreshAfterDecision();

  return useMutation({
    ...DECISION_MUTATION_OPTIONS,
    mutationKey: [VERIFICATION_KEY, 'video-call'],
    mutationFn: async ({ bookingId, url }: { bookingId: string; url: string }) => {
      try {
        return await verificationApi.proposeVideoCall(bookingId, { url });
      } catch (error) {
        throw withoutRequest(error);
      }
    },
    onSuccess: () => {
      toast.success(i18n.t('verification.videoCall.sent'));
    },
    onError: (error) => {
      const problem = classifyVideoCallError(error);
      if (problem !== 'invalid_url') toast.error(i18n.t(videoCallProblemKey(problem)));
    },
    onSettled: refresh,
  });
}

export function useRecordVerification() {
  const refresh = useRefreshAfterDecision();

  return useMutation({
    ...DECISION_MUTATION_OPTIONS,
    mutationKey: [VERIFICATION_KEY, 'decide'],
    mutationFn: async ({ bookingId, data }: { bookingId: string; data: VerificationDecisionRequest }) => {
      try {
        return await verificationApi.recordVerification(bookingId, data);
      } catch (error) {
        throw withoutRequest(error);
      }
    },
    onSuccess: (_result, variables) => {
      const outcome = variables.data.outcome;
      toast.success(
        outcome
          ? i18n.t('verification.action.verified')
          : i18n.t('verification.action.verificationRejected')
      );
    },
    onError: (error) => {
      toast.error(getProblemMessage(error, i18n.t) ?? i18n.t('verification.action.verifyFailed'));
    },
    onSettled: refresh,
  });
}

export function useRejectVerification() {
  const refresh = useRefreshAfterDecision();

  return useMutation({
    ...DECISION_MUTATION_OPTIONS,
    mutationKey: [VERIFICATION_KEY, 'reject'],
    mutationFn: async ({ bookingId, data }: { bookingId: string; data: VerificationRejectionRequest }) => {
      try {
        return await verificationApi.rejectVerification(bookingId, data);
      } catch (error) {
        throw withoutRequest(error);
      }
    },
    onSuccess: () => {
      toast.success(i18n.t('verification.action.rejected'));
    },
    onError: (error) => {
      toast.error(getProblemMessage(error, i18n.t) ?? i18n.t('verification.action.rejectFailed'));
    },
    onSettled: refresh,
  });
}

export function useVerificationCase(bookingId: string, enabled = true) {
  return useQuery({
    queryKey: [VERIFICATION_KEY, 'case', bookingId],
    queryFn: () => verificationApi.getCase(bookingId),
    enabled: enabled && !!bookingId,
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
}

export function useWhatsAppEvidenceCandidates(bookingId: string, enabled: boolean) {
  return useQuery({
    queryKey: [VERIFICATION_KEY, 'whatsapp', bookingId],
    queryFn: () => verificationApi.getWhatsAppCandidates(bookingId),
    enabled: enabled && !!bookingId,
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
}

export function useIdentityRegister(filter: IdentityRegisterFilter, enabled = true) {
  return useQuery({
    queryKey: [VERIFICATION_KEY, 'register', filter],
    queryFn: () => verificationApi.getRegister(filter),
    enabled,
    staleTime: 0,
    gcTime: 0,
    placeholderData: keepPreviousData,
    retry: retryTransientErrors(1),
  });
}

function useRefreshCase() {
  const queryClient = useQueryClient();
  return (bookingId: string) => {
    void queryClient.invalidateQueries({ queryKey: [VERIFICATION_KEY, 'case', bookingId] });
    void queryClient.invalidateQueries({ queryKey: [VERIFICATION_KEY, 'register'] });
  };
}

export function useWorkbenchDecision() {
  const refresh = useRefreshAfterDecision();

  return useMutation({
    ...DECISION_MUTATION_OPTIONS,
    mutationKey: [VERIFICATION_KEY, 'workbench-decision'],
    mutationFn: async ({ bookingId, data }: { bookingId: string; data: WorkbenchDecisionRequest }) => {
      try {
        return await verificationApi.decide(bookingId, data);
      } catch (error) {
        throw withoutRequest(error);
      }
    },
    onSuccess: (_result, variables) => {
      toast.success(i18n.t(variables.data.approve ? 'verification.workbench.approvedToast' : 'verification.workbench.rejectedToast'));
    },
    onError: (error) => {
      toast.error(getProblemMessage(error, i18n.t) ?? i18n.t('verification.action.verifyFailed'));
    },
    onSettled: refresh,
  });
}

export function useAddIdentityEvidence() {
  const refresh = useRefreshCase();

  return useMutation({
    ...DECISION_MUTATION_OPTIONS,
    mutationKey: [VERIFICATION_KEY, 'add-evidence'],
    mutationFn: async (input: { bookingId: string; kind: IdentityEvidenceUploadKind } & ({ file: File } | { threadId: string; messageId: string })) => {
      try {
        return 'file' in input
          ? await verificationApi.addEvidence(input.bookingId, input.file, input.kind)
          : await verificationApi.addWhatsAppEvidence(input.bookingId, input.threadId, input.messageId, input.kind);
      } catch (error) {
        throw withoutRequest(error);
      }
    },
    onSuccess: () => {
      toast.success(i18n.t('verification.workbench.evidence.added'));
    },
    onError: (error) => {
      toast.error(getProblemMessage(error, i18n.t) ?? i18n.t('verification.workbench.evidence.addFailed'));
    },
    onSettled: (_result, _error, variables) => refresh(variables.bookingId),
  });
}

export function useReopenVerification() {
  const refresh = useRefreshAfterDecision();

  return useMutation({
    ...DECISION_MUTATION_OPTIONS,
    mutationKey: [VERIFICATION_KEY, 'reopen'],
    mutationFn: async ({ bookingId, note }: { bookingId: string; note: string }) => {
      try {
        return await verificationApi.reopen(bookingId, note);
      } catch (error) {
        throw withoutRequest(error);
      }
    },
    onSettled: () => refresh(),
  });
}

export function useMessageGuest() {
  const refresh = useRefreshCase();

  return useMutation({
    ...DECISION_MUTATION_OPTIONS,
    mutationKey: [VERIFICATION_KEY, 'message'],
    mutationFn: async ({ bookingId, text }: { bookingId: string; text: string }) => {
      try {
        return await verificationApi.messageGuest(bookingId, text);
      } catch (error) {
        throw withoutRequest(error);
      }
    },
    onSettled: (_result, _error, { bookingId }) => refresh(bookingId),
  });
}

export function useSendAccessCode() {
  const refresh = useRefreshCase();

  return useMutation({
    ...DECISION_MUTATION_OPTIONS,
    mutationKey: [VERIFICATION_KEY, 'send-code'],
    mutationFn: async (bookingId: string) => {
      try {
        return await verificationApi.sendAccessCode(bookingId);
      } catch (error) {
        throw withoutRequest(error);
      }
    },
    onError: (error) => {
      toast.error(getProblemMessage(error, i18n.t) ?? i18n.t('verification.workbench.code.sendFailed'));
    },
    onSettled: (_result, _error, bookingId) => refresh(bookingId),
  });
}

// The code opens the door: it is never cached, and each reveal is written to the register by the server.
export function useRevealAccessCode() {
  const refresh = useRefreshCase();

  return useMutation({
    ...DECISION_MUTATION_OPTIONS,
    mutationKey: [VERIFICATION_KEY, 'reveal-code'],
    mutationFn: async (bookingId: string) => {
      try {
        return await verificationApi.revealAccessCode(bookingId);
      } catch (error) {
        throw withoutRequest(error);
      }
    },
    onError: (error) => {
      toast.error(getProblemMessage(error, i18n.t) ?? i18n.t('verification.workbench.code.revealFailed'));
    },
    onSettled: (_result, _error, bookingId) => refresh(bookingId),
  });
}
