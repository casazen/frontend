import { hasMapPosition } from '@/features/public-booking/lib/property-profile';
import { isPositionSet, publicPoint, type LatLon } from '@/features/site-maps';
import type { PublicExactPosition, PublicPropertyDetailDto } from '@/types';

export interface MapPlace {
  point: LatLon;
  exact: boolean;
  zone: LatLon;
}

function exactPoint(position: PublicExactPosition | null | undefined): LatLon | null {
  if (!position) return null;
  const { latitude, longitude } = position;
  if (!isPositionSet(latitude, longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null;
  return { lat: latitude, lon: longitude };
}

// `zone` is the rounded position (about 1 km), the only one the in-house maps may draw; `point` is where the street map puts the
// pin when the API gives the position the host entered, and the centre of the zone otherwise.
export function mapPlace(property: Pick<PublicPropertyDetailDto, 'latitude' | 'longitude' | 'exactPosition'>): MapPlace | null {
  if (!hasMapPosition(property)) return null;
  const zone = publicPoint({ lat: property.latitude as number, lon: property.longitude as number });
  const exact = exactPoint(property.exactPosition);
  return exact ? { point: exact, exact: true, zone } : { point: zone, exact: false, zone };
}
