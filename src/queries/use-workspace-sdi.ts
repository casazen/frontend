import { useQuery } from '@tanstack/react-query';
import { WorkspaceSdiApi } from '@/api/workspace-sdi.api';

export const workspaceSdiKey = (supplier: boolean) => ['workspace-sdi', supplier] as const;

export function useWorkspaceSdi(supplier: boolean, enabled = true) {
  return useQuery({
    queryKey: workspaceSdiKey(supplier),
    queryFn: () => WorkspaceSdiApi.status(supplier),
    enabled,
    refetchOnMount: 'always',
    refetchOnWindowFocus: 'always',
    retry: false,
  });
}
