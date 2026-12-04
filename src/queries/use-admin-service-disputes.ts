import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { AdminServiceDisputesApi, type AdminServiceDisputeQuery, type ResolveAdminServiceDispute } from '@/api/admin-service-disputes.api';
import i18n from '@/i18n/config';
import { getProblemMessage } from '@/lib/api-errors';

const DISPUTES_KEY = ['admin', 'service-disputes'] as const;

export function useAdminServiceDisputes(query: AdminServiceDisputeQuery) {
  return useQuery({
    queryKey: [...DISPUTES_KEY, 'list', query.openOnly, query.page, query.pageSize],
    queryFn: () => AdminServiceDisputesApi.list(query),
    placeholderData: keepPreviousData,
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
    },
  });
}
