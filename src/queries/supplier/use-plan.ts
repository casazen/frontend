import { useQuery } from '@tanstack/react-query';
import { supplierPlanApi } from '@/api/supplier-plan.api';

export const supplierPlanKey = ['supplier', 'plan'] as const;

export function useSupplierPlan() {
  return useQuery({
    queryKey: supplierPlanKey,
    queryFn: supplierPlanApi.read,
    retry: false,
    refetchOnMount: 'always',
  });
}
