import { useMemo } from 'react';
import { useProperties } from '@/queries/use-properties';

/** The towns of the properties for short rents, and the one they are all in when there is only one. */
export function useSupplierPlace() {
  const properties = useProperties({ mode: 'short' });
  const data = properties.data;
  return useMemo(() => {
    const list = Array.isArray(data) ? data : [];
    const towns = [...new Set(list.map((property) => property.city?.trim()).filter((town): town is string => !!town))].sort((a, b) => a.localeCompare(b));
    return { properties: list, towns, place: towns.length === 1 ? towns[0] : null };
  }, [data]);
}
