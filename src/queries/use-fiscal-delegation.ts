import { useQuery } from '@tanstack/react-query';
import { fiscalDelegationApi } from '@/api/fiscal-delegation.api';

export const delegationKey = (supplier: boolean) => ['fiscal-delegation', supplier ? 'supplier' : 'host'] as const;
export const supplierProfileKey = ['supplier', 'invoicing', 'profile'] as const;
export const supplierDocumentsKey = ['supplier', 'invoicing', 'documents'] as const;

export function useFiscalDelegation(supplier: boolean) {
  return useQuery({
    queryKey: delegationKey(supplier),
    queryFn: () => fiscalDelegationApi.read(supplier),
    refetchOnMount: 'always',
    refetchOnWindowFocus: 'always',
    retry: false,
  });
}
