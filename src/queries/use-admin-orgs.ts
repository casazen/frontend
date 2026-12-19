import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getAdminWorkspaces, setLongRentInternal, type AdminWorkspaceQuery } from '@/api/admin-workspaces.api';
import { AdminApi } from '@/api/admin.api';
import { ENTITLEMENT_QUERY_KEY } from '@/queries/use-users';
import type { PlanTier } from '@/types';
import { toast } from 'sonner';
import i18n from '@/i18n/config';
import { getProblemMessage } from '@/lib/api-errors';

const WORKSPACES_KEY = ['admin', 'workspaces'] as const;

export function useAdminWorkspaces(params: AdminWorkspaceQuery) {
  return useQuery({
    queryKey: [...WORKSPACES_KEY, params],
    queryFn: ({ signal }) => getAdminWorkspaces(params, signal),
    gcTime: 0,
  });
}

export function useAdminUpdateOrgPlan() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ orgId, planTier }: { orgId: string; planTier: PlanTier }) =>
      AdminApi.updateOrgPlan(orgId, planTier),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      queryClient.invalidateQueries({ queryKey: WORKSPACES_KEY });
      queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
      queryClient.invalidateQueries({ queryKey: ENTITLEMENT_QUERY_KEY });
      toast.success(i18n.t('toast.orgPlanUpdated'));
    },
    onError: (error) => {
      // A subscription may have started since the directory was loaded.
      queryClient.invalidateQueries({ queryKey: WORKSPACES_KEY });
      toast.error(getProblemMessage(error, i18n.t) ?? i18n.t('toast.orgPlanUpdateFailed'));
    },
  });
}

export function useAdminSetLongRentInternal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ orgId, enabled }: { orgId: string; enabled: boolean }) => setLongRentInternal(orgId, enabled),
    onSuccess: (_data, { enabled }) => {
      queryClient.invalidateQueries({ queryKey: WORKSPACES_KEY });
      toast.success(i18n.t(enabled ? 'admin.workspaces.longRent.madeInternal' : 'admin.workspaces.longRent.madeExternal'));
    },
    onError: (error) => {
      toast.error(getProblemMessage(error, i18n.t) ?? i18n.t('admin.workspaces.longRent.failed'));
    },
  });
}
