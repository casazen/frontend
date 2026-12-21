import { useQuery } from '@tanstack/react-query';
import { fetchHostSupplierServices, fetchHostSupplierSlots } from '@/api/host-supplier-catalog.api';

const CATALOG_KEY = 'host-supplier-catalog';

// `propertyId` is `null` for a request without a property (the server answers for the whole organization) and `''` while none is chosen.
export function useHostSupplierServices(supplierOrgId: string, propertyId: string | null, category: string) {
  return useQuery({
    queryKey: [CATALOG_KEY, 'services', supplierOrgId, propertyId, category],
    queryFn: () => fetchHostSupplierServices(supplierOrgId, { propertyId: propertyId ?? undefined, category: category || undefined }),
    enabled: supplierOrgId !== '' && propertyId !== '',
    staleTime: 60_000,
    refetchOnMount: true,
    retry: false,
  });
}

export function useHostSupplierSlots(supplierOrgId: string, serviceId: string, propertyId: string | null, date: string, enabled: boolean) {
  return useQuery({
    queryKey: [CATALOG_KEY, 'slots', supplierOrgId, serviceId, propertyId, date],
    queryFn: () => fetchHostSupplierSlots(supplierOrgId, serviceId, { propertyId: propertyId ?? undefined, date: date || undefined }),
    enabled: enabled && supplierOrgId !== '' && serviceId !== '' && propertyId !== '',
    staleTime: 0,
    gcTime: 60_000,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
    refetchInterval: 30_000,
    retry: false,
  });
}

export const HOST_SUPPLIER_SLOTS_KEY = [CATALOG_KEY, 'slots'] as const;
