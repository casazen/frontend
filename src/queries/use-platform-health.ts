import { useQuery } from '@tanstack/react-query';
import { PlatformHealthApi } from '@/api/platform-health.api';

export function usePlatformHealth() {
  return useQuery({
    queryKey: ['admin', 'platform-health'],
    queryFn: () => PlatformHealthApi.getReadiness(),
    refetchInterval: 60_000,
  });
}
