import { useCallback } from 'react';
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { ownerAccountingApi } from '@/api/owner-accounting.api';
import { isRunOver } from '@/features/owner-accounting/bulk-close-model';
import { withoutRequest } from '@/features/marketplace/activation/use-sequential-run';
import { saveBlobAs } from '@/lib/file-download';
import type {
  OwnerAccountingPolicyCommand,
  OwnerAddressCommand,
  OwnerBulkCommand,
  OwnerChargeCommand,
  OwnerFiscalProfileCommand,
  OwnerMandateCommand,
  OwnerPayoutCommand,
  TaxFilingCommand,
} from '@/types';
import { saveDownload } from './save-download';

export const OWNER_ACCOUNTING_KEY = 'owner-accounting';
const WITHHOLDING_KEY = 'withholding';
/** Root of the query key of a bulk run: apart from {@link OWNER_ACCOUNTING_KEY}, so that the read of the month which follows the end of a run never invalidates the run being read. */
const OWNER_BULK_KEY = 'owner-bulk-run';
const BULK_POLL_MS = 2_000;

export const ownerAccountingKeys = {
  owners: [OWNER_ACCOUNTING_KEY, 'owners'] as const,
  mandates: (ownerId: string) => [OWNER_ACCOUNTING_KEY, 'mandates', ownerId] as const,
  address: (ownerId: string) => [OWNER_ACCOUNTING_KEY, 'address', ownerId] as const,
  onboarding: [OWNER_ACCOUNTING_KEY, 'onboarding-readiness'] as const,
  readiness: (year: number, month: number) => [OWNER_ACCOUNTING_KEY, 'readiness', year, month] as const,
  versions: (year: number, month: number, ownerId: string) => [OWNER_ACCOUNTING_KEY, 'versions', year, month, ownerId] as const,
  version: (versionId: string) => [OWNER_ACCOUNTING_KEY, 'version', versionId] as const,
  payouts: (ownerId: string | undefined) => [OWNER_ACCOUNTING_KEY, 'payouts', ownerId ?? 'all'] as const,
  payout: (payoutId: string) => [OWNER_ACCOUNTING_KEY, 'payout', payoutId] as const,
  payoutPreview: (versionId: string, day: string) => [OWNER_ACCOUNTING_KEY, 'payout-preview', versionId, day] as const,
  externalDocuments: (versionId: string) => [OWNER_ACCOUNTING_KEY, 'external-documents', versionId] as const,
  evidence: (year: number, month: number, ownerId: string) => [OWNER_ACCOUNTING_KEY, 'evidence', year, month, ownerId] as const,
  fxRates: [OWNER_ACCOUNTING_KEY, 'fx-rates'] as const,
  profiles: (ownerId: string) => [OWNER_ACCOUNTING_KEY, 'profiles', ownerId] as const,
  policies: [OWNER_ACCOUNTING_KEY, 'policies'] as const,
  charges: (propertyId: string) => [OWNER_ACCOUNTING_KEY, 'charges', propertyId] as const,
  taxReconciliation: (year: number) => [WITHHOLDING_KEY, 'reconciliation', year] as const,
  f24: (month: number, year: number) => [WITHHOLDING_KEY, 'f24-record', month, year] as const,
  annual: (year: number) => [WITHHOLDING_KEY, 'annual', year] as const,
};

function invalidateAll(queryClient: QueryClient) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: [OWNER_ACCOUNTING_KEY] }),
    queryClient.invalidateQueries({ queryKey: [WITHHOLDING_KEY] }),
  ]);
}

export function useOwnerNames(enabled = true) {
  return useQuery({ queryKey: ownerAccountingKeys.owners, queryFn: () => ownerAccountingApi.listOwners(), enabled, refetchOnMount: 'always' as const, staleTime: 30_000 });
}

export function useMandateOwnerships(ownerId: string | undefined) {
  return useQuery({
    queryKey: [OWNER_ACCOUNTING_KEY, 'mandate-ownerships', ownerId],
    queryFn: () => ownerAccountingApi.listMandateOwnerships(ownerId ?? ''),
    enabled: Boolean(ownerId),
    refetchOnMount: 'always',
  });
}

export function useOwnerMandates(ownerId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: ownerAccountingKeys.mandates(ownerId ?? ''),
    queryFn: () => ownerAccountingApi.listMandates(ownerId ?? ''),
    enabled: enabled && Boolean(ownerId),
    refetchOnMount: 'always' as const,
    staleTime: 30_000,
  });
}

export function useOwnerAddress(ownerId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: ownerAccountingKeys.address(ownerId ?? ''),
    queryFn: () => ownerAccountingApi.getAddress(ownerId ?? ''),
    enabled: enabled && Boolean(ownerId),
    refetchOnMount: 'always' as const,
    gcTime: 0,
  });
}

export function useOwnerOnboardingReadiness() {
  return useQuery({ queryKey: ownerAccountingKeys.onboarding, queryFn: () => ownerAccountingApi.getOnboardingReadiness(), refetchOnMount: 'always' as const });
}

export function useCloseReadiness(year: number, month: number) {
  return useQuery({
    queryKey: ownerAccountingKeys.readiness(year, month),
    queryFn: () => ownerAccountingApi.getReadiness(year, month),
    refetchOnMount: 'always' as const,
  });
}

export function useOwnerVersions(year: number, month: number, ownerId: string, enabled = true) {
  return useQuery({
    queryKey: ownerAccountingKeys.versions(year, month, ownerId),
    queryFn: () => ownerAccountingApi.listVersions(year, month, ownerId),
    enabled,
    refetchOnMount: 'always' as const,
  });
}

export function useVersionDetail(versionId: string | undefined) {
  return useQuery({
    queryKey: ownerAccountingKeys.version(versionId ?? ''),
    queryFn: () => ownerAccountingApi.getVersion(versionId ?? ''),
    enabled: Boolean(versionId),
    refetchOnMount: 'always' as const,
    staleTime: 30_000,
  });
}

export function useStatementNotice(versionId: string | undefined) {
  return useQuery({
    queryKey: [OWNER_ACCOUNTING_KEY, 'statement-notice', versionId ?? null],
    queryFn: () => ownerAccountingApi.getNotice(versionId ?? ''),
    enabled: Boolean(versionId),
    refetchOnMount: 'always',
  });
}

export function useResendStatementNotice(versionId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (message?: string) => ownerAccountingApi.resendNotice(versionId, message),
    onSettled: () => client.invalidateQueries({ queryKey: [OWNER_ACCOUNTING_KEY, 'statement-notice', versionId] }),
  });
}

// The agency register passes null for all owners. An unresolved owner on a statement must never request that list.
export function useOwnerPayouts(ownerId: string | null | undefined, enabled = true) {
  return useQuery({
    queryKey: ownerAccountingKeys.payouts(ownerId ?? undefined),
    queryFn: () => ownerAccountingApi.listPayouts(ownerId ?? undefined),
    enabled: enabled && (ownerId === null || Boolean(ownerId)),
    refetchOnMount: 'always' as const,
  });
}

/**
 * What a payout of a version on a day would be (E18/F01/US01/T01): the facts of the owner ledger, the balance still unpaid and the decision of the approved rule that day, or the code that would refuse it. It changes with
 * the ledger (a correction posted), with another payout and with the day, so it is read again every time the dialog opens and again a moment after (`staleTime`), and the answer of a day is never shown for another (a new
 * day is a new read, with no placeholder). It holds no personal data, and nothing of it is kept once the dialog is left (`gcTime: 0`). A failed read is the server's word, whatever an earlier answer left.
 */
export function usePayoutPreview(versionId: string | undefined, paidOn: string, enabled = true) {
  return useQuery({
    queryKey: ownerAccountingKeys.payoutPreview(versionId ?? '', paidOn),
    queryFn: () => ownerAccountingApi.getPayoutPreview(versionId ?? '', paidOn),
    enabled: enabled && Boolean(versionId) && /^\d{4}-\d{2}-\d{2}$/.test(paidOn),
    refetchOnMount: 'always' as const,
    staleTime: 0,
    gcTime: 0,
  });
}

export function useOwnerPayout(payoutId: string | undefined) {
  return useQuery({
    queryKey: ownerAccountingKeys.payout(payoutId ?? ''),
    queryFn: () => ownerAccountingApi.getPayout(payoutId ?? ''),
    enabled: Boolean(payoutId),
    refetchOnMount: 'always' as const,
  });
}

export function useExternalDocuments(versionId: string | undefined) {
  return useQuery({
    queryKey: ownerAccountingKeys.externalDocuments(versionId ?? ''),
    queryFn: () => ownerAccountingApi.listExternalDocuments(versionId ?? ''),
    enabled: Boolean(versionId),
    refetchOnMount: 'always' as const,
  });
}

/**
 * The fiscal profiles of an owner, the newest first (masked unless the caller manages the owners' finances, who receive the identifiers, the address and the bank account in
 * full). They are personal data: the answer is dropped as soon as the page that shows it is left (`gcTime: 0`), so no profile outlives the screen in the cache.
 */
export function useFiscalProfiles(ownerId: string | undefined) {
  return useQuery({
    queryKey: ownerAccountingKeys.profiles(ownerId ?? ''),
    queryFn: () => ownerAccountingApi.listFiscalProfiles(ownerId ?? ''),
    enabled: Boolean(ownerId),
    refetchOnMount: 'always' as const,
    gcTime: 0,
  });
}

export function useAccountingPolicies(enabled = true) {
  return useQuery({ queryKey: ownerAccountingKeys.policies, queryFn: () => ownerAccountingApi.listPolicies(), enabled, refetchOnMount: 'always' as const });
}

/** The obligations of the year against the F24 of each month and the annual data. */
export function useTaxReconciliation(year: number, enabled = true) {
  return useQuery({
    queryKey: ownerAccountingKeys.taxReconciliation(year),
    queryFn: () => ownerAccountingApi.getTaxReconciliation(year),
    enabled,
    refetchOnMount: 'always' as const,
  });
}

/** The F24 of a month, read only when the reconciliation says one exists (the endpoint builds it when there is none). */
export function useF24Record(month: number, year: number, enabled: boolean) {
  return useQuery({
    queryKey: ownerAccountingKeys.f24(month, year),
    queryFn: () => ownerAccountingApi.getF24(month, year),
    enabled,
    refetchOnMount: 'always' as const,
  });
}

export function useAnnualDataset(year: number, enabled = true) {
  return useQuery({ queryKey: ownerAccountingKeys.annual(year), queryFn: () => ownerAccountingApi.getAnnualDataset(year), enabled, refetchOnMount: 'always' as const });
}

/** Posts the ledger lines of the month from their sources (idempotent). */
export function usePostPeriod() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ year, month }: { year: number; month: number }) => ownerAccountingApi.postPeriod(year, month),
    onSuccess: () => invalidateAll(queryClient),
  });
}

export function useStartBulkStep() {
  const queryClient = useQueryClient();
  return useMutation({
    gcTime: 0,
    mutationFn: async ({ year, month, command }: { year: number; month: number; command: OwnerBulkCommand }) => {
      try {
        return await ownerAccountingApi.runBulkStep(year, month, command);
      } catch (error) {
        throw withoutRequest(error);
      }
    },
    onSettled: () => {
      void invalidateAll(queryClient);
    },
  });
}

export function useBulkRun(year: number, month: number, jobId: string | null, pollMs: number = BULK_POLL_MS) {
  return useQuery({
    queryKey: [OWNER_BULK_KEY, year, month, jobId ?? ''] as const,
    queryFn: () => ownerAccountingApi.getBulkRun(year, month, jobId ?? ''),
    enabled: jobId !== null,
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: 'always' as const,
    refetchOnWindowFocus: false,
    refetchInterval: (query) => (query.state.status === 'error' || (query.state.data !== undefined && isRunOver(query.state.data)) ? false : pollMs),
  });
}

export function useRefreshOwnerAccounting() {
  const queryClient = useQueryClient();
  return useCallback(() => {
    void invalidateAll(queryClient);
  }, [queryClient]);
}

export function useGenerateVersion() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ year, month, ownerId }: { year: number; month: number; ownerId: string }) => ownerAccountingApi.generateVersion(year, month, ownerId),
    onSuccess: () => invalidateAll(queryClient),
  });
}

export function useApproveVersion() {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: (versionId: string) => ownerAccountingApi.approveVersion(versionId), onSuccess: () => invalidateAll(queryClient) });
}

export function usePublishVersion() {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: (versionId: string) => ownerAccountingApi.publishVersion(versionId), onSuccess: () => invalidateAll(queryClient) });
}

export function useCloseMonth() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ year, month, ownerId, waiverReason }: { year: number; month: number; ownerId: string; waiverReason?: string }) =>
      ownerAccountingApi.closeMonth(year, month, ownerId, waiverReason),
    onSuccess: () => invalidateAll(queryClient),
  });
}

export function useAddFxRate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (command: Parameters<typeof ownerAccountingApi.addFxRate>[0]) => ownerAccountingApi.addFxRate(command),
    onSuccess: () => invalidateAll(queryClient),
  });
}

export function usePostCorrection() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (command: Parameters<typeof ownerAccountingApi.postCorrection>[0]) => ownerAccountingApi.postCorrection(command),
    onSuccess: () => invalidateAll(queryClient),
  });
}

export function useConfirmPayout() {
  const queryClient = useQueryClient();
  return useMutation({
    gcTime: 0,
    mutationFn: async (command: OwnerPayoutCommand) => {
      try {
        return await ownerAccountingApi.confirmPayout(command);
      } catch (error) {
        throw withoutRequest(error);
      }
    },
    onSuccess: () => invalidateAll(queryClient),
  });
}

export function useAddExternalDocument(versionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (command: Parameters<typeof ownerAccountingApi.addExternalDocument>[1]) => ownerAccountingApi.addExternalDocument(versionId, command),
    onSuccess: () => invalidateAll(queryClient),
  });
}

export function useVerifyExternalDocument() {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: (referenceId: string) => ownerAccountingApi.verifyExternalDocument(referenceId), onSuccess: () => invalidateAll(queryClient) });
}

export function useRemoveExternalDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ referenceId, reason }: { referenceId: string; reason: string }) => ownerAccountingApi.removeExternalDocument(referenceId, reason),
    onSuccess: () => invalidateAll(queryClient),
  });
}

export function useSaveFiscalProfile(ownerId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (command: OwnerFiscalProfileCommand) => {
      try {
        return await ownerAccountingApi.saveFiscalProfile(ownerId, command);
      } catch (error) {
        throw withoutRequest(error);
      }
    },
    gcTime: 0,
    onSuccess: () => invalidateAll(queryClient),
  });
}

export function useCreateOwnerMandate(ownerId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: OwnerMandateCommand | { command: OwnerMandateCommand; file: File }) => {
      try {
        return 'file' in input
          ? await ownerAccountingApi.createMandateWithDocument(ownerId, input.command, input.file)
          : await ownerAccountingApi.createMandate(ownerId, input);
      } catch (error) {
        throw withoutRequest(error);
      }
    },
    gcTime: 0,
    onSuccess: () => invalidateAll(queryClient),
  });
}

export function useSaveOwnerAddress(ownerId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (command: OwnerAddressCommand) => {
      try {
        return await ownerAccountingApi.saveAddress(ownerId, command);
      } catch (error) {
        throw withoutRequest(error);
      }
    },
    gcTime: 0,
    onSuccess: () => invalidateAll(queryClient),
  });
}

export function useCreatePolicy() {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: (command: OwnerAccountingPolicyCommand) => ownerAccountingApi.createPolicy(command), onSuccess: () => invalidateAll(queryClient) });
}

export function useApprovePolicy() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ policyId, approvedByName }: { policyId: string; approvedByName: string }) => ownerAccountingApi.approvePolicy(policyId, approvedByName),
    onSuccess: () => invalidateAll(queryClient),
  });
}

/** Builds the F24 of a month from the evidence (while it is only generated). */
export function useGenerateF24() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ month, year }: { month: number; year: number }) => ownerAccountingApi.generateF24(month, year),
    onSuccess: () => invalidateAll(queryClient),
  });
}

export function useSetF24FilingState() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ f24Id, command }: { f24Id: string; command: TaxFilingCommand }) => ownerAccountingApi.setF24FilingState(f24Id, command),
    onSuccess: () => invalidateAll(queryClient),
  });
}

export function useGenerateAnnualDataset() {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: (year: number) => ownerAccountingApi.generateAnnualDataset(year), onSuccess: () => invalidateAll(queryClient) });
}

export function useSetDatasetFilingState() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ datasetId, command }: { datasetId: string; command: TaxFilingCommand }) => ownerAccountingApi.setDatasetFilingState(datasetId, command),
    onSuccess: () => invalidateAll(queryClient),
  });
}

export function useDownloadPublishedFile() {
  return useMutation({
    mutationFn: async ({ versionId, fileName }: { versionId: string; fileName: string }) => {
      saveBlobAs(await ownerAccountingApi.downloadPublishedFile(versionId), fileName);
    },
  });
}

export function useDownloadVersionFile() {
  return useMutation({
    mutationFn: ({ versionId, format, language, fileName }: { versionId: string; format: 'pdf' | 'csv'; language: string; fileName: string }) =>
      saveDownload(
        format === 'pdf' ? ownerAccountingApi.downloadVersionPdf(versionId, language) : ownerAccountingApi.downloadVersionCsv(versionId, language),
        fileName,
      ),
    gcTime: 0,
  });
}

export function useDownloadF24Pdf() {
  return useMutation({
    mutationFn: async ({ month, year, fileName }: { month: number; year: number; fileName: string }) => {
      saveBlobAs(await ownerAccountingApi.downloadF24Pdf(month, year), fileName);
    },
  });
}

export function usePropertyCharges(propertyId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: ownerAccountingKeys.charges(propertyId ?? ''),
    queryFn: () => ownerAccountingApi.listCharges(propertyId ?? ''),
    enabled: enabled && Boolean(propertyId),
    refetchOnMount: 'always' as const,
  });
}

export function useCreateCharge() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (command: OwnerChargeCommand) => {
      try {
        return await ownerAccountingApi.createCharge(command);
      } catch (error) {
        throw withoutRequest(error);
      }
    },
    onSuccess: () => invalidateAll(queryClient),
  });
}

export function useApproveCharge() {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: (chargeId: string) => ownerAccountingApi.approveCharge(chargeId), onSuccess: () => invalidateAll(queryClient) });
}

export function useCancelCharge() {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: (chargeId: string) => ownerAccountingApi.cancelCharge(chargeId), onSuccess: () => invalidateAll(queryClient) });
}
