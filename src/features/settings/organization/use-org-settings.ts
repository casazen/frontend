import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { OrgsApi } from '@/api/orgs.api';
import type { UpdateOrgSettingsRequest } from '@/types';
import type { OrgServiceRequestSettings } from '@/types/service-request';
import { toast } from 'sonner';
import i18n from '@/i18n/config';
import { getProblemMessage } from '@/lib/api-errors';
import { ME_QUERY_KEY } from '@/lib/onboarding-gate';
import { MARKETING_SENDER_KEY } from '@/queries/marketing-sender';
import { PROPERTIES_KEY } from '@/queries/use-properties';

export const ORG_SETTINGS_QUERY_KEY = ['org-settings'] as const;

export const SLUG_CHECK_DEBOUNCE_MS = 400;

/** A1-22, A1-23: name, public slug and contact email opt-in of the caller's org. Org billing admin only (403 otherwise). */
export function useOrgSettings(enabled = true) {
  return useQuery({
    queryKey: ORG_SETTINGS_QUERY_KEY,
    queryFn: () => OrgsApi.getSettings(),
    enabled,
    retry: false,
  });
}

export function useOrgSlugAvailability(slug: string, enabled: boolean) {
  return useQuery({
    queryKey: ['org-settings', 'slug-availability', slug] as const,
    queryFn: () => OrgsApi.checkSlugAvailability(slug),
    enabled: enabled && slug.length > 0,
    retry: false,
    staleTime: 30_000,
  });
}

const SERVICE_REQUEST_SETTINGS_QUERY_KEY = ['org-settings', 'service-requests'] as const;

/** SP-BKP: whether the org's requests also go to backup suppliers. Org billing admin only (403 otherwise), hence `enabled`. */
export function useOrgServiceRequestSettings(enabled = true) {
  return useQuery({
    queryKey: SERVICE_REQUEST_SETTINGS_QUERY_KEY,
    queryFn: () => OrgsApi.getServiceRequestSettings(),
    enabled,
    retry: false,
  });
}

export function useUpdateOrgServiceRequestSettings() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: OrgServiceRequestSettings) => OrgsApi.updateServiceRequestSettings(payload),
    onSuccess: (settings) => {
      queryClient.setQueryData(SERVICE_REQUEST_SETTINGS_QUERY_KEY, settings);
      toast.success(i18n.t('orgSettings.saved'));
    },
    onError: (error) => toast.error(getProblemMessage(error, i18n.t) ?? i18n.t('orgSettings.saveFailed')),
  });
}

export function useUpdateOrgSettings() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: UpdateOrgSettingsRequest) => OrgsApi.updateSettings(payload),
    onSuccess: (settings, payload) => {
      queryClient.setQueryData(ORG_SETTINGS_QUERY_KEY, settings);
      void queryClient.invalidateQueries({ queryKey: ME_QUERY_KEY });
      // A property without its own late arrival shows the agency's.
      if (payload.defaultLateArrivalUntil !== undefined) void queryClient.invalidateQueries({ queryKey: [PROPERTIES_KEY] });
      // The sender block of the promotional e-mails is drawn from these settings.
      void queryClient.invalidateQueries({ queryKey: MARKETING_SENDER_KEY });
      void queryClient.invalidateQueries({ queryKey: ['marketing-email-preview'] });
      toast.success(i18n.t('orgSettings.saved'));
    },
    onError: (error) => toast.error(getProblemMessage(error, i18n.t) ?? i18n.t('orgSettings.saveFailed')),
  });
}
