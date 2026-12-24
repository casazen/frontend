import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ownerCollaborationApi } from '@/api/owner-collaboration.api';

const SHARED_DOCUMENTS_KEY = 'owner-shared-documents';

export function useSharedOwnerDocuments(ownerId?: string, enabled = true) {
  return useQuery({
    queryKey: [SHARED_DOCUMENTS_KEY, ownerId ?? null],
    queryFn: () => ownerCollaborationApi.listDocuments(ownerId),
    enabled,
    refetchOnMount: 'always',
  });
}

function useAfterDocumentChange() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: [SHARED_DOCUMENTS_KEY] });
}

export function useRenewOwnerDocument() {
  return useMutation({ mutationFn: ownerCollaborationApi.addVersion, onSuccess: useAfterDocumentChange() });
}

export function useWithdrawOwnerDocument() {
  return useMutation({ mutationFn: ownerCollaborationApi.withdraw, onSuccess: useAfterDocumentChange() });
}

export function useAskOwner() {
  return useMutation({ mutationFn: ownerCollaborationApi.ask });
}
