import { useQuery } from '@tanstack/react-query';
import { settingsCenterApi } from '@/api/settings-center.api';

export function useSettingsSections(enabled = true) {
  return useQuery({ queryKey: ['settings', 'sections'], queryFn: () => settingsCenterApi.sections(), enabled, staleTime: 60_000, retry: false });
}
