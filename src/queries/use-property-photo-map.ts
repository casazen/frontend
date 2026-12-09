import { useMemo } from 'react';
import { useProperties } from './use-properties';

const NO_PHOTOS: ReadonlyMap<string, readonly string[]> = new Map();

/** The photos of the host's properties by id, for the small picture beside a property name in a list. */
export function usePropertyPhotoMap(enabled = true): ReadonlyMap<string, readonly string[]> {
  const properties = useProperties({ mode: 'short' }, { enabled });
  return useMemo(
    () => (Array.isArray(properties.data) ? new Map(properties.data.map((property) => [property.id, property.photoUrls ?? []] as const)) : NO_PHOTOS),
    [properties.data],
  );
}
