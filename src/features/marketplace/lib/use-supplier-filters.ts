import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { SupplierPickerSort } from '@/types/service-request';
import { MARKETPLACE_PROPERTY_PARAM, MARKETPLACE_SHOW_PARAM, MARKETPLACE_SORT_PARAM, MARKETPLACE_VERIFIED_PARAM, MARKETPLACE_ZONE_PARAM } from './marketplace-paths';

export const SUPPLIER_SORTS: readonly SupplierPickerSort[] = ['recommended', 'name', 'price', 'response'];
export const SUPPLIER_SHOWS = ['all', 'mine', 'week', 'priced'] as const;
export type SupplierShow = (typeof SUPPLIER_SHOWS)[number];

export interface SupplierFilters {
  sort: SupplierPickerSort;
  verifiedOnly: boolean;
  show: SupplierShow;
  zone: string;
  propertyId: string;
  /** How many of the filters behind «Filtri» are on. */
  count: number;
  setSort: (sort: SupplierPickerSort) => void;
  setVerifiedOnly: (verifiedOnly: boolean) => void;
  setShow: (show: SupplierShow) => void;
  setZone: (zone: string) => void;
  setPropertyId: (propertyId: string) => void;
  clear: () => void;
}

/**
 * The filters of a list of suppliers (a category, a search). They are in the address, so that a list can be shared and Back finds it as
 * it was; what is at its start is not written (the plain address is the plain list), and what is not valid is the start. A zone and a
 * property are two ways to say where: choosing one drops the other.
 */
export function useSupplierFilters(): SupplierFilters {
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get(MARKETPLACE_SORT_PARAM);
  const sort = SUPPLIER_SORTS.find((candidate) => candidate === requested) ?? SUPPLIER_SORTS[0];
  const show = SUPPLIER_SHOWS.find((candidate) => candidate === searchParams.get(MARKETPLACE_SHOW_PARAM)) ?? 'all';
  const verifiedOnly = searchParams.get(MARKETPLACE_VERIFIED_PARAM) === '1';
  const propertyId = searchParams.get(MARKETPLACE_PROPERTY_PARAM) ?? '';
  const zone = propertyId ? '' : (searchParams.get(MARKETPLACE_ZONE_PARAM) ?? '');

  const write = useCallback(
    (values: Record<string, string | null>) =>
      setSearchParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          for (const [name, value] of Object.entries(values)) {
            if (value) next.set(name, value);
            else next.delete(name);
          }
          return next;
        },
        { replace: true },
      ),
    [setSearchParams],
  );

  return {
    sort,
    verifiedOnly,
    show,
    zone,
    propertyId,
    count: [sort !== SUPPLIER_SORTS[0], verifiedOnly, zone, propertyId].filter(Boolean).length,
    setSort: (next) => write({ [MARKETPLACE_SORT_PARAM]: next === SUPPLIER_SORTS[0] ? null : next }),
    setVerifiedOnly: (next) => write({ [MARKETPLACE_VERIFIED_PARAM]: next ? '1' : null }),
    setShow: (next) => write({ [MARKETPLACE_SHOW_PARAM]: next === 'all' ? null : next }),
    setZone: (next) => write({ [MARKETPLACE_ZONE_PARAM]: next || null, [MARKETPLACE_PROPERTY_PARAM]: null }),
    setPropertyId: (next) => write({ [MARKETPLACE_PROPERTY_PARAM]: next || null, [MARKETPLACE_ZONE_PARAM]: null }),
    clear: () =>
      write({
        [MARKETPLACE_SORT_PARAM]: null,
        [MARKETPLACE_VERIFIED_PARAM]: null,
        [MARKETPLACE_SHOW_PARAM]: null,
        [MARKETPLACE_ZONE_PARAM]: null,
        [MARKETPLACE_PROPERTY_PARAM]: null,
      }),
  };
}
