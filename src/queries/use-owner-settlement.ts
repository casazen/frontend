import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { ownerSettlementApi } from '@/api/owner-settlement.api';
import { withoutRequest } from '@/features/marketplace/activation/use-sequential-run';
import type { OwnerSettlementCompanies, PropertySettlementSettings, SettlementCompanyCommand, SettlementCountersCommand } from '@/types';
import { BILLING_SETUP_KEY } from './use-billing-setup';
import { OWNER_ACCOUNTING_KEY } from './use-owner-accounting';
import { saveDownload } from './save-download';

const OWNER_SETTLEMENT_KEY = 'owner-settlement';

export const ownerSettlementKeys = {
  property: (propertyId: string) => [OWNER_SETTLEMENT_KEY, 'property', propertyId] as const,
  companies: [OWNER_SETTLEMENT_KEY, 'companies'] as const,
  counters: (companyId: string, year: number) => [OWNER_SETTLEMENT_KEY, 'counters', companyId, year] as const,
  ownerCompanies: (ownerId: string) => [OWNER_SETTLEMENT_KEY, 'owner-companies', ownerId] as const,
};

async function rethrowWithoutRequest<T>(request: () => Promise<T>): Promise<T> {
  try {
    return await request();
  } catch (error) {
    throw withoutRequest(error);
  }
}

function invalidateCompanies(queryClient: QueryClient) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: ownerSettlementKeys.companies }),
    queryClient.invalidateQueries({ queryKey: [OWNER_SETTLEMENT_KEY, 'counters'] }),
    queryClient.invalidateQueries({ queryKey: BILLING_SETUP_KEY }),
  ]);
}

export function usePropertySettlement(propertyId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: ownerSettlementKeys.property(propertyId ?? ''),
    queryFn: () => ownerSettlementApi.getPropertySettings(propertyId ?? ''),
    enabled: enabled && Boolean(propertyId),
    refetchOnMount: 'always' as const,
  });
}

export function usePreviewPropertySettlement(propertyId: string) {
  return useMutation({
    mutationFn: ({period, settings}: {period: string; settings: PropertySettlementSettings}) =>
      rethrowWithoutRequest(() => ownerSettlementApi.previewProperty(propertyId, period, settings)),
  });
}

export function useSavePropertySettlement(propertyId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (settings: PropertySettlementSettings) => rethrowWithoutRequest(() => ownerSettlementApi.savePropertySettings(propertyId, settings)),
    onSuccess: (saved) => {
      queryClient.setQueryData(ownerSettlementKeys.property(propertyId), saved);
      // The rules change the figures of the open months of the owners of the property.
      void queryClient.invalidateQueries({ queryKey: [OWNER_ACCOUNTING_KEY] });
    },
  });
}

export function useSettlementCompanies(enabled = true) {
  return useQuery({ queryKey: ownerSettlementKeys.companies, queryFn: () => ownerSettlementApi.listCompanies(), enabled, refetchOnMount: 'always' as const });
}

export function useSaveSettlementCompany() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ companyId, command }: { companyId: string | null; command: SettlementCompanyCommand }) =>
      rethrowWithoutRequest(() => (companyId ? ownerSettlementApi.updateCompany(companyId, command) : ownerSettlementApi.createCompany(command))),
    onSuccess: () => invalidateCompanies(queryClient),
  });
}

export function useDeleteSettlementCompany() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (companyId: string) => ownerSettlementApi.deleteCompany(companyId),
    onSuccess: () =>
      Promise.all([invalidateCompanies(queryClient), queryClient.invalidateQueries({ queryKey: [OWNER_SETTLEMENT_KEY, 'owner-companies'] })]),
  });
}

export function useUploadCompanyLogo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ companyId, file }: { companyId: string; file: File }) => rethrowWithoutRequest(() => ownerSettlementApi.uploadLogo(companyId, file)),
    onSuccess: () => invalidateCompanies(queryClient),
  });
}

export function useSettlementCounters(companyId: string | undefined, year: number, enabled = true) {
  return useQuery({
    queryKey: ownerSettlementKeys.counters(companyId ?? '', year),
    queryFn: () => ownerSettlementApi.getCounters(companyId ?? '', year),
    enabled: enabled && Boolean(companyId),
    refetchOnMount: 'always' as const,
  });
}

export function useSetSettlementCounters(companyId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (command: SettlementCountersCommand) => ownerSettlementApi.setCounters(companyId, command),
    onSuccess: (saved) => {
      queryClient.setQueryData(ownerSettlementKeys.counters(companyId, saved.year), saved);
      void queryClient.invalidateQueries({ queryKey: [OWNER_SETTLEMENT_KEY, 'counters', companyId] });
    },
  });
}

export function useOwnerSettlementCompanies(ownerId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: ownerSettlementKeys.ownerCompanies(ownerId ?? ''),
    queryFn: () => ownerSettlementApi.getOwnerCompanies(ownerId ?? ''),
    enabled: enabled && Boolean(ownerId),
    refetchOnMount: 'always' as const,
  });
}

export function useSetOwnerSettlementCompanies(ownerId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (companies: OwnerSettlementCompanies) => ownerSettlementApi.setOwnerCompanies(ownerId, companies),
    onSuccess: (saved) => {
      queryClient.setQueryData(ownerSettlementKeys.ownerCompanies(ownerId), saved);
      void queryClient.invalidateQueries({ queryKey: [OWNER_ACCOUNTING_KEY] });
    },
  });
}

export function useDownloadPayoutSlip() {
  return useMutation({
    mutationFn: ({ payoutId, language, fileName }: { payoutId: string; language: string; fileName: string }) =>
      saveDownload(ownerSettlementApi.downloadPayoutSlip(payoutId, language), fileName),
    gcTime: 0,
  });
}
