import { useMemo } from 'react';
import { useMarketplaceSuppliers, useSupplierWeekAvailability } from '@/queries/use-service-requests';
import type { SupplierPicker } from '@/types/service-request';
import type { SupplierFilters, SupplierShow } from './use-supplier-filters';

interface SupplierListParams {
  category?: string;
  q?: string;
  enabled?: boolean;
}

/**
 * The suppliers of a list and how many each filter of the row leaves. The answer for a zone does not say who the host's own suppliers are:
 * that comes from the list of the whole organization.
 */
export function useSupplierList(filters: SupplierFilters, { category, q, enabled = true }: SupplierListParams) {
  const scope = filters.propertyId
    ? { propertyId: filters.propertyId, includeTrusted: true }
    : filters.zone
      ? { comune: filters.zone }
      : { accountScope: true, includeTrusted: true };
  const query = useMarketplaceSuppliers({ ...scope, category, q, sort: filters.sort, enabled });
  const everywhere = useMarketplaceSuppliers({ accountScope: true, includeTrusted: true });
  const week = useSupplierWeekAvailability({ ...scope, category }, enabled);

  const all = useMemo(() => {
    const own = new Set(everywhere.data?.items.filter((supplier) => supplier.hostOrigin).map((supplier) => supplier.orgId));
    return (query.data?.items ?? []).map((supplier) => (own.has(supplier.orgId) ? { ...supplier, hostOrigin: true } : supplier));
  }, [query.data, everywhere.data]);

  const free = new Set(week.data?.supplierOrgIds);
  const matches: Record<SupplierShow, (supplier: SupplierPicker) => boolean> = {
    all: () => true,
    mine: (supplier) => supplier.hostOrigin === true,
    week: (supplier) => free.has(supplier.orgId),
    priced: (supplier) => supplier.priceFromCents != null,
  };
  const counts: Record<SupplierShow, number | undefined> = {
    all: all.length,
    mine: all.filter(matches.mine).length,
    week: week.data ? all.filter(matches.week).length : undefined,
    priced: all.filter(matches.priced).length,
  };
  const items = all.filter((supplier) => matches[filters.show](supplier) && (!filters.verifiedOnly || supplier.verified === true));

  return { query, everywhere, week, all, items, counts };
}
