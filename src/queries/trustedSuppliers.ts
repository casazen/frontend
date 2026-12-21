import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { trustedSuppliersApi, type InviteSupplierDto } from '@/api/trusted-suppliers.api';
import { toast } from 'sonner';
import i18n from '@/i18n/config';
import { getProblemMessage } from '@/lib/api-errors';

const TRUSTED_SUPPLIERS_KEY = 'trusted-suppliers';

export function useTrustedSuppliers(enabled = true) {
  return useQuery({
    queryKey: [TRUSTED_SUPPLIERS_KEY],
    queryFn: () => trustedSuppliersApi.getAll(),
    enabled,
  });
}

export function useInviteSupplier() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: InviteSupplierDto) => trustedSuppliersApi.invite(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [TRUSTED_SUPPLIERS_KEY] });
      toast.success(i18n.t('supplier.trusted.inviteSuccess'));
    },
    onError: (error) => {
      toast.error(getProblemMessage(error, i18n.t) ?? i18n.t('supplier.trusted.inviteError'));
    },
  });
}

export function useUpdateSupplierAutoAccept() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) =>
      trustedSuppliersApi.updateAutoAccept(id, enabled),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: [TRUSTED_SUPPLIERS_KEY] });
      toast.success(i18n.t('supplier.trusted.settingsSaved'));
    },
    onError: (error) => {
      toast.error(getProblemMessage(error, i18n.t) ?? i18n.t('supplier.trusted.settingsError'));
    },
  });
}

export function useUpdateSupplierDelegatedAccess() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) =>
      trustedSuppliersApi.updateDelegatedAccess(id, enabled),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: [TRUSTED_SUPPLIERS_KEY] });
      toast.success(i18n.t('supplier.trusted.settingsSaved'));
    },
    onError: (error) => {
      toast.error(getProblemMessage(error, i18n.t) ?? i18n.t('supplier.trusted.settingsError'));
    },
  });
}

export function useRemoveSupplier() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => trustedSuppliersApi.remove(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [TRUSTED_SUPPLIERS_KEY] });
      toast.success(i18n.t('supplier.trusted.removeSuccess'));
    },
    onError: (error) => {
      toast.error(getProblemMessage(error, i18n.t) ?? i18n.t('supplier.trusted.removeError'));
    },
  });
}
