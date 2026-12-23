import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  AdminServiceDisputesApi,
  type AdminServiceDisputeQuery,
  type ResolveAdminServiceDispute,
  type ServiceDisputeAiSettings,
  type UpdateServiceDisputeAiSettings,
} from '@/api/admin-service-disputes.api';
import i18n from '@/i18n/config';
import { getProblemMessage } from '@/lib/api-errors';

const DISPUTES_KEY = ['admin', 'service-disputes'] as const;
const AI_SETTINGS_KEY = ['admin', 'service-disputes-ai-settings'] as const;

export function useAdminServiceDisputes(query: AdminServiceDisputeQuery) {
  return useQuery({
    queryKey: [...DISPUTES_KEY, 'list', query.view, query.page, query.pageSize],
    queryFn: () => AdminServiceDisputesApi.list(query),
    placeholderData: keepPreviousData,
  });
}

export function useAdminServiceDisputeCounts() {
  return useQuery({
    queryKey: [...DISPUTES_KEY, 'counts'],
    queryFn: () => AdminServiceDisputesApi.counts(),
  });
}

export function useAdminServiceDispute(id: string | null) {
  return useQuery({
    queryKey: [...DISPUTES_KEY, 'detail', id],
    queryFn: () => AdminServiceDisputesApi.get(id ?? ''),
    enabled: id !== null,
    refetchOnMount: 'always',
  });
}

export function useResolveAdminServiceDispute(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: ResolveAdminServiceDispute) => AdminServiceDisputesApi.resolve(id, body),
    onSuccess: (detail) => {
      queryClient.setQueryData([...DISPUTES_KEY, 'detail', id], detail);
      toast.success(i18n.t('admin.serviceDisputes.resolve.done'));
    },
    onError: (error) => toast.error(getProblemMessage(error, i18n.t) ?? i18n.t('admin.serviceDisputes.resolve.error')),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: DISPUTES_KEY });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'service-payments'] });
    },
  });
}

export function useServiceDisputeAiSettings(enabled: boolean) {
  return useQuery({
    queryKey: AI_SETTINGS_KEY,
    queryFn: () => AdminServiceDisputesApi.aiSettings(),
    enabled,
  });
}

// No toast on error: the form shows the problem next to its fields.
export function useSaveServiceDisputeAiSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: UpdateServiceDisputeAiSettings) => AdminServiceDisputesApi.saveAiSettings(body),
    onSuccess: (settings) => {
      queryClient.setQueryData<ServiceDisputeAiSettings>(AI_SETTINGS_KEY, settings);
      toast.success(i18n.t('admin.serviceDisputes.ai.saved'));
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: AI_SETTINGS_KEY });
      void queryClient.invalidateQueries({ queryKey: DISPUTES_KEY });
    },
  });
}
