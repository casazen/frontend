import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { octorateApi } from '@/api/octorate.api';
import { useCommercialProfile } from '@/hooks/use-commercial-profile';
import type { OctorateConnection } from '@/types/octorate.types';

const OCTORATE_CONNECTION_KEY = ['octorate', 'connection'] as const;

function preparationIsPending(data?: OctorateConnection) {
  return Boolean(data?.awaitingStaffAssignment || data?.staffConnectionUnavailable ||
    data?.staffPreparation?.some((row) => row.status !== 'Ready'));
}

export function useOctorateConnection(options?: { enabled?: boolean; watchPreparation?: boolean }) {
  const profile = useCommercialProfile();
  return useQuery({
    queryKey: [...OCTORATE_CONNECTION_KEY, profile?.id ?? null, profile?.orgId ?? profile?.org?.id ?? null],
    queryFn: () => octorateApi.getConnectionStatus(),
    enabled: options?.enabled ?? true,
    staleTime: 30_000,
    refetchOnMount: true,
    refetchInterval: ({ state }) => {
      if (!options?.watchPreparation || !preparationIsPending(state.data)) return false;
      return state.data?.status === 'Connected' ? 300_000 : 60_000;
    },
    refetchOnWindowFocus: ({ state }) => Boolean(options?.watchPreparation && preparationIsPending(state.data)),
  });
}

export function useStartOctorateConnect() {
  return useMutation({
    mutationFn: () => octorateApi.startConnect(),
    gcTime: 0,
  });
}

export function useCompleteOctorateConnect() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ code, state }: { code: string; state: string }) => octorateApi.completeConnect(code, state),
    gcTime: 0,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: OCTORATE_CONNECTION_KEY });
    },
  });
}
