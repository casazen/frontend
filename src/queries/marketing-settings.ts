import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { marketingStudioApi, type MarketingSettings } from '@/api/marketing-studio.api';
import { SEGMENTS_QUERY_KEY } from '@/queries/campaigns';

const SETTINGS_KEY = ['marketing-settings'];

export function useMarketingSettings(enabled = true) {
  return useQuery({ queryKey: SETTINGS_KEY, queryFn: marketingStudioApi.settings, enabled });
}

export function useSaveMarketingSettings() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (value: MarketingSettings) => marketingStudioApi.saveSettings(value),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: SETTINGS_KEY });
      await client.invalidateQueries({ queryKey: SEGMENTS_QUERY_KEY });
    },
  });
}
