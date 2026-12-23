import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ownerStaysApi, type OwnerStayDecisionKind } from '@/api/owner-stays.api';

const OWNER_STAYS_KEY = 'owner-stays';

export function useAgencyOwnerStays(enabled: boolean) {
  return useQuery({ queryKey: [OWNER_STAYS_KEY], queryFn: () => ownerStaysApi.list(), enabled, staleTime: 0, refetchOnMount: 'always' });
}

export function useDecideOwnerStay() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ stayId, decision }: { stayId: string; decision: OwnerStayDecisionKind }) => ownerStaysApi.decide(stayId, decision),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [OWNER_STAYS_KEY] }),
  });
}
