import { useQuery } from '@tanstack/react-query';
import { AdminApi, type AdminOtaStatus } from '@/api/admin.api';

const ADMIN_KEY = 'admin';

export function useAdminOverview() {
  return useQuery({
    queryKey: [ADMIN_KEY, 'overview'],
    queryFn: () => AdminApi.getOverview(),
    refetchOnMount: 'always',
    gcTime: 0,
  });
}

export function useCinCompliance(
  page = 1,
  pageSize = 20,
  cinStatus?: 'valid' | 'missing' | 'invalid',
) {
  return useQuery({
    queryKey: [ADMIN_KEY, 'cin-compliance', page, pageSize, cinStatus ?? 'all'],
    queryFn: () =>
      AdminApi.getCinCompliance({
        page,
        pageSize,
        ...(cinStatus ? { cinStatus } : {}),
      }),
  });
}

export function useAdminOtaSync(status: AdminOtaStatus, page: number, pageSize: number) {
  return useQuery({
    queryKey: [ADMIN_KEY, 'ota-sync', status, page, pageSize],
    queryFn: () => AdminApi.getOtaSync(status, page, pageSize),
  });
}

export function useAdminJobs() {
  return useQuery({
    queryKey: [ADMIN_KEY, 'jobs'],
    queryFn: () => AdminApi.getJobs(),
    refetchInterval: 30_000,
  });
}

/** The files sent to the SDI intermediary in a month (Europe/Rome), for each organization: behind `sdiChannelChoice` (the endpoint answers 404 while it is off). */
export function useSdiUsage(year: number, month: number, enabled: boolean) {
  return useQuery({
    queryKey: [ADMIN_KEY, 'sdi-usage', year, month],
    queryFn: () => AdminApi.getSdiUsage(year, month),
    enabled,
  });
}
