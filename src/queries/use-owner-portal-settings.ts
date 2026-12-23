import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ownerPortalSettingsApi } from '@/api/owner-portal-settings.api';

const OWNER_PORTAL_SETTINGS_KEY = ['org-settings', 'owner-portal'] as const;

export function useOwnerPortalSettings() {
  return useQuery({ queryKey: OWNER_PORTAL_SETTINGS_KEY, queryFn: () => ownerPortalSettingsApi.get(), retry: false });
}

export function useSaveOwnerPortalSettings() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ownerPortalSettingsApi.save,
    onSuccess: (saved) => client.setQueryData(OWNER_PORTAL_SETTINGS_KEY, saved),
  });
}
